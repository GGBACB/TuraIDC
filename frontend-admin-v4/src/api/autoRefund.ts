import request, { ApiError } from "@/utils/request";
import type { PageResult } from "./common";

/**
 * 自助退款（`addons/auto_refund`）管理端接口。
 *
 * 插件未启用时 `/api/v2/admin/auto-refund/*` 整体 404，入口由路由 `meta.requiresFeature`
 * 收敛，所以这里不做 feature 判断，只负责取数与形状归一化。
 *
 * 归一化的必要性：契约钉死了「展示哪些字段」，但没逐字段钉死 JSON 结构（实例名可能在
 * `service.name`，也可能平铺在 `service_name`）。把常见别名收口成一套稳定视图模型，
 * 后端换键名不会让整页变空白。
 */

/** 归属用户 / 操作管理员的归一化形态（管理端不脱敏） */
export interface AutoRefundActor {
  id: number | null;
  email: string;
  nickname: string;
  display_name: string;
  phone: string;
}

/** 台账列表 / 详情的一行（数据表 `auto_refund_applications`） */
export interface AutoRefundApplication {
  id: number;
  application_no: string;
  status: string;
  /** manual / auto / api_ticket / bridge */
  refund_type: string;
  refund_type_label: string;
  /** 实际外发通道：bridge / api_ticket / local */
  channel: string;
  channel_label: string;
  ticket_id: number | null;
  upstream_ticket_id: string;
  /** 提交那一刻的策略快照（契约里是 JSON 字符串） */
  policy_snapshot: unknown;
  user_id: number | null;
  user: AutoRefundActor | null;
  service_id: number | null;
  service_name: string;
  product_name: string;
  order_id: number | null;
  invoice_id: number | null;
  upstream_product_id: string;
  reason: string;
  /** 金额统一成两位小数字符串，空值给空串，由页面决定显示 '-' */
  estimated_amount: string;
  settled_amount: string;
  active_service_id: number | null;
  upstream_code: number | null;
  upstream_msg: string;
  trace_id: string;
  /** 脱敏后的请求/响应摘要，键名不固定，页面按 JSON 原文展示 */
  response_meta: unknown;
  submitted_at: string;
  cancelled_at: string;
  settled_at: string;
  operator_id: number | null;
  operator: AutoRefundActor | null;
  settle_remark: string;
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

export interface AutoRefundApplicationListParams {
  page?: number;
  page_size?: number;
  status?: string;
  refund_type?: string;
  channel?: string;
  keyword?: string;
  start_date?: string;
  end_date?: string;
}

/** 商品退款策略的一行（`auto_refund_product_rules`，一行一个商品） */
export interface AutoRefundProductRule {
  product_id: number;
  product_name: string;
  /** 一级商品分组名（「同类产品首次」按它判定），无分组时为空串 */
  group_name: string;
  /** manual / auto / api_ticket / bridge */
  refund_type: string;
  /** duration / month / full */
  refund_rule: string;
  /** product_first / category_first / within_hours */
  requirement: string;
  /** 小时，仅 requirement=within_hours 生效 */
  window_hours: number | null;
  enabled: boolean;
  /** 是否已有策略行 */
  configured: boolean;
  updated_at: string;
  [key: string]: unknown;
}

export interface AutoRefundProductRuleListParams {
  page?: number;
  page_size?: number;
  /** 商品 ID / 名称 / 分组名关键字 */
  keyword?: string;
  /** all / configured / unconfigured */
  status?: string;
}

/** `PUT /product-rules/{product}` 的请求体，键名由契约钉死，不要改名 */
export interface AutoRefundProductRulePayload {
  refund_type: string;
  refund_rule: string;
  requirement: string;
  window_hours: number;
  enabled: boolean;
}

export interface AutoRefundSettlePayload {
  amount: number;
  remark?: string;
}

export interface AutoRefundRemarkPayload {
  remark: string;
}

/** 「测试上游连接」结果：机器数 + 上游服务器时间与本地时间差 */
export interface AutoRefundUpstreamTestResult {
  ok: boolean;
  message: string;
  machine_count: number | null;
  server_time: string;
  server_timestamp: number | null;
  /** 正数表示上游比本地快 */
  time_offset_seconds: number | null;
  latency_ms: number | null;
}

/** 上游机器对账的一行：上游全量机器 + 本地绑定情况 */
export interface AutoRefundUpstreamProduct {
  hostid: string;
  product_name: string;
  domain: string;
  ip: string;
  next_due_date: string;
  service_id: number | null;
  service_name: string;
  user_id: number | null;
  user: AutoRefundActor | null;
  bound: boolean;
}

export interface AutoRefundUpstreamProducts {
  list: AutoRefundUpstreamProduct[];
  total: number;
  bound: number;
  unbound: number;
  /** 上游不可用时后端给的说明 */
  upstream_error: string;
}

// ─── 契约枚举与文案 ──────────────────────────────────────────
//
// 取值与后端一字不差；中文文案与「一句人话说明」集中在这一个文件里，是因为列表页、
// 详情抽屉、商品策略页三处都要用同一套说法——分头写必然漂移。每个取值配说明的原因：
// 只给 `category_first` / `product_first` 这种值，运营看不出差别，而这两个口径搞混
// 就是多退一次钱。

export interface RefundEnumOption {
  value: string;
  label: string;
  hint: string;
}

export const REFUND_TYPE_MAP: Record<string, { label: string; hint: string }> = {
  manual: { label: "人工审核", hint: "只落台账，等管理员核对后点结算" },
  auto: { label: "自动退款", hint: "提交后立刻走既有退款链路退回用户余额" },
  api_ticket: { label: "API 工单退款", hint: "向上游提交工单申请退款" },
  bridge: { label: "插件间对接", hint: "调上游 api.php 提交，由上游自己审核" },
};

export const REFUND_RULE_MAP: Record<string, { label: string; hint: string }> = {
  duration: { label: "按时长折算", hint: "按已用天数扣减，用掉的部分不退" },
  month: { label: "按月折算", hint: "按整月向上取整扣减，不满一个月算一个月" },
  full: { label: "全额退款", hint: "原价全退，不看已用时长" },
};

export const REQUIREMENT_MAP: Record<string, { label: string; hint: string }> = {
  product_first: { label: "产品首次", hint: "同一商品仅限首次退款" },
  category_first: { label: "同类产品首次", hint: "同一级商品分组仅限首次" },
  within_hours: { label: "指定时间内", hint: "开通后 N 小时内可申请退款" },
};

export const CHANNEL_MAP: Record<string, { label: string; hint: string }> = {
  bridge: { label: "上游接口", hint: "通过上游 api.php 插件间对接提交" },
  api_ticket: { label: "上游工单", hint: "在本站建工单并投递到上游工单系统" },
  local: { label: "仅本站", hint: "不外发上游，本站人工审核后结算" },
};

/** 商品策略的配置状态：没策略 = 未配置；有策略但停用 = 已停用 */
export const PRODUCT_RULE_STATUS_MAP: Record<string, { label: string; tagType: string }> = {
  configured: { label: "已配置", tagType: "success" },
  unconfigured: { label: "未配置", tagType: "warning" },
  disabled: { label: "已停用", tagType: "info" },
};

function resolveEnumLabel(
  map: Record<string, { label: string }>,
  value: unknown,
  backendLabel?: unknown,
): string {
  const key = String(value ?? "");
  if (map[key]) return map[key].label;

  // 后端 label 只当兜底：契约没收录的新取值至少还能显示点东西
  const fallback = String(backendLabel ?? "").trim() || key.trim();
  return fallback || "-";
}

export function refundTypeLabel(value: unknown, backendLabel?: unknown): string {
  return resolveEnumLabel(REFUND_TYPE_MAP, value, backendLabel);
}

export function refundRuleLabel(value: unknown): string {
  return resolveEnumLabel(REFUND_RULE_MAP, value);
}

export function requirementLabel(value: unknown): string {
  return resolveEnumLabel(REQUIREMENT_MAP, value);
}

export function channelLabel(value: unknown, backendLabel?: unknown): string {
  return resolveEnumLabel(CHANNEL_MAP, value, backendLabel);
}

function toEnumOptions(map: Record<string, { label: string; hint: string }>): RefundEnumOption[] {
  return Object.entries(map).map(([value, config]) => ({ value, ...config }));
}

export function refundTypeOptions(): RefundEnumOption[] {
  return toEnumOptions(REFUND_TYPE_MAP);
}

export function refundRuleOptions(): RefundEnumOption[] {
  return toEnumOptions(REFUND_RULE_MAP);
}

export function requirementOptions(): RefundEnumOption[] {
  return toEnumOptions(REQUIREMENT_MAP);
}

export function channelOptions(): RefundEnumOption[] {
  return toEnumOptions(CHANNEL_MAP);
}

export function productRuleStatusOf(row: { configured: boolean; enabled: boolean }): string {
  if (!row.configured) return "unconfigured";
  return row.enabled ? "configured" : "disabled";
}

// ─── 归一化 ──────────────────────────────────────────────────

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : String(value);
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const text = toText(value).trim();
    if (text !== "") return text;
  }
  return "";
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toNumber(value: unknown, fallback = 0): number {
  return toNullableNumber(value) ?? fallback;
}

