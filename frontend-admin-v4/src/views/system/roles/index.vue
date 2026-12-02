<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="keyword"
              placeholder="搜索角色编码/名称"
              clearable
              style="width: 220px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
          <el-form-item v-if="canManage" class="filter-right">
            <el-button type="primary" @click="openCreateDialog">
              <el-icon><Plus /></el-icon>
              新增角色
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="page-table-wrapper">
        <el-table v-loading="loading" class="page-table" :data="roles" row-key="id" height="100%" border>
          <el-table-column label="ID" width="80" fixed="left">
            <template #default="scope">{{ fieldValue(scope.row.id) }}</template>
          </el-table-column>
          <el-table-column label="角色" min-width="220">
            <template #default="scope">
              <div class="cell-main">
                <div class="cell-main__text">
                  <span class="cell-main__title">{{ roleTitle(scope.row) }}</span>
                  <span v-if="roleSecondaryText(scope.row)" class="cell-main__sub">
                    {{ roleSecondaryText(scope.row) }}
                  </span>
                </div>
                <el-tag v-if="scope.row.is_builtin" type="primary" effect="plain" size="small">
                  系统默认
                </el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="权限" min-width="190">
            <template #default="scope">
              <div class="perm-tags">
                <el-tag effect="light" size="small">{{ permissionSummary(scope.row) }}</el-tag>
                <el-tag v-if="riskPermissionCount(scope.row) > 0" type="danger" effect="light" size="small">
                  高危 {{ riskPermissionCount(scope.row) }}
                </el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="员工数" min-width="100" align="center">
            <template #default="scope">{{ Number(scope.row.admin_count || 0) }} 人</template>
          </el-table-column>
          <el-table-column label="更新时间" min-width="180">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.updated_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="190" fixed="right" align="center">
            <template #default="scope">
              <div class="row-actions">
                <el-button link type="primary" @click="openEditDialog(scope.row)">
                  {{ canManage ? "权限" : "查看" }}
                </el-button>
                <el-button v-if="canManage" link type="primary" @click="handleCopy(scope.row)">
                  复制
                </el-button>
                <el-button
                  v-if="canManage && canDeleteRole(scope.row)"
                  link
                  type="danger"
                  @click="handleDelete(scope.row)"
                >
                  删除
                </el-button>
              </div>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的角色" :image-size="90" />
          </template>
        </el-table>
      </div>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="form.id ? '编辑角色权限' : '新增角色'"
      width="960px"
      destroy-on-close
      top="6vh"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <div class="form-grid">
          <el-form-item label="角色编码" prop="name">
            <el-input
              v-model.trim="form.name"
              :disabled="!canManage || currentRoleLocked || allPermission"
              placeholder="例如：operator"
            />
          </el-form-item>
          <el-form-item label="角色名称" prop="label">
            <el-input
              v-model.trim="form.label"
              :disabled="!canManage || currentRoleLocked"
              placeholder="例如：运营人员"
            />
          </el-form-item>
        </div>

        <section class="perm-panel">
          <el-alert
            v-if="currentRoleLocked"
            type="info"
            :closable="false"
            show-icon
            title="系统默认角色权限由后台固定维护，如需调整请复制后创建自定义角色。"
          />

          <div class="perm-panel__head">
            <div class="perm-panel__title">
              <strong>权限目录</strong>
              <span>已选 {{ selectedCount }} / {{ permissions.length }}</span>
            </div>
            <div class="perm-panel__presets">
              <el-button
                v-for="preset in presets"
                :key="preset.code"
                link
                :type="preset.theme"
                :disabled="!canEditCurrentRole"
                @click="applyPreset(preset)"
              >
                {{ preset.label }}
              </el-button>
              <el-button link :disabled="!canEditCurrentRole" @click="clearAllPermissions">
                清空全部
              </el-button>
            </div>
          </div>

          <div class="perm-toolbar">
            <el-input
              v-model="permissionKeyword"
              placeholder="搜索权限名称/权限码/模块"
              clearable
              style="width: 260px"
            />
            <el-checkbox v-model="showDangerousOnly">只看高危</el-checkbox>
            <el-checkbox v-model="allPermission" :disabled="!canEditCurrentRole">
              授予全部权限（*）
            </el-checkbox>
            <div class="perm-toolbar__right">
              <el-button size="small" :disabled="!canEditCurrentRole" @click="selectVisible">
                选中当前结果
              </el-button>
              <el-button size="small" :disabled="!canEditCurrentRole" @click="clearVisible">
                清空当前结果
              </el-button>
            </div>
          </div>

          <el-tree
            ref="treeRef"
            :data="treeData"
            node-key="key"
            show-checkbox
            default-expand-all
            :check-strictly="false"
            :expand-on-click-node="false"
            :props="treeProps"
            class="perm-tree"
            @check="handleTreeCheck"
          >
            <template #default="{ data }">
              <span v-if="data.isGroup" class="perm-group">
                <strong>{{ data.label }}</strong>
                <em>{{ groupSelectedCount(data) }} / {{ data.totalCount }}</em>
              </span>
              <span v-else class="perm-node">
                <span class="perm-node__name">{{ data.label }}</span>
                <el-tag v-if="data.actionLabel" size="small" effect="plain">{{ data.actionLabel }}</el-tag>
                <el-tag v-if="data.isDangerous" type="danger" size="small" effect="light">高危</el-tag>
                <el-tag v-else-if="data.riskLevel === 'medium'" type="warning" size="small" effect="light">
                  敏感
                </el-tag>
                <em>{{ data.key }}</em>
              </span>
            </template>
          </el-tree>
          <div v-if="!treeData.length" class="perm-empty">暂无匹配权限</div>
        </section>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">关闭</el-button>
        <el-button
          v-if="canEditCurrentRole"
          type="primary"
          :loading="saving"
          @click="submitForm"
        >
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any -- el-table 的行在模板里是 DefaultRow，辅助函数按结构取值 */
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import {
  roleApi,
  SystemPermissions,
  type PermissionItem,
  type RoleRecord,
} from "@/api/system";
import { useAsyncData } from "@/composables/useListPage";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

