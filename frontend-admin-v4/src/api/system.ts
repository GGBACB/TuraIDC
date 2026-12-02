import request, { http } from "@/utils/request";
import { filenameFromDisposition, saveBlob } from "@/utils/download";
import type { PageParams, PageResult } from "./common";

/**
 * 系统模块：员工 / 角色权限 / 数据库 / 缓存 / 插件 / 开放接口
 *
 * v3 把这六块拆在 admin-staff.ts、admin-roles.ts、admin/database.ts、admin/redis.ts、
 * admin/plugins.ts、admin/openApi.ts 六个文件里，接口路径与返回结构原样沿用，
 * v4 合并成一个模块文件：这些接口只在系统类页面使用，拆开反而要来回对照。
 */

/** 后端 AdminPermissions 中系统模块用到的权限码；auth.ts 只登记了 P0 的四项 */
export const SystemPermissions = {
  ALL: "*",
  STAFF_LIST: "staff.list",
  STAFF_MANAGE: "staff.manage",
  ROLE_LIST: "role.list",
  ROLE_MANAGE: "role.manage",
  PERMISSION_LIST: "permission.list",
  DATABASE_VIEW: "database.view",
  DATABASE_MANAGE: "database.manage",
  INTEGRATION_PLUGIN_VIEW: "integration_plugin.view",
  INTEGRATION_PLUGIN_MANAGE: "integration_plugin.manage",
  INTEGRATION_PLUGIN_TEST: "integration_plugin.test",
  INTEGRATION_PLUGIN_SECRET_REVEAL: "integration_plugin.secret_reveal",
  OPEN_API_VIEW: "open_api.view",
  OPEN_API_MANAGE: "open_api.manage",
  SETTINGS_VIEW: "settings.view",
  SETTINGS_MANAGE: "settings.manage",
} as const;

/* ============================== 员工 ============================== */

export interface StaffListParams extends PageParams {
  keyword?: string;
  status?: number | string;
  role_id?: number | string;
}

export interface StaffRoleOption {
  id: number | string;
  name?: string;
  label?: string;
}

