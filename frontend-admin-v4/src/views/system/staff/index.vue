<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="搜索账号/昵称/邮箱"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="角色">
            <el-select
              v-model="filters.role_id"
              placeholder="全部"
              clearable
              style="width: 140px"
              @change="handleSearch"
            >
              <el-option
                v-for="role in roles"
                :key="role.id"
                :label="roleLabel(role)"
                :value="role.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option label="启用" :value="1" />
              <el-option label="停用" :value="0" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
          <el-form-item v-if="canManage" class="filter-right">
            <el-button type="primary" @click="openCreateDialog">
              <el-icon><Plus /></el-icon>
              新增员工
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="rows"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="ID" width="80" fixed="left">
            <template #default="scope">{{ fieldValue(scope.row.id) }}</template>
          </el-table-column>
          <el-table-column label="账号 / 邮箱" min-width="220">
            <template #default="scope">
              <div class="cell-main">
                <div class="cell-main__text">
                  <span class="cell-main__title">{{ fieldValue(scope.row.username) }}</span>
                  <span class="cell-main__sub">{{ fieldValue(scope.row.email) }}</span>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="昵称" min-width="150" show-overflow-tooltip>
            <template #default="scope">{{ fieldValue(scope.row.nickname) }}</template>
          </el-table-column>
          <el-table-column label="角色" min-width="150">
            <template #default="scope">
              <el-tag v-if="roleName(scope.row)" effect="light" size="small">
                {{ roleName(scope.row) }}
              </el-tag>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="权限" min-width="120">
            <template #default="scope">{{ permissionSummary(scope.row) }}</template>
          </el-table-column>
          <el-table-column label="状态" min-width="100" align="center">
            <template #default="scope">
              <el-tag :type="Number(scope.row.status) === 1 ? 'success' : 'danger'" effect="light">
                {{ Number(scope.row.status) === 1 ? "启用" : "停用" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="最近登录" min-width="210">
            <template #default="scope">
              <div class="cell-main">
                <div class="cell-main__text">
                  <span class="cell-main__title">{{ formatDateTime(scope.row.last_login_at) }}</span>
                  <span class="cell-main__sub">{{ fieldValue(scope.row.last_login_ip) }}</span>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="240" fixed="right" align="center">
            <template #default="scope">
              <div class="row-actions">
                <el-button v-if="canManage" link type="primary" @click="openEditDialog(scope.row)">
                  编辑
                </el-button>
                <el-button v-if="isSuperAdmin" link type="warning" @click="openResetDialog(scope.row)">
                  重置密码
                </el-button>
                <el-button
                  v-if="canManage"
                  link
                  :type="Number(scope.row.status) === 1 ? 'danger' : 'success'"
                  @click="handleToggleStatus(scope.row)"
                >
                  {{ Number(scope.row.status) === 1 ? "停用" : "启用" }}
                </el-button>
                <el-button
                  v-if="canDeleteStaff(scope.row)"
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
            <el-empty description="没有符合条件的员工" :image-size="90" />
          </template>
        </el-table>
      </div>

      <Pagination
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="load"
      />
    </el-card>

    <el-dialog
      v-model="formVisible"
      :title="form.id ? '编辑员工' : '新增员工'"
      width="720px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <div class="form-grid">
          <el-form-item label="登录账号" prop="username">
            <el-input
              v-model.trim="form.username"
              :disabled="Boolean(form.id) && !isSuperAdmin"
              placeholder="字母、数字、下划线、点、横线或 @"
            />
          </el-form-item>
          <el-form-item label="昵称" prop="nickname">
            <el-input v-model.trim="form.nickname" maxlength="50" />
          </el-form-item>
          <el-form-item label="邮箱" prop="email">
            <el-input
              v-model.trim="form.email"
              :disabled="Boolean(form.id) && !isSuperAdmin"
              placeholder="选填"
            />
          </el-form-item>
          <el-form-item label="角色" prop="role_id">
            <el-select v-model="form.role_id" placeholder="请选择角色">
              <el-option
                v-for="role in roles"
                :key="role.id"
                :label="roleLabel(role)"
                :value="role.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item v-if="!form.id" label="初始密码" prop="password">
            <el-input
              v-model.trim="form.password"
              type="password"
              show-password
              autocomplete="new-password"
              placeholder="至少 8 位"
            />
          </el-form-item>
          <el-form-item label="状态" prop="status">
            <el-switch
              v-model="form.status"
              :active-value="1"
              :inactive-value="0"
              active-text="启用"
              inactive-text="停用"
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="resetVisible" title="重置员工密码" width="520px" destroy-on-close>
      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-width="90px">
        <el-form-item label="新密码" prop="password">
          <el-input
            v-model.trim="resetForm.password"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="至少 8 位"
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="password_confirmation">
          <el-input
            v-model.trim="resetForm.password_confirmation"
            type="password"
            show-password
            autocomplete="new-password"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetVisible = false">取消</el-button>
        <el-button type="danger" :loading="resetting" @click="submitResetPassword">
          确认重置
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any -- el-table 的行在模板里是 DefaultRow，辅助函数按结构取值 */
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useUserStoreHook } from "@/stores";
import { PERMISSION_ALL } from "@/constants";
import {
  staffApi,
  SystemPermissions,
  type StaffListParams,
  type StaffRecord,
  type StaffRoleOption,
} from "@/api/system";
import { useListPage } from "@/composables/useListPage";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

interface StaffForm {
  id: number | string | null;
  username: string;
  nickname: string;
  email: string;
  role_id: number | string | "";
  password: string;
  status: number;
}

const userStore = useUserStoreHook();
const roles = ref<StaffRoleOption[]>([]);
const saving = ref(false);
const resetting = ref(false);
const formVisible = ref(false);
const resetVisible = ref(false);
const formRef = ref<FormInstance>();
const resetFormRef = ref<FormInstance>();
const currentResetStaff = ref<Record<string, any> | null>(null);

const filters = reactive<{ keyword: string; status: number | ""; role_id: number | string | "" }>({
  keyword: "",
  status: "",
  role_id: "",
});

const {
  rows: pageRows,
  total,
  loading,
  pagination,
  load,
  search,
} = useListPage<StaffRecord>(
  (params) => staffApi.list(params as unknown as StaffListParams),
  {
    pageSize: 20,
    params: () => ({
      ...(filters.keyword.trim() ? { keyword: filters.keyword.trim() } : {}),
      ...(filters.status !== "" ? { status: filters.status } : {}),
      ...(filters.role_id !== "" ? { role_id: filters.role_id } : {}),
    }),
    immediate: true,
  },
);

// useListPage 把 rows 声明成 { value } 形态，这里换成真正的 ref，模板才会解包成数组
const rows = computed(() => pageRows.value);

const canManage = computed(() => hasPerm(SystemPermissions.STAFF_MANAGE));
/**
 * v3 把「改他人登录账号 / 重置密码 / 删除员工」框在 `*` 权限内，
 * 这里直接读权限数组判断：hasPerm('*') 对任何账号都成立，不能用来判超级管理员。
 */
const isSuperAdmin = computed(() => userStore.permissions.includes(PERMISSION_ALL));

const form = reactive<StaffForm>(createDefaultForm());
const resetForm = reactive({ password: "", password_confirmation: "" });

const formRules = computed<FormRules>(() => ({
  username: [
    { required: true, message: "请输入登录账号", trigger: "blur" },
    {
      pattern: /^[\w.@-]+$/,
      message: "登录账号仅支持字母、数字、下划线、点、横线和 @",
      trigger: "blur",
    },
  ],
  email: [{ type: "email", message: "邮箱格式不正确", trigger: "blur" }],
  role_id: [{ required: true, message: "请选择角色", trigger: "change" }],
  password: form.id
    ? []
    : [
        { required: true, message: "请输入初始密码", trigger: "blur" },
        { min: 8, message: "初始密码至少 8 位", trigger: "blur" },
      ],
}));

const resetRules: FormRules = {
  password: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 8, message: "新密码至少 8 位", trigger: "blur" },
  ],
  password_confirmation: [{ required: true, message: "请再次输入新密码", trigger: "blur" }],
};