defineOptions({ name: "AdminRoles" });

interface RoleForm {
  id: number | string | null;
  name: string;
  label: string;
}

/** el-tree 只用到这两个方法，用结构化类型避开组件实例类型导出 */
interface TreeExposed {
  setCheckedKeys: (keys: string[], leafOnly?: boolean) => void;
  getCheckedKeys: (leafOnly?: boolean) => unknown[];
}

interface PermissionTreeNode {
  key: string;
  label: string;
  isGroup?: boolean;
  totalCount?: number;
  actionLabel?: string;
  isDangerous?: boolean;
  riskLevel?: string;
  children?: PermissionTreeNode[];
}

const GROUP_PREFIX = "group:";
const ALL_KEY = "*";

const canManage = computed(() => hasPerm(SystemPermissions.ROLE_MANAGE));

const keyword = ref("");
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const formRef = ref<FormInstance>();
const treeRef = ref<TreeExposed>();
const roles = ref<RoleRecord[]>([]);
const permissionKeyword = ref("");
const showDangerousOnly = ref(false);
const allPermission = ref(false);
/** 勾选结果的唯一真源：树在筛选后只剩可见节点，靠它保住被过滤掉的选择 */
const selectedKeys = ref<string[]>([]);

const form = reactive<RoleForm>(createDefaultForm());

const { data: permissionSource, load: loadPermissions } = useAsyncData<PermissionItem[]>(
  async () => {
    const response = await roleApi.permissions();
    return response.list || [];
  },
  { immediate: true, fallback: [] },
);

// useAsyncData 的 data 是 { value } 形态，转成真正的 ref 后模板里才会解包
const permissions = computed(() => permissionSource.value || []);

const permissionMap = computed(
  () => new Map(permissions.value.map((item) => [item.key, item])),
);

const visiblePermissions = computed(() => {
  const text = permissionKeyword.value.trim().toLowerCase();
  return permissions.value.filter((item) => {
    if (showDangerousOnly.value && !item.is_dangerous) return false;
    if (!text) return true;
    return [item.key, item.name, item.module, item.module_label, item.group, item.group_label, item.action_label]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(text));
  });
});

/** 按 group 归组：父节点是权限分组，子节点才是真正可勾选的权限码 */
const treeData = computed<PermissionTreeNode[]>(() => {
  const grouped = new Map<string, PermissionItem[]>();
  visiblePermissions.value.forEach((item) => {
    const group = item.group || item.module || "system";
    grouped.set(group, [...(grouped.get(group) || []), item]);
  });

  return Array.from(grouped.entries()).map(([key, items]) => ({
    key: `${GROUP_PREFIX}${key}`,
    isGroup: true,
    label: items[0]?.group_label || items[0]?.module_label || groupFallbackLabel(key),
    totalCount: items.length,
    children: items.map((item) => ({
      key: item.key,
      label: item.name || item.key,
      actionLabel: item.action_label,
      isDangerous: Boolean(item.is_dangerous),
      riskLevel: item.risk_level,
    })),
  }));
});