/** 金额统一成两位小数字符串；非数字原样返回，交给页面显示原文 */
function toAmountText(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : toText(value);
}

function toBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return value === 1 || value === "1" || value === "true";
}

function normalizeActor(value: unknown): AutoRefundActor | null {
  if (!value || typeof value !== "object") return null;
  const record = toRecord(value);

  return {
    id: toNullableNumber(record.id),
    email: toText(record.email),
    nickname: toText(record.nickname),
    display_name: toText(record.display_name ?? record.displayName),
    phone: toText(record.phone),
  };
}

/** 列表接口可能给 {list}/{items}/{rows}，也可能直接给数组 */
function resolveRowList(value: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(value)) return value as Array<Record<string, unknown>>;

  const record = toRecord(value);
  for (const key of ["list", "items", "rows", "products", "data"]) {
    if (Array.isArray(record[key])) return record[key] as Array<Record<string, unknown>>;
  }
  return [];
}

function normalizeApplication(raw: Record<string, unknown>): AutoRefundApplication {
  const service = toRecord(raw.service);
  const product = toRecord(raw.product);
  const operator = toRecord(raw.operator);

  return {
    id: toNumber(raw.id),
    application_no: toText(raw.application_no),
    status: toText(raw.status),
    refund_type: toText(raw.refund_type),
    refund_type_label: toText(raw.refund_type_label),
    channel: toText(raw.channel),
    channel_label: toText(raw.channel_label),
    ticket_id: toNullableNumber(raw.ticket_id),
    upstream_ticket_id: toText(raw.upstream_ticket_id),
    policy_snapshot: raw.policy_snapshot ?? null,
    user_id: toNullableNumber(raw.user_id ?? toRecord(raw.user).id),
    user: normalizeActor(raw.user),
    service_id: toNullableNumber(raw.service_id),
    service_name: firstText(
      service.service_name,
      service.name,
      raw.service_name,
      product.name,
      product.product_name,
      raw.product_name,
    ),
    product_name: firstText(
      product.name,
      product.product_name,
      raw.product_name,
      service.product_name,
      raw.service_name,
    ),
    order_id: toNullableNumber(raw.order_id),
    invoice_id: toNullableNumber(raw.invoice_id),
    upstream_product_id: toText(raw.upstream_product_id),
    reason: toText(raw.reason),
    estimated_amount: toAmountText(raw.estimated_amount),
    settled_amount: toAmountText(raw.settled_amount),
    active_service_id: toNullableNumber(raw.active_service_id),
    upstream_code: toNullableNumber(raw.upstream_code),
    upstream_msg: toText(raw.upstream_msg),
    trace_id: toText(raw.trace_id),
    response_meta: raw.response_meta ?? null,
    submitted_at: toText(raw.submitted_at),
    cancelled_at: toText(raw.cancelled_at),
    settled_at: toText(raw.settled_at),
    operator_id: toNullableNumber(raw.operator_id ?? operator.id),
    operator: normalizeActor(raw.operator),
    settle_remark: toText(raw.settle_remark),
    created_at: toText(raw.created_at),
    updated_at: toText(raw.updated_at),
  };
}

