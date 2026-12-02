import request from "@/utils/request";
import type { PageParams } from "./common";

/**
 * 日志通道（与后端 `LogChannel` 一致）
 *
 * `activity` 是 v3 接口层保留的通道（活动日志），v3 页面没有独立页签，这里同样只提供方法。
 */
export type LogChannel =
  | "system"
  | "runtime"
  | "admin-logins"
  | "api"
  | "sms"
  | "email"
  | "tasks"
  | "gateway"
  | "activity"
  | "upstream"
  | "upstream-uploads";

/** 各通道的筛选项不同，统一成同一份可选参数，未传的键不会出现在请求里 */
export interface LogListParams extends Partial<PageParams> {
  include_summary?: boolean;
  keyword?: string;
  actor_keyword?: string;
  description_keyword?: string;
  ip_address?: string;
  start_date?: string;
  end_date?: string;
  level?: string;
  task_key?: string;
  method?: string;
  module?: string;
  user_type?: string;
  status?: string | number;
  phone?: string;
  email?: string;
  gateway?: string;
  gateway_key?: string;
  driver_key?: string;
  plugin_id?: string | number;
  trace_id?: string;
  action?: string;
  result_status?: string;
  actor_type?: string;
  subject_type?: string;
  ticket_id?: string | number;
  ticket_reply_id?: string | number;
  operation?: string;
  event?: string;
  reason_code?: string;
  provider_key?: string;
  supplier_id?: string | number;
}

export interface LogPageResult {
  list?: Record<string, unknown>[];
  total?: number;
  page?: number;
  page_size?: number;
  summary?: Record<string, unknown>;
}

export interface LogDetailPayload {
  id?: string | number;
  channel?: string;
  source?: string;
  fields?: Record<string, unknown>;
  message?: string;
  context?: Record<string, unknown>;
  created_at?: string;
}

export interface LogCleanupPayload {
  type: string;
  keep_days: number;
  confirm_text: string;
}

export interface LogCleanupResult {
  type?: string;
  keep_days?: number;
  cutoff_at?: string;
  affected?: Record<string, unknown>;
  [key: string]: unknown;
}

/** 日志清理概览：数据库各表计数 + laravel.log 文件信息 + 支持的清理类型 */
export interface LogCleanupOverview {
  database?: Record<string, unknown>;
  file?: Record<string, unknown>;
  supported_cleanup_types?: Array<{ label?: string; value?: string | number }>;
  [key: string]: unknown;
}

export interface ScheduleOverview {
  environment?: Record<string, unknown>;
  tasks?: Record<string, unknown>[];
  recent_logs?: Record<string, unknown>[];
}

export interface QueueJobItem {
  id: number;
  kind: "pending" | "failed";
  queue: string;
  display_name: string;
  attempts: number;
  max_tries: number | null;
  uuid?: string | null;
  state?: string | null;
  available_at?: string | null;
  created_at?: string | null;
  reserved_at?: string | null;
  failed_at?: string | null;
  exception?: string | null;
}

export interface QueueJobsPage {
  list: QueueJobItem[];
  total: number;
  page: number;
  page_size: number;
  connection: { runtime: string; inspected: string };
}

/**
 * 日志模块用到的权限码
 *
 * v4 的 `AdminPermissions` 只收了口径内的前几项，日志相关的 5 个权限码放在这里，
 * 避免页面里散落裸字符串。
 */
export const LogPermissions = {
  LOG_LIST: "log.list",
  LOG_MANAGE: "log.manage",
  SCHEDULE_VIEW: "schedule.view",
  SCHEDULE_TRIGGER: "schedule.trigger",
  SCHEDULE_QUEUE_MANAGE: "schedule.queue_manage",
} as const;

function toV2Params(params: LogListParams = {}) {
  const { include_summary = false, ...rest } = params;

  return {
    ...rest,
    include_summary: include_summary ? 1 : 0,
  };
}

function toV2SummaryParams(params: LogListParams = {}) {
  const { page: _page, page_size: _pageSize, include_summary: _includeSummary, ...rest } = params;
  return rest;
}