const treeProps = computed(() => ({
  label: "label",
  children: "children",
  // el-tree 没有整树 disabled：用节点级 disabled 锁住勾选
  disabled: () => !canEditCurrentRole.value || allPermission.value,
}));

const visibleLeafKeys = computed(() =>
  treeData.value.flatMap((group) => (group.children || []).map((child) => child.key)),
);

const currentRole = computed(
  () => roles.value.find((item) => String(item.id) === String(form.id)) || null,
);
const currentRoleLocked = computed(() =>
  Boolean(currentRole.value?.is_locked || currentRole.value?.is_builtin),
);
const canEditCurrentRole = computed(() => canManage.value && !currentRoleLocked.value);

const selectedCount = computed(() =>
  allPermission.value ? (permissions.value || []).length : selectedKeys.value.length,
);

const rules: FormRules = {
  name: [{ required: true, message: "请输入角色编码", trigger: "blur" }],
  label: [{ required: true, message: "请输入角色名称", trigger: "blur" }],
};

/** 与后端 AdminPermissions::adminPermissions() / visitorPermissions() 对齐的预设集合 */
const VISITOR_PERMISSION_CODES = [
  "dashboard.view",
  "user.list",
  "user.detail",
  "verification.list",
  "order.list",
  "order.detail",
  "invoice.list",
  "invoice.detail",
  "ticket.list",
  "product.list",
  "supplier.list",
  "supplier.detail",
  "settings.view",
  "integration_plugin.view",
  "schedule.view",
  "site.view",
  "log.list",
  "referral.list",
  "referral_withdrawal.list",
  "finance.report",
  "member_level.list",
  "content.list",
  "staff.list",
  "role.list",
  "permission.list",
];

const ADMIN_DEFAULT_PERMISSION_CODES = [
  ...VISITOR_PERMISSION_CODES,
  "user.manage",
  "verification.unbind",
  "order.manage",
  "invoice.manage",
  "ticket.reply",
  "ticket.manage",
  "ticket.delivery_manage",
  "ticket.pre_reply_manage",
  "product.manage",
  "product.sync",
  "supplier.manage",
  "supplier.sync",
  "site.manage",
  "member_level.manage",
  "agent_discount.manage",
  "open_api.view",
  "open_api.manage",
  "content.manage",
];

const presets: Array<{
  code: "super_admin" | "admin" | "visitor";
  label: string;
  permissions: string[];
  theme: "primary" | "success" | "warning";
}> = [
  { code: "super_admin", label: "超级管理员", permissions: [ALL_KEY], theme: "warning" },
  { code: "admin", label: "管理员", permissions: [...ADMIN_DEFAULT_PERMISSION_CODES], theme: "primary" },
  { code: "visitor", label: "访客", permissions: [...VISITOR_PERMISSION_CODES], theme: "success" },
];

function createDefaultForm(): RoleForm {
  return { id: null, name: "", label: "" };
}

function handleSearch(): void {
  void loadRoles();
}

function handleReset(): void {
  keyword.value = "";
  void loadRoles();
}

async function loadRoles(): Promise<void> {
  loading.value = true;
  try {
    const response = await roleApi.list(keyword.value.trim() ? { keyword: keyword.value.trim() } : {});
    roles.value = response.list || [];
  } catch {
    roles.value = [];
  } finally {
    loading.value = false;
  }
}

function roleTitle(row: Record<string, any>): string {
  return String(row.label || row.name || "-");
}

/** 角色标识与显示名相同就是重复文字，不渲染副行 */
function roleSecondaryText(row: Record<string, any>): string {
  const label = String(row.label || "").trim();
  const code = String(row.name || "").trim();
  return code && code !== label ? code : "";
}

function permissionSummary(row: Record<string, any>): string {
  const resolved = row.permissions || [];
  if (resolved.includes(ALL_KEY)) return "全部权限";
  return `${resolved.length} 项权限`;
}

function riskPermissionCount(row: Record<string, any>): number {
  const resolved: string[] = row.permissions || [];
  if (resolved.includes(ALL_KEY)) return 1;
  return resolved.filter((permission) => permissionMap.value.get(permission)?.is_dangerous).length;
}