function createDefaultForm(): StaffForm {
  return { id: null, username: "", nickname: "", email: "", role_id: "", password: "", status: 1 };
}

function roleLabel(role: StaffRoleOption): string {
  return String(role.label || role.name || role.id);
}

function roleName(row: Record<string, any>): string {
  const nested = (row.role || {}) as StaffRoleOption;
  return String(row.role_label || nested.label || nested.name || "");
}

function permissionSummary(row: Record<string, any>): string {
  const permissions = row.permissions || [];
  if (permissions.includes(PERMISSION_ALL)) return "全部权限";
  return `${permissions.length} 项`;
}

function canDeleteStaff(row: Record<string, any>): boolean {
  // 只能删已停用的员工，且不能删自己：删掉后账号立即失效，没有回收站
  return (
    isSuperAdmin.value &&
    Number(row.status) !== 1 &&
    Number(row.id) !== Number(userStore.userInfo.id)
  );
}

function handleSearch(): void {
  void search();
}

function handleReset(): void {
  filters.keyword = "";
  filters.status = "";
  filters.role_id = "";
  void search();
}

async function loadRoles(): Promise<void> {
  try {
    const response = await staffApi.roles();
    roles.value = response.list || [];
  } catch {
    // 失败提示由请求层统一给出
  }
}