function listChannel(channel: LogChannel, params: LogListParams): Promise<LogPageResult> {
  return request<LogPageResult>({
    url: `/v2/admin/logs/${channel}`,
    params: toV2Params(params),
  }).then((payload) => ({
    ...payload,
    list: (payload.list || []).map(toLegacyLogRow),
    total: Number(payload.total || 0),
    page: Number(payload.page || params.page || 1),
    page_size: Number(payload.page_size || params.page_size || 20),
    summary: payload.summary || {},
  }));
}

function summaryChannel(channel: LogChannel, params: LogListParams): Promise<Record<string, unknown>> {
  return request<Record<string, unknown>>({
    url: `/v2/admin/log-summaries/${channel}`,
    params: toV2SummaryParams(params),
  });
}

function detailChannel(channel: LogChannel, id: number | string): Promise<Record<string, unknown>> {
  return request<{ log?: LogDetailPayload }>({
    url: `/v2/admin/logs/${channel}/${encodeURIComponent(String(id))}`,
  }).then((payload) => toLegacyLogDetail(payload.log || {}));
}

/** v2 的摘录字段拼回 v3 页面依赖的 message / description / error_msg */
function toLegacyLogRow(row: Record<string, unknown>): Record<string, unknown> {
  const message = String(row.message_excerpt || row.error_excerpt || "");
  const context = String(row.context_excerpt || "");

  return {
    ...row,
    message,
    content: message,
    description: message,
    error_msg: row.error_excerpt || "",
    detail: context,
    context,
  };
}

/** v2 详情把字段、上下文分开返回，这里摊平成 v3 抽屉直接消费的行 */
function toLegacyLogDetail(log: LogDetailPayload): Record<string, unknown> {
  const fields = log.fields || {};
  const context = log.context || {};

  return {
    ...fields,
    id: fields.id || log.id,
    channel: log.channel,
    source: log.source || fields.source,
    message: log.message || "",
    content: log.message || "",
    description: log.message || "",
    detail: context,
    context,
    params: context.params,
    request_data: context.request_data,
    response_data: context.response_data,
    request_meta: context.request_meta,
    response_meta: context.response_meta,
    summary: context.summary || fields.summary,
    raw: log.message || "",
    created_at: log.created_at || fields.created_at,
  };
}

export const logApi = {
  list: (channel: LogChannel, params: LogListParams) => listChannel(channel, params),
  summary: (channel: LogChannel, params: LogListParams) => summaryChannel(channel, params),
  detail: (channel: LogChannel, id: number | string) => detailChannel(channel, id),
  cleanupOverview: () => request<LogCleanupOverview>({ url: "/v2/admin/log-cleanups/overview" }),
  cleanup: (data: LogCleanupPayload) =>
    request<{ detail?: { cleanup?: LogCleanupResult } } | LogCleanupResult>({
      url: "/v2/admin/log-cleanups",
      method: "post",
      data,
    }).then((response) => {
      const detail = (response as { detail?: { cleanup?: LogCleanupResult } }).detail;
      return detail?.cleanup || (response as LogCleanupResult);
    }),
  schedules: {
    overview: () => request<ScheduleOverview>({ url: "/v2/admin/schedules/overview" }),
    trigger: (data: { task: string }) =>
      request<Record<string, unknown>>({
        url: "/v2/admin/schedule-triggers",
        method: "post",
        data,
      }).then((response) => {
        const detail = (response as { detail?: { task?: Record<string, unknown> } }).detail;
        return detail?.task || response;
      }),
    queueJobs: (params: { queue: "pending" | "failed"; page?: number; page_size?: number }) =>
      request<QueueJobsPage>({ url: "/v2/admin/schedule-queue-jobs", params }),
    deleteQueueJob: (queue: "pending" | "failed", id: number | string) =>
      request<Record<string, unknown>>({
        url: `/v2/admin/schedule-queue-jobs/${queue}/${id}`,
        method: "delete",
      }),
    clearQueueJobs: (queue: "pending" | "failed") =>
      request<{ deleted_count: number }>({
        url: `/v2/admin/schedule-queue-jobs/${queue}`,
        method: "delete",
      }),
  },
};

export default logApi;