function canDeleteRole(row: Record<string, any>): boolean {
  return row.can_delete !== false && !row.is_locked && !row.is_builtin;
}

/** 分组的已选数量单独算：放进 treeData 会让每次勾选都重建整棵树 */
function groupSelectedCount(node: PermissionTreeNode): number {
  return (node.children || []).filter((child) => isSelected(child.key)).length;
}

function isSelected(key: string): boolean {
  return allPermission.value ? key !== ALL_KEY : selectedKeys.value.includes(key);
}

function openCreateDialog(): void {
  // 权限目录首次加载失败时，打开弹窗顺手重试一次，避免只能刷新整页
  if (!permissions.value.length) void loadPermissions();
  permissionKeyword.value = "";
  showDangerousOnly.value = false;
  allPermission.value = false;
  selectedKeys.value = [];
  Object.assign(form, createDefaultForm());
  dialogVisible.value = true;
  void syncTreeChecked();
}

function openEditDialog(row: Record<string, any>): void {
  if (!permissions.value.length) void loadPermissions();
  const stored: string[] = row.stored_permissions?.length
    ? row.stored_permissions
    : row.permissions || [];
  permissionKeyword.value = "";
  showDangerousOnly.value = false;
  allPermission.value = stored.includes(ALL_KEY);
  // 权限目录还没回来时直接沿用原值，否则一次保存就会把角色权限清空
  selectedKeys.value = allPermission.value
    ? []
    : permissionMap.value.size
      ? stored.filter((key) => key !== ALL_KEY && permissionMap.value.has(key))
      : stored.filter((key) => key !== ALL_KEY);

  Object.assign(form, {
    id: row.id,
    name: String(row.name || ""),
    label: String(row.label || row.name || ""),
  });
  dialogVisible.value = true;
  void syncTreeChecked();
}

/**
 * 树的勾选状态由 selectedKeys 推导。
 * 筛选会重建树数据，Element Plus 会丢掉已不可见节点的勾选，所以每次数据变化后重放一次；
 * 不在当前树里的 key 会被忽略，等筛选清空后再次重放即可恢复。
 */
async function syncTreeChecked(): Promise<void> {
  await nextTick();
  await nextTick();
  treeRef.value?.setCheckedKeys(allPermission.value ? [] : selectedKeys.value, false);
}

function handleTreeCheck(): void {
  const visible = new Set(visibleLeafKeys.value);
  const checkedVisible = (treeRef.value?.getCheckedKeys(true) || []) as string[];
  // 被筛掉的勾选原样保留，只替换当前可见部分
  const kept = selectedKeys.value.filter((key) => !visible.has(key));
  selectedKeys.value = Array.from(new Set([...kept, ...checkedVisible]));
}

function applyPreset(preset: { permissions: string[] }): void {
  if (!canEditCurrentRole.value) return;
  if (preset.permissions.includes(ALL_KEY)) {
    allPermission.value = true;
    selectedKeys.value = [];
  } else {
    allPermission.value = false;
    selectedKeys.value = preset.permissions.filter((key) => permissionMap.value.has(key));
  }
  void syncTreeChecked();
}

function clearAllPermissions(): void {
  if (!canEditCurrentRole.value) return;
  allPermission.value = false;
  selectedKeys.value = [];
  void syncTreeChecked();
}

function selectVisible(): void {
  if (!canEditCurrentRole.value) return;
  allPermission.value = false;
  selectedKeys.value = Array.from(new Set([...selectedKeys.value, ...visibleLeafKeys.value]));
  void syncTreeChecked();
}

function clearVisible(): void {
  if (!canEditCurrentRole.value) return;
  const visible = new Set(visibleLeafKeys.value);
  selectedKeys.value = selectedKeys.value.filter((key) => !visible.has(key));
  void syncTreeChecked();
}

