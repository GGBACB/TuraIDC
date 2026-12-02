<template>
  <div class="page-container">
    <el-card class="oa-card" shadow="never">
      <el-tabs v-model="activeTab" class="oa-tabs">
        <el-tab-pane label="配置" name="config">
          <div v-if="configLoading" v-loading="true" class="oa-loading" />
          <template v-else>
            <div class="oa-fields">
              <div class="oa-field oa-field--switch">
                <span class="oa-field__label">启用开放接口</span>
                <div class="oa-field__control">
                  <el-switch v-model="config.enabled" :active-value="1" :inactive-value="0" :disabled="!canManage" />
                </div>
                <p class="oa-field__desc">
                  默认关闭。关闭时全部 /api/v2/open 请求返回 403，已生成的密钥同时失效。
                </p>
              </div>

              <div class="oa-field oa-field--switch">
                <span class="oa-field__label">必须绑定手机号</span>
                <div class="oa-field__control">
                  <el-switch
                    v-model="config.require_phone"
                    :active-value="1"
                    :inactive-value="0"
                    :disabled="!canManage"
                  />
                </div>
                <p class="oa-field__desc">
                  默认关闭。开启后未绑定手机号的用户无法创建 API 密钥，创建接口返回 403。
                </p>
              </div>

              <div class="oa-field oa-field--switch">
                <span class="oa-field__label">必须实名认证</span>
                <div class="oa-field__control">
                  <el-switch
                    v-model="config.require_verified"
                    :active-value="1"
                    :inactive-value="0"
                    :disabled="!canManage"
                  />
                </div>
                <p class="oa-field__desc">
                  默认关闭。开启后未完成实名认证的用户无法创建 API 密钥，创建接口返回 403。
                </p>
              </div>

              <div class="oa-field">
                <span class="oa-field__label">每用户密钥上限</span>
                <p class="oa-field__desc">默认 10，可设 1–100。达到上限后创建接口返回 422。</p>
                <div class="oa-field__control oa-field__control--narrow">
                  <el-input-number
                    v-model="config.max_keys_per_user"
                    :min="1"
                    :max="100"
                    :disabled="!canManage"
                    controls-position="right"
                  />
                </div>
              </div>

              <div class="oa-field">
                <span class="oa-field__label">接口限流（次/分钟）</span>
                <p class="oa-field__desc">
                  默认 60，可设 1–3600。按「账号 + 来源 IP」每分钟计数，超出返回 429。
                </p>
                <div class="oa-field__control oa-field__control--narrow">
                  <el-input-number
                    v-model="config.rate_limit"
                    :min="1"
                    :max="3600"
                    :disabled="!canManage"
                    controls-position="right"
                  />
                </div>
              </div>

              <div class="oa-field">
                <span class="oa-field__label">写接口限流（次/分钟）</span>
                <p class="oa-field__desc">
                  默认 30，可设 1–3600。下单、余额支付、电源操作、续费、重装等写接口按此值单独限流，读接口仍用上面的全局阈值。
                </p>
                <div class="oa-field__control oa-field__control--narrow">
                  <el-input-number
                    v-model="config.write_rate_limit"
                    :min="1"
                    :max="3600"
                    :disabled="!canManage"
                    controls-position="right"
                  />
                </div>
              </div>

              <div class="oa-field oa-field--full">
                <span class="oa-field__label">调用日志保留天数</span>
                <p class="oa-field__desc">
                  默认 90，可设 1–3650。超期日志由定时任务 open-api:prune-usage-logs 清理；魔方上游链路日志不受此配置影响。
                </p>
                <div class="oa-field__control oa-field__control--narrow">
                  <el-input-number
                    v-model="config.usage_log_retention_days"
                    :min="1"
                    :max="3650"
                    :disabled="!canManage"
                    controls-position="right"
                  />
                </div>
              </div>
            </div>

            <div class="oa-actions">
              <el-button type="primary" :loading="configSaving" :disabled="!canManage" @click="saveConfig">
                保存配置
              </el-button>
            </div>
          </template>
        </el-tab-pane>

        <el-tab-pane label="密钥管理" name="keys">
          <div class="oa-filter">
            <el-form :inline="true" @submit.prevent="handleKeysSearch">
              <el-form-item label="关键词">
                <el-input
                  v-model="keyFilters.keyword"
                  placeholder="搜索密钥名称 / 前缀"
                  clearable
                  style="width: 220px"
                  @keyup.enter="handleKeysSearch"
                  @clear="handleKeysSearch"
                />
              </el-form-item>
              <el-form-item label="状态">
                <el-select
                  v-model="keyFilters.status"
                  placeholder="全部状态"
                  clearable
                  style="width: 130px"
                  @change="handleKeysSearch"
                >
                  <el-option label="已启用" value="enabled" />
                  <el-option label="已停用" value="disabled" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" @click="handleKeysSearch">搜索</el-button>
                <el-button @click="handleKeysReset">重置</el-button>
              </el-form-item>
            </el-form>
          </div>

          <div class="oa-table-wrapper">
            <el-table
              v-loading="keysLoading"
              class="page-table"
              :data="keys"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="密钥" min-width="190">
                <template #default="scope">
                  <div class="cell-main">
                    <div class="cell-main__text">
                      <span class="cell-main__title">{{ scope.row.name || "未命名" }}</span>
                      <!-- key_prefix 是公开标识，不是密钥本体；凭据只在创建时展示一次 -->
                      <span class="cell-main__sub" :title="`密钥标识 ${scope.row.key_prefix}，实际凭据为创建时展示的完整密钥串`">
                        {{ scope.row.key_prefix }}••••{{ scope.row.secret_last4 }}
                      </span>
                    </div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="所属用户" min-width="200">
                <template #default="scope">
                  <div class="cell-main">
                    <div class="cell-main__text">
                      <span class="cell-main__title">{{ scope.row.user?.nickname || "--" }}</span>
                      <span class="cell-main__sub">
                        {{ scope.row.user?.email || scope.row.user?.phone || "--" }}
                      </span>
                    </div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="权限范围" min-width="260">
                <template #default="scope">
                  <div class="scope-tags">
                    <el-tag
                      v-for="item in scopesDisplay(scope.row.scopes)"
                      :key="item.key"
                      :type="item.level === 'write' ? 'primary' : 'success'"
                      effect="light"
                      size="small"
                    >
                      {{ item.label }} · {{ item.level === "write" ? "读写" : "只读" }}
                    </el-tag>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="状态" min-width="100" align="center">
                <template #default="scope">
                  <el-tag :type="scope.row.status === 'enabled' ? 'success' : 'info'" effect="light">
                    {{ scope.row.status === "enabled" ? "已启用" : "已停用" }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="到期时间" min-width="170">
                <template #default="scope">
                  <span class="cell-sub">
                    {{ scope.row.expires_at ? formatDateTime(scope.row.expires_at) : "永不过期" }}
                  </span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="200" fixed="right" align="center">
                <template #default="scope">
                  <div class="row-actions">
                    <el-button link type="primary" :disabled="!canManage" @click="openUsageLogs(scope.row)">
                      日志
                    </el-button>
                    <el-button
                      link
                      :type="scope.row.status === 'enabled' ? 'warning' : 'success'"
                      :disabled="!canManage"
                      @click="toggleStatus(scope.row)"
                    >
                      {{ scope.row.status === "enabled" ? "停用" : "启用" }}
                    </el-button>
                    <el-button link type="danger" :disabled="!canManage" @click="confirmRemove(scope.row)">
                      删除
                    </el-button>
                  </div>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="没有符合条件的密钥" :image-size="90" />
              </template>
            </el-table>
          </div>

          <Pagination
            v-model:page="keysPagination.pageNum"
            v-model:limit="keysPagination.pageSize"
            :total="keysTotal"
            :page-sizes="[20, 50, 100]"
            class="page-pagination"
            @pagination="loadKeys"
          />
        </el-tab-pane>

        <el-tab-pane label="上游链路审计" name="upstream">
          <div class="oa-notice">
            魔方财务上游链路（/api/v2/zjmf）的登录与业务调用审计，按渠道 channel=zjmf_upstream
            单独归集；开放接口密钥的日志见「密钥管理」。
          </div>

          <div class="oa-filter">
            <el-form :inline="true" @submit.prevent="handleUpstreamSearch">
              <el-form-item label="用户 ID">
                <el-input
                  v-model="upstreamFilters.user_id"
                  placeholder="按用户 ID 过滤"
                  clearable
                  style="width: 160px"
                  @keyup.enter="handleUpstreamSearch"
                  @clear="handleUpstreamSearch"
                />
              </el-form-item>
              <el-form-item label="状态码">
                <el-select
                  v-model="upstreamFilters.status_code"
                  placeholder="全部状态码"
                  clearable
                  style="width: 160px"
                  @change="handleUpstreamSearch"
                >
                  <el-option label="200 成功" :value="200" />
                  <el-option label="400 业务失败" :value="400" />
                  <el-option label="405 JWT 失效" :value="405" />
                  <el-option label="403 拒绝" :value="403" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" @click="handleUpstreamSearch">搜索</el-button>
                <el-button @click="handleUpstreamReset">重置</el-button>
              </el-form-item>
            </el-form>
          </div>

          <div class="oa-table-wrapper">
            <el-table
              v-loading="upstreamLoading"
              class="page-table"
              :data="upstreamLogs"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="时间" min-width="170">
                <template #default="scope">
                  <span class="cell-sub">{{ formatDateTime(scope.row.created_at) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="账号" min-width="100" align="center">
                <template #default="scope">
                  <el-button
                    link
                    type="primary"
                    :disabled="!isEntityId(scope.row.user_id)"
                    @click="goUser(scope.row.user_id)"
                  >
                    #{{ scope.row.user_id ?? "--" }}
                  </el-button>
                </template>
              </el-table-column>
              <el-table-column label="方法" min-width="90" prop="method" />
              <el-table-column label="接口路径" min-width="240" show-overflow-tooltip prop="path" />
              <el-table-column label="状态" min-width="90" align="center">
                <template #default="scope">
                  <el-tag :type="statusCodeType(scope.row.status_code)" effect="light">
                    {{ scope.row.status_code }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="IP" min-width="140">
                <template #default="scope">{{ fieldValue(scope.row.ip) }}</template>
              </el-table-column>
              <el-table-column label="耗时" min-width="100" align="right">
                <template #default="scope">{{ durationText(scope.row.duration_ms) }}</template>
              </el-table-column>
              <template #empty>
                <el-empty description="暂无上游链路调用记录" :image-size="90" />
              </template>
            </el-table>
          </div>

          <Pagination
            v-model:page="upstreamPagination.pageNum"
            v-model:limit="upstreamPagination.pageSize"
            :total="upstreamTotal"
            :page-sizes="[20, 50, 100]"
            class="page-pagination"
            @pagination="loadUpstreamLogs"
          />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-drawer
      v-model="logVisible"
      :size="620"
      :title="`调用日志 · ${logKey?.name || '密钥'}`"
      destroy-on-close
    >
      <el-table
        v-loading="logLoading"
        :data="logs"
        row-key="created_at"
        border
      >
        <el-table-column label="时间" min-width="170">
          <template #default="scope">
            <span class="cell-sub">{{ formatDateTime(scope.row.created_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="方法" min-width="80" prop="method" />
        <el-table-column label="接口路径" min-width="200" show-overflow-tooltip prop="path" />
        <el-table-column label="状态" min-width="80" align="center">
          <template #default="scope">
            <el-tag :type="statusCodeType(scope.row.status_code)" effect="light">
              {{ scope.row.status_code }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="IP" min-width="130">
          <template #default="scope">{{ fieldValue(scope.row.ip) }}</template>
        </el-table-column>
        <el-table-column label="耗时" min-width="90" align="right">
          <template #default="scope">{{ durationText(scope.row.duration_ms) }}</template>
        </el-table-column>
        <template #empty>
          <el-empty description="该密钥暂无调用记录" :image-size="80" />
        </template>
      </el-table>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any -- el-table 的行在模板里是 DefaultRow，辅助函数按结构取值 */
import { useRouter } from "vue-router";
import type {
  OpenApiConfig,
  OpenApiKeyListParams,
  OpenApiKeyRecord,
  OpenApiScopeLevel,
  OpenApiUpstreamLogParams,
} from "@/api/system";
import { openApiApi, SystemPermissions } from "@/api/system";
import { useListPage } from "@/composables/useListPage";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

defineOptions({ name: "AdminOpenApi" });

const SCOPE_DOMAINS: Array<{ key: string; label: string }> = [
  { key: "products", label: "商品目录" },
  { key: "orders", label: "订单与账单" },
  { key: "services", label: "实例" },
  { key: "finance", label: "余额与财务" },
  { key: "tickets", label: "工单与售后" },
];

const canManage = computed(() => hasPerm(SystemPermissions.OPEN_API_MANAGE));
const router = useRouter();

const activeTab = ref("config");
const configLoading = ref(false);
const configSaving = ref(false);
const config = reactive<OpenApiConfig>({
  enabled: 0,
  require_phone: 0,
  require_verified: 0,
  max_keys_per_user: 10,
  rate_limit: 60,
  write_rate_limit: 30,
  usage_log_retention_days: 90,
});

const keyFilters = reactive<{ keyword: string; status: string }>({ keyword: "", status: "" });

const upstreamFilters = reactive<{ user_id: string; status_code: number | "" }>({
  user_id: "",
  status_code: "",
});

const logVisible = ref(false);
const logLoading = ref(false);
const logKey = ref<OpenApiKeyRecord | null>(null);
const logs = ref<Record<string, unknown>[]>([]);

const {
  rows: keyRows,
  total: keysTotal,
  loading: keysLoading,
  pagination: keysPagination,
  load: loadKeys,
  search: searchKeys,
} = useListPage<OpenApiKeyRecord>(
  (params) => openApiApi.keys(params as unknown as OpenApiKeyListParams),
  {
  pageSize: 20,
  params: () => ({
    ...(keyFilters.keyword.trim() ? { keyword: keyFilters.keyword.trim() } : {}),
    ...(keyFilters.status ? { status: keyFilters.status } : {}),
  }),
  immediate: true,
});

const {
  rows: upstreamRows,
  total: upstreamTotal,
  loading: upstreamLoading,
  pagination: upstreamPagination,
  load: loadUpstreamLogs,
  search: searchUpstream,
} = useListPage<Record<string, unknown>>(
  (params) => openApiApi.upstreamUsageLogs(params as unknown as OpenApiUpstreamLogParams),
  {
    pageSize: 20,
    params: () => {
      const userId = Number(upstreamFilters.user_id);
      return {
        ...(Number.isInteger(userId) && userId > 0 ? { user_id: userId } : {}),
        ...(upstreamFilters.status_code === "" ? {} : { status_code: upstreamFilters.status_code }),
      };
    },
    immediate: true,
  },
);

// useListPage 把 rows 声明成 { value } 形态，这里换成真正的 ref，模板才会解包成数组
const keys = computed(() => keyRows.value);
const upstreamLogs = computed(() => upstreamRows.value);

function scopesDisplay(
  scopes?: Record<string, OpenApiScopeLevel>,
): Array<{ key: string; label: string; level: OpenApiScopeLevel }> {
  if (!scopes || typeof scopes !== "object") return [];
  return SCOPE_DOMAINS.filter((domain) => scopes[domain.key]).map((domain) => ({
    ...domain,
    level: scopes[domain.key],
  }));
}

async function loadConfig(): Promise<void> {
  configLoading.value = true;
  try {
    const data = await openApiApi.getConfig();
    Object.assign(config, data);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    configLoading.value = false;
  }
}

async function saveConfig(): Promise<void> {
  configSaving.value = true;
  try {
    const data = await openApiApi.saveConfig({ ...config });
    Object.assign(config, data);
    ElMessage.success("开放接口配置已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    configSaving.value = false;
  }
}

function handleKeysSearch(): void {
  void searchKeys();
}

function handleKeysReset(): void {
  keyFilters.keyword = "";
  keyFilters.status = "";
  void searchKeys();
}

function handleUpstreamSearch(): void {
  void searchUpstream();
}

function handleUpstreamReset(): void {
  upstreamFilters.user_id = "";
  upstreamFilters.status_code = "";
  void searchUpstream();
}

async function toggleStatus(row: Record<string, any>): Promise<void> {
  const next = row.status === "enabled" ? "disabled" : "enabled";
  try {
    await openApiApi.setStatus(row.id, next);
    ElMessage.success(next === "enabled" ? "密钥已启用" : "密钥已停用");
    await loadKeys();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function confirmRemove(row: Record<string, any>): Promise<void> {
  const confirmed = await ElMessageBox.confirm(
    `确定删除密钥「${row.name || "未命名"}」（${row.user?.nickname || row.user?.email || "未知用户"}）吗？删除后该密钥立即失效。`,
    "删除 API 密钥",
    { confirmButtonText: "删除", cancelButtonText: "取消", type: "warning" },
  ).catch(() => false);
  if (!confirmed) return;

  try {
    await openApiApi.remove(row.id);
    ElMessage.success("密钥已删除");
    await loadKeys();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function openUsageLogs(row: Record<string, any>): Promise<void> {
  logKey.value = row as unknown as OpenApiKeyRecord;
  logVisible.value = true;
  logLoading.value = true;
  logs.value = [];
  try {
    const result = await openApiApi.usageLogs(row.id, { page: 1, page_size: 50 });
    logs.value = (result.list || []) as unknown as Record<string, unknown>[];
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    logLoading.value = false;
  }
}

function isEntityId(value: unknown): boolean {
  const id = Number(value);
  return Number.isInteger(id) && id > 0;
}

function statusCodeType(code: unknown): "success" | "warning" | "danger" {
  if (Number(code) === 200) return "success";
  if (Number(code) === 405) return "warning";
  return "danger";
}

function durationText(value: unknown): string {
  const ms = Number(value ?? 0);
  return ms > 0 ? `${ms} ms` : "-";
}

function goUser(userId: unknown): void {
  if (!isEntityId(userId)) return;
  // v4 用户详情是动态路由页，直接跳转让客服能接着查
  router.push(`/admin/users/list/${Number(userId)}`);
}

onMounted(() => {
  void loadConfig();
});
</script>

<style lang="scss" scoped>
.oa-card {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 8px 20px 16px;
    overflow: hidden;
  }
}

.oa-tabs {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;

  :deep(.el-tabs__content) {
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
  }

  :deep(.el-tab-pane) {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
}

.oa-loading {
  height: 260px;
}

.oa-fields {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 28px;
  align-content: start;
  min-height: 0;
  padding: 8px 2px 16px;
  overflow: auto;
}

.oa-field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &--full {
    grid-column: 1 / -1;
  }

  // 开关只有 44px 宽：标签与开关同行，说明独占下一行
  &--switch {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 12px;
    align-items: center;

    .oa-field__desc {
      grid-column: 1 / -1;
    }

    .oa-field__control {
      width: auto;
      max-width: none;
    }
  }

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-primary);
  }

  &__desc {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }

  &__control {
    width: 100%;

    &--narrow {
      max-width: 200px;
    }

    :deep(.el-input-number) {
      width: 100%;
    }
  }
}

// 保存条吸在内容底部靠右，与设置类页面一致
.oa-actions {
  display: flex;
  flex-shrink: 0;
  justify-content: flex-end;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.oa-filter {
  flex-shrink: 0;
  padding-bottom: 12px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--border-color);
}

.oa-table-wrapper {
  flex: 1 1 auto;
  min-height: 240px;
  overflow: hidden;
}

.oa-notice {
  flex-shrink: 0;
  padding: 10px 14px;
  margin: 4px 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-control, 6px);
}

.scope-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

@media (max-width: 768px) {
  .oa-fields {
    grid-template-columns: 1fr;
  }
}
</style>