function normalizeApplicationPage(raw: unknown): PageResult<AutoRefundApplication> {
  const record = toRecord(raw);
  const list = resolveRowList(raw).map(normalizeApplication);

  return {
    list,
    total: toNumber(record.total, list.length),
    page: toNumber(record.page, 1),
    page_size: toNumber(record.page_size, list.length),
  };
}

function normalizeApplicationDetail(raw: unknown): AutoRefundApplication {
  const envelope = toRecord(raw);
  // 后端可能包一层 {application}，也可能直接给申请行
  const source =
    envelope.application && typeof envelope.application === "object"
      ? toRecord(envelope.application)
      : envelope;

  return normalizeApplication(source);
}

/**
 * 连通性测试的结论可能落在信封 message，也可能在 data.message——请求层只解包 data，
 * 所以两处都看；`data` 已经解开过一层，这里再兼容一次嵌套。
 */
function normalizeUpstreamTest(raw: unknown): AutoRefundUpstreamTestResult {
  const envelope = toRecord(raw);
  const payload = toRecord(
    envelope.data && typeof envelope.data === "object" ? envelope.data : envelope,
  );

  return {
    ok: toBool(payload.ok ?? payload.success ?? payload.connected),
    message: firstText(payload.message, envelope.message, payload.detail),
    machine_count: toNullableNumber(
      payload.host_count ??
        payload.machine_count ??
        payload.product_count ??
        payload.products_count ??
        payload.count ??
        payload.total,
    ),
    server_time: firstText(
      payload.upstream_server_time,
      payload.server_time,
      payload.upstream_time,
      payload.remote_time,
      payload.server_datetime,
    ),
    server_timestamp: toNullableNumber(payload.server_timestamp ?? payload.timestamp),
    time_offset_seconds: toNullableNumber(
      payload.skew_seconds ??
        payload.time_offset_seconds ??
        payload.time_offset ??
        payload.time_diff ??
        payload.timestamp_offset ??
        payload.server_time_offset,
    ),
    latency_ms: toNullableNumber(payload.latency_ms ?? payload.elapsed_ms ?? payload.duration_ms),
  };
}