function openCreateDialog(): void {
  Object.assign(form, createDefaultForm());
  formVisible.value = true;
}

function openEditDialog(row: Record<string, any>): void {
  Object.assign(form, {
    id: row.id,
    username: String(row.username || ""),
    nickname: String(row.nickname || ""),
    email: String(row.email || ""),
    role_id: row.role_id || "",
    password: "",
    status: Number(row.status ?? 1),
  });
  formVisible.value = true;
}

function buildPayload(): { nickname: string | null; role_id: number | string; status: number; username?: string; email?: string | null } {
  const payload: {
    nickname: string | null;
    role_id: number | string;
    status: number;
    username?: string;
    email?: string | null;
  } = {
    nickname: form.nickname.trim() || null,
    role_id: form.role_id,
    status: Number(form.status),
  };

  // 编辑时只有超级管理员能动别人的登录账号；普通管理员改自己也不行，与 v3 一致
  if (!form.id || isSuperAdmin.value) {
    payload.username = form.username.trim();
    payload.email = form.email.trim() || null;
  }

  return payload;
}

async function submitForm(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  saving.value = true;
  try {
    if (form.id) {
      await staffApi.update(form.id, buildPayload());
      ElMessage.success("员工已更新");
    } else {
      await staffApi.create({ ...buildPayload(), password: form.password });
      ElMessage.success("员工已创建");
    }
    formVisible.value = false;
    await load();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

function openResetDialog(row: Record<string, any>): void {
  currentResetStaff.value = row;
  resetForm.password = "";
  resetForm.password_confirmation = "";
  resetVisible.value = true;
}

async function submitResetPassword(): Promise<void> {
  const valid = await resetFormRef.value?.validate().catch(() => false);
  if (!valid || !currentResetStaff.value) return;

  if (resetForm.password !== resetForm.password_confirmation) {
    ElMessage.warning("两次输入的密码不一致");
    return;
  }

  resetting.value = true;
  try {
    await staffApi.resetPassword(currentResetStaff.value.id, { ...resetForm });
    ElMessage.success("员工密码已重置");
    resetVisible.value = false;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    resetting.value = false;
  }
}

async function handleToggleStatus(row: Record<string, any>): Promise<void> {
  const enabling = Number(row.status) !== 1;
  const name = String(row.username || row.nickname || row.id);
  const confirmed = await ElMessageBox.confirm(
    `确认${enabling ? "启用" : "停用"}员工「${name}」？`,
    enabling ? "启用员工" : "停用员工",
    {
      confirmButtonText: enabling ? "启用" : "停用",
      cancelButtonText: "取消",
      type: enabling ? "info" : "warning",
    },
  ).catch(() => false);
  if (!confirmed) return;

  try {
    await staffApi.toggleStatus(row.id, enabling);
    ElMessage.success("员工状态已更新");
    await load();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function handleDelete(row: Record<string, any>): Promise<void> {
  const name = String(row.username || row.nickname || row.id);
  const confirmed = await ElMessageBox.confirm(
    `确认删除已停用员工「${name}」？删除后该员工将无法登录。`,
    "删除员工",
    { confirmButtonText: "删除", cancelButtonText: "取消", type: "warning" },
  ).catch(() => false);
  if (!confirmed) return;

  try {
    await staffApi.remove(row.id);
    ElMessage.success("员工已删除");
    await load();
  } catch {
    // 失败提示由请求层统一给出
  }
}

onMounted(loadRoles);
</script>

<style lang="scss" scoped>
// 筛选条单行：搜索/重置之后，新增按钮顶到最右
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

// 弹窗两列：账号/邮箱一类短字段不占满 720px
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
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