async function submitForm(): Promise<void> {
  if (!canManage.value) {
    ElMessage.warning("当前账号无角色管理权限");
    return;
  }
  if (currentRoleLocked.value) {
    ElMessage.warning("系统默认角色不可直接编辑，请复制后自定义");
    return;
  }

  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  const grantedAll = allPermission.value;
  if (grantedAll) {
    const confirmed = await ElMessageBox.confirm(
      "全部权限将允许该角色访问并操作后台所有功能。",
      "确认授予全部权限",
      { confirmButtonText: "确认授予", cancelButtonText: "取消", type: "warning" },
    ).catch(() => false);
    if (!confirmed) return;
  }

  const payload = {
    name: form.name.trim(),
    label: form.label.trim(),
    // 按目录顺序落库，避免每次保存产生不同的数组顺序
    permissions: grantedAll
      ? [ALL_KEY]
      : permissions.value.length
        ? permissions.value.map((item) => item.key).filter((key) => selectedKeys.value.includes(key))
        : [...selectedKeys.value],
  };

  saving.value = true;
  try {
    if (form.id) {
      await roleApi.update(form.id, payload);
      ElMessage.success("角色已更新");
    } else {
      await roleApi.create(payload);
      ElMessage.success("角色已创建");
    }
    dialogVisible.value = false;
    await loadRoles();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

async function handleCopy(row: Record<string, any>): Promise<void> {
  const name = row.label || row.name || row.id;
  const confirmed = await ElMessageBox.confirm(`确认复制角色「${name}」？`, "复制角色", {
    confirmButtonText: "复制",
    cancelButtonText: "取消",
  }).catch(() => false);
  if (!confirmed) return;

  try {
    await roleApi.copy(row.id);
    ElMessage.success("角色已复制");
    await loadRoles();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function handleDelete(row: Record<string, any>): Promise<void> {
  if (!canDeleteRole(row)) {
    ElMessage.warning("系统默认角色不可删除");
    return;
  }

  const name = row.label || row.name || row.id;
  const confirmed = await ElMessageBox.confirm(
    `确认删除角色「${name}」？已分配员工的角色无法删除。`,
    "删除角色",
    { confirmButtonText: "删除", cancelButtonText: "取消", type: "warning" },
  ).catch(() => false);
  if (!confirmed) return;

  try {
    await roleApi.remove(row.id);
    ElMessage.success("角色已删除");
    await loadRoles();
  } catch {
    // 失败提示由请求层统一给出
  }
}

function groupFallbackLabel(group: string): string {
  const map: Record<string, string> = {
    system_root: "超级权限",
    organization_staff: "员工账号",
    organization_role: "角色授权",
    organization_permission: "权限目录",
    dashboard_workbench: "工作台",
    customer_profile: "客户资料",
    customer_verification: "实名审核",
    finance_order: "订单管理",
    finance_invoice: "账单管理",
    finance_funds: "资金操作",
    finance_report: "财务报表",
    support_ticket: "工单支持",
    product_catalog: "商品配置",
    content_ops: "内容运营",
    marketing_growth: "推广会员",
    system_config: "系统设置",
    system_audit: "日志审计",
  };
  return map[group] || group;
}

// 筛选或“全部权限”变化后树会重建，勾选要跟着重放
watch([permissionKeyword, showDangerousOnly, allPermission], () => {
  void syncTreeChecked();
});

onMounted(loadRoles);
</script>

<style lang="scss" scoped>
.page-filter :deep(.el-form--inline) {
  flex-wrap: nowrap;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.page-filter :deep(.el-form-item.filter-right) {
  flex-shrink: 0;
  margin-right: 0;
  margin-left: auto;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.perm-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.perm-panel {
  padding-top: 16px;
  margin-top: 4px;
  border-top: 1px solid var(--border-color);

  &__head {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  &__title {
    display: flex;
    gap: 10px;
    align-items: baseline;

    strong {
      font-size: 15px;
      color: var(--el-text-color-primary);
    }

    span {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  &__presets {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
  }
}

.perm-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;

  &__right {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }
}

.perm-tree {
  max-height: 46vh;
  padding: 8px 12px;
  overflow: auto;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-control, 6px);

  :deep(.el-tree-node__content) {
    height: 32px;
  }
}

.perm-group {
  display: inline-flex;
  gap: 8px;
  align-items: baseline;

  strong {
    font-size: 13px;
    color: var(--el-text-color-primary);
  }

  em {
    font-size: 12px;
    font-style: normal;
    color: var(--el-text-color-secondary);
  }
}

.perm-node {
  display: inline-flex;
  gap: 6px;
  align-items: center;

  &__name {
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  em {
    font-size: 11px;
    font-style: normal;
    color: var(--el-text-color-placeholder);
  }
}

.perm-empty {
  padding: 24px 0;
  font-size: 13px;
  color: var(--el-text-color-placeholder);
  text-align: center;
}

@media (max-width: 768px) {
  .page-filter :deep(.el-form--inline) {
    flex-wrap: wrap;
  }

  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