function normalizeUpstreamProduct(raw: Record<string, unknown>): AutoRefundUpstreamProduct {
  const service = toRecord(raw.service);
  const localService = toRecord(raw.local_service);
  const product = toRecord(raw.product);
  const serviceId = toNullableNumber(
    raw.service_id ?? raw.local_service_id ?? service.id ?? localService.id ?? raw.bound_service_id,
  );

  return {
    hostid: firstText(raw.hostid, raw.upstream_product_id, raw.product_id, raw.id),
    product_name: firstText(raw.product_name, raw.product, product.name, raw.name, service.product_name),
    domain: firstText(raw.domain, raw.hostname, service.domain),
    ip: firstText(raw.dedicatedip, raw.dedicated_ip, raw.ip, raw.ip_address),
    next_due_date: firstText(raw.nextduedate, raw.next_due_date, raw.due_date),
    service_id: serviceId,
    service_name: firstText(
      raw.service_name,
      service.service_name,
      service.name,
      localService.service_name,
      localService.name,
    ),
    user_id: toNullableNumber(raw.user_id ?? toRecord(raw.user).id ?? toRecord(service.user).id),
    user: normalizeActor(raw.user ?? service.user),
    bound: Boolean(raw.bound ?? raw.is_bound ?? serviceId),
  };
}

function normalizeUpstreamProducts(raw: unknown): AutoRefundUpstreamProducts {
  const record = toRecord(raw);
  const list = resolveRowList(raw).map(normalizeUpstreamProduct);
  const boundCount = list.filter((item) => item.bound).length;
  const hasBound = record.bound !== undefined || record.bound_count !== undefined;

  return {
    list,
    total: toNumber(record.total, list.length),
    bound: toNumber(record.bound ?? record.bound_count, boundCount),
    // 后端没给未绑定数时按「总数 - 已绑定」推，避免展示成 0
    unbound: hasBound
      ? toNumber(record.unbound ?? record.unbound_count, list.length - boundCount)
      : list.length - boundCount,
    upstream_error: firstText(record.upstream_error),
  };
}

/** 策略块可能平铺在行上，也可能包一层 `policy` / `rule` */
function resolvePolicyRecord(raw: Record<string, unknown>): Record<string, unknown> {
  for (const key of ["policy", "rule", "product_rule", "refund_policy"]) {
    const value = raw[key];
    if (value && typeof value === "object" && !Array.isArray(value)) return toRecord(value);
  }
  return {};
}

