// 统计骨架规模，口径见 04-验收清单「1. 剥离完整」
// 骨架 = src 下 .vue/.ts 去掉 views/（业务页）、layouts/ 与 styles/（模板保留层）
import { readdir } from "node:fs/promises";
import path from "node:path";

const srcDir = path.resolve(import.meta.dirname, "../src");
const TEMPLATE_LAYERS = new Set(["layouts", "styles"]);
const BUSINESS_LAYERS = new Set(["views"]);
// 骨架核心（模板死重量）不随业务增长；api / components / composables 随业务页线性增长，单列预算。
// 这样既能卡住「往骨架里塞垃圾」，也不会因为多迁一个模块就被上限拦住而被迫合并职责。
const LIMITS = { core: 50, api: 24, components: 32, composables: 10 };
const SCALING_LAYERS = new Set(["api", "components", "composables"]);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
      continue;
    }
    if (/\.(vue|ts)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const files = await walk(srcDir);
const byLayer = new Map();
const scaling = new Map();
let skeleton = 0;
let template = 0;
let business = 0;

for (const file of files) {
  const rel = path.relative(srcDir, file).split(path.sep).join("/");
  const top = rel.includes("/") ? rel.split("/")[0] : "(root)";
  byLayer.set(top, (byLayer.get(top) ?? 0) + 1);
  if (TEMPLATE_LAYERS.has(top)) template += 1;
  else if (BUSINESS_LAYERS.has(top)) business += 1;
  else if (SCALING_LAYERS.has(top)) scaling.set(top, (scaling.get(top) ?? 0) + 1);
  else skeleton += 1;
}

console.log("按目录：");
for (const [layer, count] of [...byLayer].sort((a, b) => b[1] - a[1])) {
  const tag = TEMPLATE_LAYERS.has(layer) ? "  ← 模板保留层" : BUSINESS_LAYERS.has(layer) ? "  ← 业务页面" : "";
  console.log(`  ${layer.padEnd(14)} ${String(count).padStart(3)}${tag}`);
}

console.log(`\n骨架核心 ${skeleton} 个（上限 ${LIMITS.core}）`);
for (const layer of SCALING_LAYERS) {
  const count = scaling.get(layer) ?? 0;
  console.log(`${layer.padEnd(12)} ${String(count).padStart(3)}（上限 ${LIMITS[layer]}）`);
}
console.log(`业务页面 ${business} 个、模板保留层 ${template} 个（均不计入上限）`);

let overflow = 0;
if (skeleton > LIMITS.core) {
  console.error(`\n骨架核心超出 ${skeleton - LIMITS.core} 个：先确认是否真需要新增文件，别合并职责凑数。`);
  overflow += 1;
}
for (const layer of SCALING_LAYERS) {
  const count = scaling.get(layer) ?? 0;
  if (count > LIMITS[layer]) {
    console.error(`\n${layer} 超出 ${count - LIMITS[layer]} 个：按业务模块拆文件本身合理，但请确认没有重复职责。`);
    overflow += 1;
  }
}
if (overflow) process.exit(1);
console.log("\n口径达标。");