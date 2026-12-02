<template>
  <div class="page-container">
    <el-card v-if="canView" class="page-content" shadow="never">
      <div class="page-filter">
        <div class="page-filter__actions">
          <el-button type="primary" :disabled="!canManage" @click="addItem">
            <el-icon><Plus /></el-icon>
            新增导航项
          </el-button>
          <el-button :loading="loading" @click="load">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>
      </div>

      <div class="page-table-wrapper">
        <el-table
          ref="tableRef"
          v-loading="loading"
          class="page-table nav-table"
          :data="treeRows"
          row-key="rowKey"
          :tree-props="{ children: 'children' }"
          border
          height="100%"
        >
          <el-table-column label="名称" min-width="220">
            <template #default="scope">
              <span v-if="scope.row.kind === 'item'" class="nav-name">
                <span class="nav-name__text">{{ scope.row.data.label }}</span>
                <span
                  v-if="scope.row.data.badge_text"
                  class="nav-badge"
                  :class="`is-${scope.row.data.badge_tone || 'primary'}`"
                  :style="badgeStyle(scope.row.data)"
                >
                  {{ scope.row.data.badge_text }}
                </span>
              </span>
              <span v-else-if="scope.row.kind === 'group'" class="nav-group">
                {{ scope.row.data.title }}
              </span>
              <span v-else class="nav-link">{{ scope.row.data.label }}</span>
            </template>
          </el-table-column>

          <el-table-column label="类型" width="92">
            <template #default="scope">
              <el-tag v-if="scope.row.kind === 'item'" size="small" :type="itemTagType(scope.row.data)">
                {{ itemTypeText(scope.row.data) }}
              </el-tag>
              <span v-else class="nav-muted">{{ scope.row.kind === "group" ? "分组" : "链接" }}</span>
            </template>
          </el-table-column>

          <el-table-column label="地址" min-width="180" show-overflow-tooltip>
            <template #default="scope">
              <span class="nav-muted">{{ scope.row.kind === "item" ? scope.row.data.path : scope.row.data.path || "—" }}</span>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="88" align="center">
            <template #default="scope">
              <el-switch
                v-if="scope.row.kind === 'item'"
                :model-value="scope.row.data.visible !== false"
                :disabled="!canManage"
                @change="(value: string | number | boolean) => toggleVisible(scope.row.data, value)"
              />
              <span v-else class="nav-muted">—</span>
            </template>
          </el-table-column>

          <el-table-column label="排序" width="96" align="center">
            <template #default="scope">
              <el-button
                link
                :disabled="!canManage || isFirst(scope.row as NavRow)"
                @click="moveRow(scope.row as NavRow, -1)"
              >
                <el-icon><ArrowUp /></el-icon>
              </el-button>
              <el-button
                link
                :disabled="!canManage || isLast(scope.row as NavRow)"
                @click="moveRow(scope.row as NavRow, 1)"
              >
                <el-icon><ArrowDown /></el-icon>
              </el-button>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="136" align="center" fixed="right">
            <template #default="scope">
              <el-button
                v-if="scope.row.kind === 'item'"
                link
                type="primary"
                :disabled="!canManage"
                @click="openEditor(scope.row.data as NavItem)"
              >
                编辑
              </el-button>
              <el-button
                link
                type="danger"
                :disabled="!canManage"
                @click="removeRow(scope.row as NavRow)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-card>
    <el-alert v-else title="当前账号无站点设置查看权限" type="error" :closable="false" show-icon />

    <el-drawer v-model="drawerVisible" size="620px" destroy-on-close :title="drawerTitle">
      <div v-if="draft" class="nav-form">
        <el-form label-position="top" :disabled="!canManage">
          <el-form-item label="名称">
            <el-input v-model="draft.label" maxlength="20" show-word-limit />
          </el-form-item>

          <el-form-item label="跳转地址">
            <el-input
              v-model="draft.path"
              :disabled="draft.type === 'builtin'"
              placeholder="/products 或 https://example.com"
            />
          </el-form-item>

          <el-form-item label="显示">
              <el-switch
                v-model="draft.visible"
                :active-value="true"
                :inactive-value="false"
                :disabled="!canManage"
              />
          </el-form-item>

          <div class="nav-form__row">
            <el-form-item label="角标文字">
              <el-input v-model="draft.badge_text" maxlength="4" placeholder="如 热 / 新，留空不显示" />
            </el-form-item>
            <el-form-item label="角标配色">
              <el-select v-model="draft.badge_tone" style="width: 140px">
                <el-option v-for="tone in TONES" :key="tone" :label="toneText(tone)" :value="tone" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="draft.badge_tone === 'custom'" label="自定义色">
              <el-color-picker v-model="draft.badge_color" />
            </el-form-item>
            <el-form-item label="预览">
              <span
                v-if="draft.badge_text"
                class="nav-badge"
                :class="`is-${draft.badge_tone || 'primary'}`"
                :style="badgeStyle(draft)"
              >
                {{ draft.badge_text }}
              </span>
              <span v-else class="nav-muted">—</span>
            </el-form-item>
          </div>

          <!-- 商品面板由商品/分组数据生成，后台只改名与显隐 -->
          <template v-if="draft.menu !== 'products'">
            <el-divider content-position="left">下拉面板</el-divider>
            <el-form-item label="面板标题">
              <el-input v-model="draftMenu.title" maxlength="20" placeholder="留空则沿用导航名称" />
            </el-form-item>
            <el-form-item label="说明栏文案">
              <el-input
                v-model="draftMenu.description"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 4 }"
                maxlength="200"
                show-word-limit
              />
            </el-form-item>
            <div class="nav-form__row">
              <el-form-item label="行动链接文案">
                <el-input v-model="draftMenu.cta_label" maxlength="20" />
              </el-form-item>
              <el-form-item label="行动链接地址">
                <el-input v-model="draftMenu.cta_path" maxlength="255" />
              </el-form-item>
            </div>

            <div class="nav-groups">
              <div v-for="(group, gi) in draftMenu.groups" :key="gi" class="nav-group-card">
                <div class="nav-group-card__head">
                  <span class="nav-group-card__index">{{ gi + 1 }}</span>
                  <el-input v-model="group.title" maxlength="20" placeholder="分组名" :disabled="!canManage" />
                  <span class="nav-group-card__count">{{ group.links.length }} 条链接</span>
                <el-button
                  link
                  type="danger"
                  :disabled="!canManage || draftMenu.groups.length <= 1"
                    @click="draftMenu.groups.splice(gi, 1)"
                  >
                    删除分组
                  </el-button>
                </div>
                <div v-for="(link, li) in group.links" :key="li" class="nav-link-row">
                  <el-input v-model="link.label" maxlength="30" placeholder="链接文字" :disabled="!canManage" />
                  <el-input v-model="link.path" maxlength="255" placeholder="/help 或 https://" :disabled="!canManage" />
                  <el-button
                    link
                    type="danger"
                    :disabled="!canManage || group.links.length <= 1"
                    @click="group.links.splice(li, 1)"
                  >
                    删除
                  </el-button>
                </div>
                <el-button
                  link
                  type="primary"
                  :disabled="!canManage || group.links.length >= 12"
                  @click="group.links.push({ label: '', path: '' })"
                >
                  新增链接
                </el-button>
              </div>
              <el-button
                :disabled="!canManage || draftMenu.groups.length >= 4"
                @click="draftMenu.groups.push({ title: '新分组', links: [{ label: '', path: '' }] })"
              >
                <el-icon><Plus /></el-icon>
                新增分组
              </el-button>
            </div>
          </template>
          <el-alert
            v-else
            type="info"
            :closable="false"
            show-icon
            title="商品下拉由商品与分组数据自动生成，这里只能改名与显隐。"
          />
        </el-form>
      </div>
      <template #footer>
        <el-button @click="drawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!canManage" @click="applyDraft">保存</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { ArrowDown, ArrowUp, Plus, Refresh } from "@element-plus/icons-vue";