export interface StaffRecord {
  id: number | string;
  username?: string;
  nickname?: string;
  email?: string;
  status?: number | string;
  role_id?: number | string | null;
  role?: StaffRoleOption | null;
  role_label?: string;
  permissions?: string[];
  last_login_at?: string | null;
  last_login_ip?: string;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface StaffPayload {
  /** username / email 仅新建或超级管理员改他人账号时提交 */
  username?: string;
  nickname?: string | null;
  email?: string | null;
  role_id: number | string;
  status: number;
}

export interface CreateStaffPayload extends StaffPayload {
  password: string;
}

export const staffApi = {
  list: (params: StaffListParams) =>
    request<PageResult<StaffRecord>>({ url: "/v2/admin/staff", params }),
  detail: (id: number | string) => request<StaffRecord>({ url: `/v2/admin/staff/${id}` }),
  roles: () => request<{ list?: StaffRoleOption[] }>({ url: "/v2/admin/staff/roles" }),
  create: (data: CreateStaffPayload) =>
    request<StaffRecord>({ url: "/v2/admin/staff", method: "post", data }),
  update: (id: number | string, data: StaffPayload) =>
    request<StaffRecord>({ url: `/v2/admin/staff/${id}`, method: "put", data }),
  /** 启停账号，body 为 { enabled } */
  toggleStatus: (id: number | string, enabled: boolean) =>
    request<unknown>({ url: `/v2/admin/staff/${id}/status`, method: "patch", data: { enabled } }),
  resetPassword: (id: number | string, data: { password: string; password_confirmation: string }) =>
    request<unknown>({ url: `/v2/admin/staff/${id}/password-resets`, method: "post", data }),
  remove: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/staff/${id}`, method: "delete" }),
};

/* ============================== 角色权限 ============================== */

export interface PermissionItem {
  key: string;
  module?: string;
  module_label?: string;
  group?: string;
  group_label?: string;
  name?: string;
  description?: string;
  action?: string;
  action_label?: string;
  risk_level?: "low" | "medium" | "high" | string;
  is_dangerous?: boolean;
  is_all?: boolean;
  sort?: number;
}

export interface RoleRecord {
  id: number | string;
  name?: string;
  label?: string;
  permissions?: string[];
  /** 实际落库的权限码（含隐含权限展开前的原始值），编辑时优先用它回显 */
  stored_permissions?: string[];
  admin_count?: number | string;
  is_builtin?: boolean;
  is_locked?: boolean;
  can_edit_permissions?: boolean;
  can_delete?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface RolePayload {
  name: string;
  label: string;
  permissions: string[];
}

export const roleApi = {
  permissions: () => request<{ list?: PermissionItem[] }>({ url: "/v2/admin/permissions" }),
  list: (params?: { keyword?: string }) =>
    request<{ list?: RoleRecord[] }>({ url: "/v2/admin/roles", params }),
  detail: (id: number | string) => request<RoleRecord>({ url: `/v2/admin/roles/${id}` }),
  create: (data: RolePayload) =>
    request<RoleRecord>({ url: "/v2/admin/roles", method: "post", data }),
  update: (id: number | string, data: RolePayload) =>
    request<RoleRecord>({ url: `/v2/admin/roles/${id}`, method: "put", data }),
  remove: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/roles/${id}`, method: "delete" }),
  copy: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/roles/${id}/copies`, method: "post" }),
};

/* ============================== 数据库 ============================== */

export interface DatabaseTableItem {
  name: string;
  rows: number;
  size_mb: number;
  update_time?: string | null;
}

export interface DatabaseOptimizationCandidate {
  name: string;
  reclaimable_mb: number;
  fragmentation_ratio: number;
}

export interface DatabaseStatus {
  database: string;
  list: DatabaseTableItem[];
  total_count: number;
  total_rows: number;
  total_size_mb: number;
  optimization: {
    candidate_count: number;
    estimated_reclaimable_mb: number;
    candidates: DatabaseOptimizationCandidate[];
    cooldown_remaining_seconds: number;
    last_optimized_at?: string | null;
  };
}

export interface DatabaseOptimizeResult {
  id?: string;
  status?: string;
  message?: string;
  detail?: Record<string, unknown>;
}

/** OPTIMIZE TABLE 在大表上可能跑几分钟，默认 15s 超时会把成功当失败 */
const DATABASE_OPTIMIZE_TIMEOUT = 5 * 60 * 1000;

export const databaseApi = {
  status: () => request<DatabaseStatus>({ url: "/v2/admin/database/status" }),
  optimize: (data?: { tables?: string[] }) =>
    request<DatabaseOptimizeResult>({
      url: "/v2/admin/database/optimizations",
      method: "post",
      data: data || {},
      timeout: DATABASE_OPTIMIZE_TIMEOUT,
      // 建表优化不可重复执行，失败重试会造成第二次锁表
      retry: false,
    }),
  /**
   * 备份是 SQL 文件流（非 JSON 封套），走原始 axios 实例拿 Blob 再自行触发下载；
   * 出错时后端返回 JSON，需要先按文本解析出 message，否则浏览器只会给一个坏文件。
   */
  exportBackup: async (): Promise<void> => {
    const response = await http.request<Blob>({
      url: "/v2/admin/database/backups",
      method: "post",
      responseType: "blob",
      headers: { Accept: "application/sql, application/json" },
    });

    const contentType = String(response.headers["content-type"] || "").toLowerCase();
    if (contentType.includes("application/json")) {
      const text = await response.data.text();
      let message = "导出备份失败";
      try {
        const payload = JSON.parse(text) as { message?: string };
        if (payload?.message) message = String(payload.message);
      } catch {
        // 解析不出就沿用兜底文案
      }
      throw new Error(message);
    }

    const disposition = String(response.headers["content-disposition"] || "");
    saveBlob(response.data, filenameFromDisposition(disposition, `backup_${Date.now()}.sql`));
  },
};

/* ============================== 缓存 ============================== */

export interface RedisConnectionItem {
  name: string;
  database: number;
  connected: boolean;
  message: string;
}

export interface RedisKeyspaceItem {
  database: string;
  keys: number;
  expires: number;
  avg_ttl: number;
}

export interface RedisStatus {
  available: boolean;
  client: string;
  prefix: string;
  cache_store: string;
  connections: RedisConnectionItem[];
  server: Record<string, string>;
  keyspace: RedisKeyspaceItem[];
  memory: Record<string, string | number>;
  stats: Record<string, string | number>;
}

export interface RedisActionResult {
  id?: string;
  status?: string;
  message?: string;
}

export const redisApi = {
  status: () => request<RedisStatus>({ url: "/v2/admin/redis/status" }),
  flushCache: () =>
    request<RedisActionResult>({ url: "/v2/admin/redis/cache/flush", method: "post", data: {} }),
};

/* ============================== 集成插件 ============================== */

export type IntegrationPluginDomain =
  "captcha" | "verification" | "payment" | "mail" | "sms" | "upstream" | "addons";

export interface IntegrationPluginConfigSchema {
  key: string;
  label?: string;
  title?: string;
  type?: string;
  required?: boolean;
  secret?: boolean;
  sensitive?: boolean;
  options?: Record<string, string> | Array<{ label?: string; value?: string | number | boolean }>;
  default?: unknown;
  value?: unknown;
  placeholder?: string;
  description?: string;
  content?: string;
  theme?: "success" | "info" | "warning" | "error";
  width?: "full" | "half";
  disabled?: boolean;
  visible?: boolean;
  min?: number;
  max?: number;
  step?: number;
  rows?: number;
  /** divider 专用：该分组是否可折叠 */
  collapsible?: boolean;
  /** divider 专用：初始是否收起 */
  collapsed?: boolean;
  visible_when?: {
    field?: string;
    operator?: "eq" | "neq" | "in" | "not_in";
    value?: unknown;
  };
}

export interface IntegrationPluginSecretPreview {
  type?: string;
  configured?: boolean;
  count?: number;
  items?: Array<Record<string, unknown>>;
}

export interface IntegrationPluginRuntimeLog {
  id?: number | string;
  trace_id?: string;
  action?: string;
  status?: string;
  error_message?: string;
  created_at?: string | null;
}

export interface IntegrationPluginRecord {
  id?: number | string | null;
  domain: IntegrationPluginDomain;
  slug: string;
  key: string;
  name: string;
  version?: string;
  entry_class?: string;
  provider_class?: string | null;
  capabilities?: string[];
  config_schema?: IntegrationPluginConfigSchema[];
  base_path?: string;
  is_installed?: boolean;
  is_enabled?: boolean;
  can_enable?: boolean;
  enable_disabled_reason?: string | null;
  status?: number;
  installed_at?: string | null;
  updated_at?: string | null;
  config?: Record<string, unknown>;
  has_secret_values?: Record<string, boolean>;
  secret_previews?: Record<string, IntegrationPluginSecretPreview>;
  binding_counts?: Record<string, number>;
  business_reference_count?: number;
  delete_mode?: "delete" | "disable_archive" | "not_installed" | string;
  manifest_missing?: boolean;
  latest_runtime_log?: IntegrationPluginRuntimeLog | null;
}

export interface IntegrationPluginSecretValueResponse {
  key: string;
  value: unknown;
}

export interface IntegrationPluginActionResult {
  id?: number | string;
  status?: string;
  task_id?: string;
  message?: string;
  detail?: Record<string, unknown>;
}

export interface IntegrationPluginTestResultData {
  success?: boolean;
  action?: string;
  message?: string;
  data?: Record<string, unknown>;
  raw?: Record<string, unknown>;
  status?: number;
  sent?: boolean;
  certify_id?: string;
  verify_url?: string;
  task_no?: string;
  qr_code?: string;
  out_trade_no?: string;
  verified?: boolean;
  healthy?: boolean;
  capability?: string;
  error_type?: string;
  amount?: number | string;
  provider?: string;
  entry_class?: string;
  provider_class?: string;
  trace_id?: string;
}

export interface IntegrationPluginTestResult {
  id?: number | string;
  status?: string;
  task_id?: string;
  message?: string;
  detail?: {
    type?: string;
    result?: IntegrationPluginTestResultData;
  };
}

export interface IntegrationPluginListResponse {
  list?: IntegrationPluginRecord[];
  total?: number;
  page?: number;
  page_size?: number;
}

interface V2IntegrationPluginRecord extends IntegrationPluginRecord {
  configured_credentials?: Record<string, boolean>;
  credential_previews?: Record<string, IntegrationPluginSecretPreview>;
}

interface V2IntegrationPluginDetailResponse {
  plugin?: V2IntegrationPluginRecord;
}

interface V2IntegrationPluginSchemaResponse {
  schema?: IntegrationPluginConfigSchema[];
}

function normalizeV2PluginRecord(
  record?: V2IntegrationPluginRecord,
  schema?: V2IntegrationPluginSchemaResponse,
): IntegrationPluginRecord {
  const plugin = record || ({} as V2IntegrationPluginRecord);

  return {
    ...plugin,
    config_schema: Array.isArray(schema?.schema)
      ? schema.schema.map((field) => ({
          ...field,
          secret: Boolean(field.secret ?? field.sensitive),
        }))
      : plugin.config_schema || [],
    // v2 接口把密钥状态叫 configured_credentials，字段对齐到这里，页面只认一套
    has_secret_values: plugin.has_secret_values || plugin.configured_credentials || {},
    secret_previews: plugin.secret_previews || plugin.credential_previews || {},
  };
}

export const pluginsApi = {
  list: (params?: { domain?: IntegrationPluginDomain | "" }) =>
    request<IntegrationPluginListResponse>({ url: "/v2/admin/integration-plugins", params }),
  scan: async (params?: { domain?: IntegrationPluginDomain | "" }) => {
    await request<IntegrationPluginActionResult>({
      url: "/v2/admin/integration-plugin-scans",
      method: "post",
      data: params || {},
    });
    return request<IntegrationPluginListResponse>({
      url: "/v2/admin/integration-plugins",
      params,
    });
  },
  install: async (data: { domain: IntegrationPluginDomain; slug: string }) => {
    const detail = await request<V2IntegrationPluginDetailResponse>({
      url: "/v2/admin/integration-plugins",
      method: "post",
      data,
    });
    return normalizeV2PluginRecord(detail.plugin);
  },
  detail: async (id: number | string) => {
    const [detail, schema] = await Promise.all([
      request<V2IntegrationPluginDetailResponse>({ url: `/v2/admin/integration-plugins/${id}` }),
      request<V2IntegrationPluginSchemaResponse>({
        url: `/v2/admin/integration-plugins/${id}/schema`,
      }),
    ]);
    return normalizeV2PluginRecord(detail.plugin, schema);
  },
  updateConfig: async (id: number | string, config: Record<string, unknown>) => {
    const [detail, schema] = await Promise.all([
      request<V2IntegrationPluginDetailResponse>({
        url: `/v2/admin/integration-plugins/${id}/config`,
        method: "put",
        data: { config },
      }),
      request<V2IntegrationPluginSchemaResponse>({
        url: `/v2/admin/integration-plugins/${id}/schema`,
      }),
    ]);
    return normalizeV2PluginRecord(detail.plugin, schema);
  },
  revealSecret: (id: number | string, key: string) =>
    request<IntegrationPluginSecretValueResponse>({
      url: `/v2/admin/integration-plugins/${id}/secrets/${encodeURIComponent(key)}`,
    }),
  setEnabled: (id: number | string, enabled: boolean) =>
    request<IntegrationPluginActionResult>({
      url: `/v2/admin/integration-plugins/${id}/status`,
      method: "patch",
      data: { enabled },
    }),
  remove: (id: number | string, force = false) =>
    request<IntegrationPluginActionResult>({
      url: `/v2/admin/integration-plugins/${id}${force ? "?force=1" : ""}`,
      method: "delete",
    }),
  healthCheck: (id: number | string) =>
    request<IntegrationPluginTestResult>({
      url: `/v2/admin/integration-plugins/${id}/tasks`,
      method: "post",
      data: { type: "health_check" },
    }),
  testEmail: (id: number | string, data: { account_index: number; to: string }) =>
    request<IntegrationPluginTestResult>({
      url: `/v2/admin/integration-plugins/${id}/tasks`,
      method: "post",
      data: { type: "test_email", payload: data },
    }),
  testSms: (id: number | string, data: { phone: string }) =>
    request<IntegrationPluginTestResult>({
      url: `/v2/admin/integration-plugins/${id}/tasks`,
      method: "post",
      data: { type: "test_sms", payload: data },
    }),
  testVerification: (id: number | string, data: { real_name: string; card_no: string }) =>
    request<IntegrationPluginTestResult>({
      url: `/v2/admin/integration-plugins/${id}/tasks`,
      method: "post",
      data: { type: "test_verification", payload: data },
    }),
  testPayment: (id: number | string) =>
    request<IntegrationPluginTestResult>({
      url: `/v2/admin/integration-plugins/${id}/tasks`,
      method: "post",
      data: { type: "test_payment", payload: {} },
    }),
  testCaptcha: (
    id: number | string,
    data: { lot_number: string; captcha_output: string; pass_token: string; gen_time: string },
  ) =>
    request<IntegrationPluginTestResult>({
      url: `/v2/admin/integration-plugins/${id}/tasks`,
      method: "post",
      data: { type: "test_captcha", payload: data },
    }),
  testConnection: (id: number | string) =>
    request<IntegrationPluginTestResult>({
      url: `/v2/admin/integration-plugins/${id}/tasks`,
      method: "post",
      data: { type: "test_connection", payload: {} },
    }),
};

/**
 * 上游插件域的两个面板开关挂在系统设置（system 分组）里，
 * 只读一次列表就够，不为两个布尔值单独建接口。
 */
export interface PanelSettingItem {
  key: string;
  value?: unknown;
  [key: string]: unknown;
}

export const panelSettingsApi = {
  list: (params: { group: string; page: number; page_size: number }) =>
    request<PageResult<PanelSettingItem>>({ url: "/v2/admin/settings", params }),
  save: (data: { group: string; settings: Record<string, unknown> }) =>
    request<unknown>({ url: "/v2/admin/settings", method: "post", data }),
};

/* ============================== 开放接口 ============================== */

export interface OpenApiConfig {
  enabled: number;
  require_phone: number;
  require_verified: number;
  max_keys_per_user: number;
  rate_limit: number;
  write_rate_limit: number;
  usage_log_retention_days: number;
}

export interface OpenApiKeyUser {
  id?: number;
  email?: string;
  phone?: string;
  nickname?: string;
  status?: number;
}

export type OpenApiScopeLevel = "read" | "write";

export interface OpenApiKeyRecord {
  id: number;
  name?: string;
  key_prefix?: string;
  secret_last4?: string;
  scopes?: Record<string, OpenApiScopeLevel>;
  expires_at?: string | null;
  ip_allowlist?: string[];
  status?: "enabled" | "disabled";
  last_used_at?: string | null;
  created_at?: string;
  user?: OpenApiKeyUser | null;
  [key: string]: unknown;
}

export interface OpenApiKeyListParams extends PageParams {
  keyword?: string;
  status?: string;
}

export interface OpenApiUsageLogRecord {
  id?: number;
  user_id?: number;
  method?: string;
  path?: string;
  status_code?: number;
  ip?: string;
  duration_ms?: number;
  created_at?: string;
  [key: string]: unknown;
}

export interface OpenApiUpstreamLogParams extends PageParams {
  user_id?: number;
  status_code?: number;
}

export const openApiApi = {
  getConfig: () => request<OpenApiConfig>({ url: "/v2/admin/open-api/config" }),
  saveConfig: (data: OpenApiConfig) =>
    request<OpenApiConfig>({ url: "/v2/admin/open-api/config", method: "put", data }),
  keys: (params: OpenApiKeyListParams) =>
    request<PageResult<OpenApiKeyRecord>>({ url: "/v2/admin/open-api/keys", params }),
  setStatus: (id: number | string, status: "enabled" | "disabled") =>
    request<{ key?: OpenApiKeyRecord }>({
      url: `/v2/admin/open-api/keys/${id}/status`,
      method: "patch",
      data: { status },
    }),
  remove: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/open-api/keys/${id}`, method: "delete" }),
  usageLogs: (id: number | string, params: PageParams) =>
    request<PageResult<OpenApiUsageLogRecord>>({
      url: `/v2/admin/open-api/keys/${id}/usage-logs`,
      params,
    }),
  /**
   * 魔方财务上游链路审计：该链路日志 api_key_id=0 为哨兵值，
   * 按密钥 id 取不到，只能走这个独立接口
   */
  upstreamUsageLogs: (params: OpenApiUpstreamLogParams) =>
    request<PageResult<OpenApiUsageLogRecord>>({
      url: "/v2/admin/open-api/upstream-usage-logs",
      params,
    }),
};