function normalizeProductRule(raw: Record<string, unknown>): AutoRefundProductRule {
  const product = toRecord(raw.product);
  const group = toRecord(raw.group ?? product.group);
  const policy = resolvePolicyRecord(raw);
  const hasConfiguredFlag =
    raw.configured !== undefined || raw.has_rule !== undefined || raw.policy_configured !== undefined;
  // 没有显式标志时以「有没有类型」判断：一行策略必然带 refund_type
  const configured = hasConfiguredFlag
    ? toBool(raw.configured ?? raw.has_rule ?? raw.policy_configured)
    : firstText(policy.refund_type, raw.refund_type) !== "";

  return {
    product_id: toNumber(raw.product_id ?? raw.id ?? product.id),
    product_name: firstText(raw.product_name, raw.name, product.product_name, product.name),
    group_name: firstText(
      raw.group_name,
      raw.product_group_name,
      raw.first_group_name,
      raw.category_name,
      group.name,
      product.group_name,
    ),
    refund_type: firstText(raw.refund_type, policy.refund_type),
    refund_rule: firstText(raw.refund_rule, policy.refund_rule),
    requirement: firstText(raw.requirement, raw.refund_requirement, policy.requirement),
    window_hours: toNullableNumber(raw.window_hours ?? policy.window_hours),
    // 建表默认 1：行上没给 enable 时按启用理解，未配置商品不该显示成「已停用」
    enabled: toBool(raw.enabled ?? policy.enabled ?? 1),
    configured,
    updated_at: firstText(raw.updated_at, raw.modified_at, raw.last_modified_at),
  };
}

function normalizeProductRulePage(raw: unknown): PageResult<AutoRefundProductRule> {
  const record = toRecord(raw);
  const list = resolveRowList(raw).map(normalizeProductRule);

  return {
    list,
    total: toNumber(record.total, list.length),
    page: toNumber(record.page, 1),
    page_size: toNumber(record.page_size, list.length),
  };
}

export const autoRefundApi = {
  applications: (params: AutoRefundApplicationListParams) =>
    request<unknown>({ url: "/v2/admin/auto-refund/applications", params }).then(
      normalizeApplicationPage,
    ),

  application: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/auto-refund/applications/${id}` }).then(
      normalizeApplicationDetail,
    ),

  productRules: (params: AutoRefundProductRuleListParams) =>
    request<unknown>({ url: "/v2/admin/auto-refund/product-rules", params }).then(
      normalizeProductRulePage,
    ),

  /** 保存单个商品策略：enabled=false 或不建行＝该商品不参与自助退款 */
  saveProductRule: (productId: number | string, payload: AutoRefundProductRulePayload) =>
    request<unknown>({
      url: `/v2/admin/auto-refund/product-rules/${productId}`,
      method: "put",
      data: payload,
    }),

  settle: (id: number | string, payload: AutoRefundSettlePayload) =>
    request<unknown>({
      url: `/v2/admin/auto-refund/applications/${id}/settle`,
      method: "post",
      data: payload,
    }),

  reject: (id: number | string, payload: AutoRefundRemarkPayload) =>
    request<unknown>({
      url: `/v2/admin/auto-refund/applications/${id}/reject`,
      method: "post",
      data: payload,
    }),

  close: (id: number | string, payload: AutoRefundRemarkPayload) =>
    request<unknown>({
      url: `/v2/admin/auto-refund/applications/${id}/close`,
      method: "post",
      data: payload,
    }),

  /**
   * 真打一次上游（插件 request_timeout 默认 15s），超时比全局宽一点。
   *
   * `silent` + 就地转结果：探测失败时后端把中文结论（DNS 错、签名错、超时）放在信封
   * message 里，请求层会把它变成异常消息；这里接住回填成结果对象，页面才能原样展示，
   * 也不会先弹一条全局 toast 再显示同一条内联提示。
   */
  testUpstream: async (): Promise<AutoRefundUpstreamTestResult> => {
    try {
      const raw = await request<unknown>({
        url: "/v2/admin/auto-refund/upstream/test",
        method: "post",
        timeout: 30000,
        silent: true,
      });
      return normalizeUpstreamTest(raw);
    } catch (error) {
      return {
        ok: false,
        message: error instanceof ApiError ? error.message : "上游连接测试失败",
        machine_count: null,
        server_time: "",
        server_timestamp: null,
        time_offset_seconds: null,
        latency_ms: null,
      };
    }
  },

  upstreamProducts: () =>
    request<unknown>({ url: "/v2/admin/auto-refund/upstream/products" }).then(
      normalizeUpstreamProducts,
    ),
};

export default autoRefundApi;