import { settingsApi } from "@/api/settings";
import { SettingsPermissions } from "@/api/settings";
import { hasPerm } from "@/utils/permission";

interface NavLink {
  label: string;
  path: string;
}

interface NavGroup {
  title: string;
  links: NavLink[];
}

interface NavMenu {
  title: string;
  description: string;
  cta_label: string;
  cta_path: string;
  mode: string;
  groups: NavGroup[];
}

interface NavItem {
  key: string;
  label: string;
  default_label?: string;
  type: "builtin" | "custom";
  path: string;
  visible: boolean;
  menu?: string | boolean;
  badge_text?: string;
  badge_tone?: string;
  badge_color?: string;
}

/** 表格行联合类型：el-table 的 scope.row 是 DefaultRow，模板里显式断言回这个类型 */
type NavRow =
  | { kind: "item"; index: number; siblingCount: number; data: NavItem }
  | { kind: "group"; index: number; siblingCount: number; parentKey: string; groupIndex: number; data: NavGroup }
  | { kind: "link"; index: number; siblingCount: number; parentKey: string; groupIndex: number; data: NavLink };

const TONES = ["primary", "hot", "new", "success", "warning", "custom"] as const;const TONE_TEXT: Record<string, string> = {
  primary: "品牌蓝",
  hot: "热红",
  new: "新绿",
  success: "浅绿",
  warning: "浅橙",
  custom: "自定义",
};

