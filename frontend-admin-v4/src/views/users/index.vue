<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="手机 / 邮箱 / 昵称 / ID"
              clearable
              style="width: 220px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option label="正常" :value="1" />
              <el-option label="禁用" :value="0" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
          <el-form-item v-if="canCreate" class="filter-right">
            <el-radio-group v-model="mode" size="small" class="view-mode">
              <el-radio-button value="table">列表</el-radio-button>
              <el-radio-button value="card">卡片</el-radio-button>
            </el-radio-group>
            <el-button type="primary" @click="openCreate">
              <el-icon><Plus /></el-icon>
              新增用户
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div v-if="mode === 'table'" class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="users"
          row-key="id"
          height="100%"
          border
          highlight-current-row
        >
          <el-table-column label="ID" width="80" fixed="left">
            <template #default="scope">
              <el-button link type="primary" @click="openDetail(scope.row)">
                {{ fieldValue(scope.row.id) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="账号" min-width="180">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button link type="primary" @click="openDetail(scope.row)">
                    {{ fieldValue(scope.row.phone) }}
                  </el-button>
                  <span class="cell-main__sub">{{ fieldValue(scope.row.email) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="昵称" min-width="170">
            <template #default="scope">
              <span class="cell-main__title">{{ displayName(scope.row) }}</span>
              <el-tag
                v-if="isVerified(scope.row)"
                size="small"
                type="success"
                effect="plain"
                class="ml-6"
              >
                已实名
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="余额" min-width="120">
            <template #default="scope">{{ formatMoney(scope.row.cash_balance) }}</template>
          </el-table-column>
          <el-table-column label="已开通实例" min-width="110" align="center">
            <template #default="scope">
              {{
                Number(scope.row.opened_product_count || 0)
                  ? `${scope.row.opened_product_count} 个`
                  : "-"
              }}
            </template>
          </el-table-column>
          <el-table-column label="代理组" min-width="120">
            <template #default="scope">
              <el-tag v-if="agentGroup(scope.row)" size="small" type="primary" effect="plain">
                {{ agentGroup(scope.row) }}
              </el-tag>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="100" align="center">
            <template #default="scope">
              <el-tag :type="Number(scope.row.status) === 1 ? 'success' : 'danger'" effect="light">
                {{ Number(scope.row.status) === 1 ? "正常" : "禁用" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="注册时间" min-width="165">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.created_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" fixed="right" align="center">
            <template #default="scope">
              <el-button link type="primary" @click="openDetail(scope.row)">详情</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的用户" :image-size="90" />
          </template>
        </el-table>
      </div>

      <!-- 卡片视图：窄屏首选，手机上不用横向拖表格 -->
      <div v-else v-loading="loading" class="user-card-grid">
        <el-card
          v-for="row in users"
          :key="String(row.id)"
          shadow="never"
          class="user-card"
          @click="openDetail(row)"
        >
          <div class="user-card__head">
            <span class="user-card__name">{{ displayName(row) }}</span>
            <el-tag v-if="isVerified(row)" size="small" type="success" effect="plain">
              已实名
            </el-tag>
          </div>
          <div class="user-card__account">{{ fieldValue(row.phone) }}</div>
          <div class="user-card__account is-sub">{{ fieldValue(row.email) }}</div>
          <div class="user-card__meta">
            <span>余额 {{ formatMoney(row.cash_balance) }}</span>
            <span>
              已开通
              {{ Number(row.opened_product_count || 0) ? `${row.opened_product_count} 个` : "-" }}
            </span>
            <span v-if="agentGroup(row)">{{ agentGroup(row) }}</span>
          </div>
          <div class="user-card__foot">
            <el-tag
              :type="Number(row.status) === 1 ? 'success' : 'danger'"
              effect="light"
              size="small"
            >
              {{ Number(row.status) === 1 ? "正常" : "禁用" }}
            </el-tag>
            <span class="user-card__time">{{ formatDateTime(row.created_at) }}</span>
            <el-button link type="primary" @click.stop="openDetail(row)">详情</el-button>
          </div>
        </el-card>
        <el-empty
          v-if="!loading && !users.length"
          description="没有符合条件的用户"
          :image-size="90"
        />
      </div>

      <Pagination
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="fetchUsers"
      />
    </el-card>

    <el-dialog v-model="createVisible" title="新增用户" width="520px" destroy-on-close>
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="80px">
        <el-form-item label="手机号" prop="phone">
          <el-input v-model.trim="createForm.phone" placeholder="必填，登录账号" maxlength="20" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model.trim="createForm.email" placeholder="必填" maxlength="100" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model.trim="createForm.password"
            type="password"
            show-password
            placeholder="至少 8 位"
            autocomplete="new-password"
          />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname">
          <el-input
            v-model.trim="createForm.nickname"
            placeholder="选填，最多 50 字"
            maxlength="50"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useRouter } from "vue-router";
import { userApi, type AdminUser } from "@/api/users";
import { AdminPermissions } from "@/api/auth";
import { fromPageResult, toPageParams } from "@/utils/pagination";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

import { useViewMode } from "@/composables/useViewMode";

type Row = Record<string, unknown>;

const router = useRouter();
const loading = ref(false);
/** 慢网连点搜索/翻页时，旧响应后到不能覆盖新结果 */
let loadSeq = 0;
const { mode } = useViewMode();

const users = ref<AdminUser[]>([]);
const total = ref(0);

const filters = reactive({ keyword: "", status: "" as string | number });
const pagination = reactive({ pageNum: 1, pageSize: 20 });

const canCreate = computed(() => hasPerm(AdminPermissions.USER_MANAGE));

const createVisible = ref(false);
const creating = ref(false);
const createFormRef = ref<FormInstance>();
const createForm = reactive({ phone: "", email: "", password: "", nickname: "" });

// 与后端 AccountIdentifier::detectType 同口径：先去掉非数字与 +86 前缀，再校验 1[3-9]xxxxxxxxx
function normalizePhone(value: unknown): string {
  const digits = String(value ?? "").replace(/\D+/g, "");
  return digits.length === 13 && digits.startsWith("86") ? digits.slice(2) : digits;
}

const createRules: FormRules = {
  phone: [
    { required: true, message: "请输入手机号", trigger: "blur" },
    {
      validator: (_rule, value, callback) => {
        if (/^1[3-9]\d{9}$/.test(normalizePhone(value))) callback();
        else callback(new Error("请输入正确的手机号"));
      },
      trigger: "blur",
    },
  ],
  email: [
    { required: true, message: "请输入邮箱", trigger: "blur" },
    { type: "email", message: "邮箱格式不正确", trigger: "blur" },
  ],
  password: [
    { required: true, message: "请输入密码", trigger: "blur" },
    { min: 8, message: "密码至少 8 位", trigger: "blur" },
  ],
};

function displayName(row: Row): string {
  return fieldValue(row.display_name || row.nickname);
}

function isVerified(row: Row): boolean {
  return Number(row.verification_status) === 2 || Number(row.is_verified) === 1;
}

function agentGroup(row: Row): string {
  const group = (row.agent_group || {}) as Row;
  return String(group.name || "");
}

async function loadUsers() {
  const current = ++loadSeq;
  loading.value = true;
  try {
    const result = await userApi.list({
      ...toPageParams({ pageNum: pagination.pageNum, pageSize: pagination.pageSize }),
      ...(filters.keyword ? { keyword: filters.keyword.trim() } : {}),
      ...(filters.status !== "" ? { status: filters.status } : {}),
    });
    const page = fromPageResult(result);
    if (current !== loadSeq) return;
    users.value = page.list as AdminUser[];
    total.value = page.total;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    if (current === loadSeq) loading.value = false;
  }
}

function fetchUsers(): void {
  void loadUsers();
}

function handleSearch() {
  pagination.pageNum = 1;
  void loadUsers();
}

function handleReset() {
  filters.keyword = "";
  filters.status = "";
  pagination.pageNum = 1;
  void loadUsers();
}

function openCreate() {
  createVisible.value = true;
  createForm.phone = "";
  createForm.email = "";
  createForm.password = "";
  createForm.nickname = "";
}

async function submitCreate() {
  const valid = await createFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  creating.value = true;
  try {
    await userApi.create({
      phone: createForm.phone,
      email: createForm.email,
      password: createForm.password,
      ...(createForm.nickname ? { nickname: createForm.nickname } : {}),
    });
    ElMessage.success("用户已创建");
    createVisible.value = false;
    pagination.pageNum = 1;
    await loadUsers();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    creating.value = false;
  }
}

function openDetail(row: Row) {
  router.push(`/admin/users/list/${row.id}`);
}

onMounted(loadUsers);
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

.view-mode {
  margin-right: 8px;
}

/* 卡片视图：与「实例列表」同一套节奏，窄屏一列、桌面自动多列 */
.user-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 0;
  overflow-y: auto;
}

.user-card {
  cursor: pointer;
}

.user-card__head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.user-card__name {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.user-card__account {
  margin-top: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  color: var(--el-text-color-regular);
  white-space: nowrap;
}

.user-card__account.is-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.user-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.user-card__foot {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  margin-top: 12px;
  border-top: 1px solid var(--el-border-color-extra-light);
}

.user-card__time {
  flex: 1;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}
</style>
