// 页面覆盖校验：v3 的每个路由页面在 v4 必须有对应实现，且 v4 路由表里的每个 component 都要真实存在
// 存在未覆盖项即退出码 1，作为「不许漏页」的硬门禁
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const v4Src = path.join(root, "src");
const v3RouterDir = path.resolve(root, "../TuraIDC/frontend-admin-v3/src/router/modules/admin");

// v3 组件路径 → v4 视图路径（菜单结构不同，只对账「页面有没有」）
const COMPONENT_MAP = {
  "dashboard/base/index": "dashboard/index",
  "login/index": "login/index",
  "users/index": "users/index",
  "users/verification/index": "users/verification/index",
  "users/detail/index": "users/detail",
  "finance/orders/index": "orders/index",
  "finance/orders/detail/index": "orders/detail",
  "finance/invoices/index": "invoices/index",
  "finance/recharges/index": "finance/recharges/index",
  "finance/new-customers/index": "finance/new-customers/index",
  "services/index": "services/index",
  "services/detail/index": "services/detail/index",
  "tickets/index": "tickets/index",
  "tickets/detail/index": "tickets/detail/index",
  "tickets/delivery-settings/index": "tickets/delivery-settings/index",
  "tickets/pre-reply-settings/index": "tickets/pre-reply-settings/index",
  "products/index": "products/index",
  "products/edit": "products/edit",
  "products/specs/index": "products/specs/index",
  "products/cpu-models/index": "products/cpu-models/index",
  "products/coupons/index": "products/coupons/index",
  "content/index": "content/index",
  "content/edit": "content/edit",
  "content/media-library": "content/media-library",
  "settings/index": "settings/index",
  "product-display/index": "product-display/index",
  "notifications/index": "notifications/index",
  "notifications/email-template-detail/index": "notifications/email-template-detail/index",
  "member-levels/index": "member-levels/index",
  "agent-discounts/index": "agent-discounts/index",
  "referral/index": "referral/index",
  "auto-refund/applications/index": "auto-refund/applications/index",
  "auto-refund/product-rules/index": "auto-refund/product-rules/index",
  "logs/index": "logs/index",
  "admin/system/staff/index": "system/staff/index",
  "admin/system/roles/index": "system/roles/index",
  "admin/system/database/index": "system/database/index",
  "admin/system/redis/index": "system/redis/index",
  "integration-plugins/index": "integration-plugins/index",
  "open-api/index": "open-api/index",
};

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (entry.name.endsWith(".vue") || entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

function normalizeView(componentPath) {
  return componentPath.split("\\").join("/").replace(/\.vue$/, "");
}

const v4Views = new Set(
  (await walk(path.join(v4Src, "views")))
    .filter((file) => file.endsWith(".vue"))
    .map((file) =>
      path.relative(path.join(v4Src, "views"), file).split(path.sep).join("/").replace(/\.vue$/, ""),
    ),
);

// 1) v3 路由页面清单
const v3Files = (await readdir(v3RouterDir)).filter((name) => name.endsWith(".ts") && name !== "index.ts");
const v3Components = new Set();
for (const file of v3Files) {
  const text = await readFile(path.join(v3RouterDir, file), "utf8");
  for (const match of text.matchAll(/import\('@\/pages\/(.+?)\.vue'\)/g)) v3Components.add(match[1]);
}
v3Components.add("login/index"); // 登录页在独立模块里

// 2) v4 路由表里登记的 component
const routesText = await readFile(path.join(v4Src, "router/routes.ts"), "utf8");
const v4Components = new Set(
  [...routesText.matchAll(/component:\s*"([^"]+)"/g)].map((m) => m[1].replace(/\.vue$/, "")),
);
// 登录页与错误页在 constantRoutes 里直接 import，不在 adminRoutes 表内
v4Components.add("login/index");

const missingInMap = [];
const missingRoute = [];
const missingFile = [];

for (const v3 of [...v3Components].sort()) {
  const mapped = COMPONENT_MAP[v3];
  if (!mapped) {
    missingInMap.push(v3);
    continue;
  }
  if (!v4Components.has(mapped)) missingRoute.push(`${v3} → ${mapped}`);
  else if (!v4Views.has(mapped)) missingFile.push(mapped);
}

// 3) 反向检查：v4 路由登记的 component 必须真实存在（防拼错路径悄悄回退 404）
const brokenV4 = [...v4Components].filter((component) => !v4Views.has(component)).sort();

// 4) 死文件检查：views 下存在但既没登记路由、也没被任何页面 import（可能是半成品或漏登记）
const viewOnlyRoutes = new Set([...v4Components]);
const importedViews = new Set();
const viewsDir = path.join(v4Src, "views");
for (const file of await walk(v4Src)) {
  if (!/\.(vue|ts)$/.test(file)) continue;
  const text = await readFile(file, "utf8");
  // 动态加载：import.meta.glob("./console/tabs/*Tab.vue") 这类整目录引用，按 glob 匹配算已使用
  for (const match of text.matchAll(/import\.meta\.glob\(\s*["']([^"']+)["']/g)) {
    const pattern = match[1];
    let basePattern;
    if (pattern.startsWith("@/views/")) basePattern = path.join(viewsDir, pattern.slice("@/views/".length));
    else if (pattern.startsWith(".")) basePattern = path.resolve(path.dirname(file), pattern);
    else continue;
    const relPattern = path
      .relative(viewsDir, basePattern)
      .split(path.sep)
      .join("/")
      .replace(/\.vue$/, "");
    if (relPattern.startsWith("..")) continue;
    const source = relPattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*");
    const matcher = new RegExp(`^${source}$`);
    for (const view of v4Views) if (matcher.test(view)) importedViews.add(view);
  }

  // 静态 import：`from "./x.vue"` 与 `import("./x.vue")` 都算引用
  for (const match of text.matchAll(/(?:from\s+|import\(\s*)["']([^"']+)["']/g)) {
    const spec = match[1];
    let resolved;
    if (spec.startsWith("@/views/")) {
      resolved = path.join(viewsDir, spec.slice("@/views/".length));
    } else if (spec.startsWith(".")) {
      resolved = path.resolve(path.dirname(file), spec);
    } else {
      continue;
    }
    const rel = path.relative(viewsDir, resolved).split(path.sep).join("/");
    if (!rel.startsWith("..")) importedViews.add(rel.replace(/\.vue$/, ""));
  }
}

const orphans = [...v4Views]
  .filter((view) => !viewOnlyRoutes.has(view) && !importedViews.has(view))
  .filter((view) => !view.startsWith("internal/"))
  .sort();

const total = v3Components.size;
const covered = total - missingInMap.length - missingRoute.length - missingFile.length;
console.log(`v3 路由页面 ${total} 个，v4 已登记 ${v4Components.size} 个组件`);
console.log(`已覆盖 ${covered}/${total}`);

function report(title, list, hint) {
  if (!list.length) return;
  console.log(`\n${title}（${list.length}）：`);
  for (const item of list) console.log(`  - ${item}`);
  if (hint) console.log(`  ${hint}`);
}

report("COMPONENT_MAP 缺映射（新页面忘了登记映射）", missingInMap, "在 scripts/route-coverage.mjs 的 COMPONENT_MAP 补一行");
report("v4 路由表未登记", missingRoute, "在 src/router/routes.ts 增加路由条目");
report("v4 视图文件不存在", missingFile, "创建对应 .vue 页面");
report("v4 路由指向不存在的组件", brokenV4, "修正 component 路径或补文件");
report("views 下存在但无人引用的页面", orphans, "确认是否漏登记路由，或删除废弃文件");

const failed = missingInMap.length + missingRoute.length + missingFile.length + brokenV4.length > 0;
if (failed) {
  console.error("\n页面覆盖不完整：未覆盖的页面不算完成。");
  process.exit(1);
}
console.log("\n页面覆盖达标：v3 每个页面在 v4 都有落地实现。");