/** 内置项的地址与菜单绑定由后端锁定，前端只改名称与显隐 */
const BUILTIN_LABELS: Record<string, string> = { products: "商品", about: "关于我们" };

const canView = computed(() => hasPerm(SettingsPermissions.VIEW));
const canManage = computed(() => hasPerm(SettingsPermissions.MANAGE));

const loading = ref(false);
const saving = ref(false);
const items = ref<NavItem[]>([]);
const menus = ref<Record<string, NavMenu>>({});

const drawerVisible = ref(false);
const draft = ref<NavItem | null>(null);
const draftMenu = ref<NavMenu>(emptyMenu());
const editingKey = ref("");

const tableRef = ref();

function emptyMenu(): NavMenu {
  return {
    title: "",
    description: "",
    cta_label: "",
    cta_path: "",
    mode: "custom",
    groups: [{ title: "新分组", links: [{ label: "", path: "" }] }],
  };
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await settingsApi.list("basic");
    const map = new Map((result.list ?? []).map((row) => [row.key, row.value]));
    const parsedItems = parseJson<NavItem[]>(map.get("nav_items"), []);
    // 后端始终会下发默认项；这里再兜一层，避免接口异常时页面全空
    items.value = parsedItems.length
      ? parsedItems.map((item) => normalizeItem(item))
      : Object.entries(BUILTIN_LABELS).map(([key, label]) =>
          normalizeItem({ key, label, type: "builtin", visible: true, menu: key, path: key === "products" ? "/products" : "/about" }),
        );
    menus.value = parseJson<Record<string, NavMenu>>(map.get("nav_menus"), {});
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

function normalizeItem(item: NavItem): NavItem {
  return {
    ...item,
    label: String(item.label || ""),
    path: String(item.path || ""),
    visible: item.visible !== false,
    badge_text: String(item.badge_text || ""),
    badge_tone: String(item.badge_tone || "primary"),
    badge_color: String(item.badge_color || ""),
  };
}

async function persist(): Promise<boolean> {
  if (!canManage.value) {
    ElMessage.warning("当前账号无站点管理权限");
    return false;
  }
  saving.value = true;
  try {
    await settingsApi.save("basic", {
      nav_items: JSON.stringify(items.value),
      nav_menus: JSON.stringify(menus.value),
    });
    ElMessage.success("已保存");
    return true;
  } catch {
    return false;
  } finally {
    saving.value = false;
  }
}

/** 表格三层：导航项 → 分组 → 链接；分组与链接只读，编辑统一走抽屉 */
const treeRows = computed(() =>
  items.value.map((item) => {
    const menuKey = typeof item.menu === "string" ? item.menu : "";
    const menu = menuKey ? menus.value[menuKey] : undefined;
    const groups =
      menu && menuKey !== "products"
        ? menu.groups.map((group, gi) => ({
            rowKey: `${item.key}::g${gi}`,
            kind: "group" as const,
            data: group,
            parentKey: item.key,
            groupIndex: gi,
            index: gi,
            siblingCount: menu.groups.length,
            children: group.links.map((link, li) => ({
              rowKey: `${item.key}::g${gi}::l${li}`,
              kind: "link" as const,
              data: link,
              parentKey: item.key,
              groupIndex: gi,
              index: li,
              siblingCount: group.links.length,
            })),
          }))
        : [];
    return {
      rowKey: item.key,
      kind: "item" as const,
      data: item,
      index: 0,
      siblingCount: items.value.length,
      children: groups,
    };
  }),
);

function itemTypeText(item: NavItem): string {
  return item.type === "builtin" ? "内置" : "自定义";
}

function itemTagType(item: NavItem): "primary" | "success" {
  return item.type === "builtin" ? "primary" : "success";
}

function toneText(tone: string): string {
  return TONE_TEXT[tone] ?? tone;
}

function badgeStyle(item: NavItem): Record<string, string> {
  if (item.badge_tone !== "custom") return {};
  const color = String(item.badge_color || "");
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)
    ? { background: color, color: "#fff" }
    : {};
}

function toggleVisible(item: NavItem, value: string | number | boolean): void {
  item.visible = value === true || value === "true";
  void persist();
}

function isFirst(row: NavRow): boolean {
  return row.index === 0;
}

function isLast(row: NavRow): boolean {
  return row.index === row.siblingCount - 1;
}

function moveRow(row: NavRow, offset: number): void {
  const target = row.index + offset;
  if (target < 0 || target >= row.siblingCount) return;
  let list: Array<NavItem | NavGroup | NavLink>;
  if (row.kind === "item") {
    list = items.value;
  } else {
    const menu = menus.value[row.parentKey];
    if (!menu) return;
    if (row.kind === "group") {
      list = menu.groups;
    } else {
      const group = menu.groups[row.groupIndex];
      if (!group) return;
      list = group.links;
    }
  }
  const [moved] = list.splice(row.index, 1);
  list.splice(target, 0, moved);
  void persist();
}

function addItem(): void {
  if (!canManage.value) {
    ElMessage.warning("当前账号无站点管理权限");
    return;
  }
  if (items.value.length >= 12) {
    ElMessage.warning("导航项最多 12 个，再多窄屏会换行");
    return;
  }
  const key = `nav_${Date.now().toString(36)}`;
  const item: NavItem = {
    key,
    label: "新入口",
    type: "custom",
    path: "/help",
    visible: true,
    menu: key,
    badge_text: "",
    badge_tone: "primary",
    badge_color: "",
  };
  items.value.push(item);
  // 新增即带一套三组模板，与「关于我们」同构，避免空面板
  menus.value[key] = {
    title: "新入口",
    description: "在这里写一句引导说明。",
    cta_label: "了解更多",
    cta_path: "/help",
    mode: "custom",
    groups: [
      { title: "了解我们", links: [{ label: "关于我们", path: "/about" }] },
      { title: "服务与支持", links: [{ label: "帮助中心", path: "/help" }] },
      { title: "更多", links: [{ label: "进入控制台", path: "/client/dashboard" }] },
    ],
  };
  openEditor(item);
}

function openEditor(item: NavItem): void {
  if (!canManage.value) return;
  editingKey.value = item.key;
  draft.value = { ...item, badge_tone: item.badge_tone || "primary" };
  const menuKey = typeof item.menu === "string" ? item.menu : "";
  const source = menuKey ? menus.value[menuKey] : undefined;
  draftMenu.value = source
    ? JSON.parse(JSON.stringify(source))
    : emptyMenu();
  drawerVisible.value = true;
}

const drawerTitle = computed(() => (draft.value ? `编辑「${draft.value.label || "未命名"}」` : "编辑导航项"));

async function applyDraft(): Promise<void> {
  if (!canManage.value || !draft.value) return;
  if (!draft.value.label.trim()) {
    ElMessage.warning("名称不能为空");
    return;
  }
  const index = items.value.findIndex((item) => item.key === editingKey.value);
  if (index === -1) {
    drawerVisible.value = false;
    return;
  }
  const next = normalizeItem({ ...draft.value, label: draft.value.label.trim() });
  items.value[index] = next;

  const menuKey = typeof next.menu === "string" ? next.menu : "";
  if (menuKey && menuKey !== "products") {
    menus.value[menuKey] = {
      ...draftMenu.value,
      groups: draftMenu.value.groups
        .map((group) => ({
          title: String(group.title || "").trim(),
          links: group.links
            .map((link) => ({ label: String(link.label || "").trim(), path: String(link.path || "").trim() }))
            .filter((link) => link.label && link.path),
        }))
        .filter((group) => group.title || group.links.length),
    };
  }

  const ok = await persist();
  if (ok) drawerVisible.value = false;
}

async function removeRow(row: NavRow): Promise<void> {
  if (!canManage.value) return;
  try {
    await ElMessageBox.confirm("删除后立即生效，确定继续？", "删除确认", { type: "warning" });
  } catch {
    return;
  }
  if (row.kind === "item") {
    const item = row.data as NavItem;
    items.value = items.value.filter((entry) => entry.key !== item.key);
    const menuKey = typeof item.menu === "string" ? item.menu : "";
    // 导航项删掉后，它的面板配置也就没有引用了
    if (menuKey && menuKey !== "about" && menuKey !== "products") delete menus.value[menuKey];
  } else {
    // 分组/链接只在面板配置里删，删到最后一个时拦下，避免面板变成空壳
    const menu = menus.value[row.parentKey];
    if (!menu) return;
    if (row.kind === "group") {
      if (menu.groups.length <= 1) {
        ElMessage.warning("至少保留一个分组");
        return;
      }
      menu.groups.splice(row.groupIndex, 1);
    } else {
      const group = menu.groups[row.groupIndex];
      if (!group) return;
      if (group.links.length <= 1) {
        ElMessage.warning("至少保留一条链接");
        return;
      }
      group.links.splice(row.index, 1);
    }
  }
  await persist();
}

onMounted(load);
</script>

<style scoped lang="scss">
.nav-name {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}

.nav-badge {
  display: inline-block;
  padding: 0 6px;
  font-size: 11px;
  line-height: 18px;
  color: #fff;
  text-align: center;
  background: var(--el-color-primary);

  &.is-hot {
    background: var(--el-color-danger);
  }

  &.is-new {
    background: var(--el-color-success);
  }

  &.is-success {
    color: var(--el-color-success-dark-2);
    background: var(--el-color-success-light-9);
  }

  &.is-warning {
    color: var(--el-color-warning-dark-2);
    background: var(--el-color-warning-light-9);
  }
}

.nav-group {
  font-weight: 500;
}

.nav-link,
.nav-muted {
  color: var(--el-text-color-secondary);
}

.nav-form__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0 16px;
}

.nav-groups {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.nav-group-card {
  padding: 12px 14px;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.nav-group-card__head {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}

.nav-group-card__head :deep(.el-input) {
  flex: 1;
  min-width: 0;
}

.nav-group-card__index {
  width: 22px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  text-align: center;
}

.nav-group-card__count {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.nav-link-row {
  display: grid;
  grid-template-columns: 1fr 1.4fr 44px;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.nav-link-row :deep(.el-input) {
  min-width: 0;
}
</style>
