import request from "@/utils/request";
import type { PageParams, PageResult } from "./common";

/**
 * 工单模块接口
 *
 * 路由前缀与 v3 保持一致：列表/详情/回复/指派挂在 `/v2/admin/tickets`，
 * 传递规则、上传防护、预回复各自独立成资源，便于权限码分别门控。
 */

/** 工单权限码：v4 的 AdminPermissions 尚未登记工单域，就近维护，避免跨文件改动 */
export const TicketPermissions = {
  LIST: "ticket.list",
  REPLY: "ticket.reply",
  MANAGE: "ticket.manage",
  DELIVERY_MANAGE: "ticket.delivery_manage",
  PRE_REPLY_MANAGE: "ticket.pre_reply_manage",
} as const;

/** 工单状态：0 开启 / 1 客户回复 / 2 员工回复 / 3 已关闭 */
export const TICKET_STATUS = {
  OPEN: 0,
  CLIENT_REPLY: 1,
  STAFF_REPLY: 2,
  CLOSED: 3,
} as const;

/** 管理端三个分栏（= 后端 status 过滤值） */
export type TicketBucket = "pending" | "handled" | "closed";

export interface TicketListParams extends PageParams {
  keyword?: string;
  status?: string | number;
  priority?: string | number;
  department?: string;
}

export interface TicketUserBrief {
  id?: number | string;
  email?: string;
  nickname?: string;
  display_name?: string;
}

export interface TicketAssigneeBrief {
  id?: number | string;
  username?: string;
  nickname?: string;
}

export interface TicketAttachment {
  id?: string;
  name?: string;
  path?: string;
  url?: string | null;
  deleted?: boolean;
  type?: string;
  size?: number;
  mime_type?: string;
}

export interface TicketQuote {
  id?: number | string;
  sender_name?: string;
  content?: string;
  recalled?: boolean;
}

export interface TicketReply {
  id: number | string;
  ticket_id?: number | string;
  user_id?: number | string;
  content?: string;
  is_staff?: boolean | number;
  sender_type?: string;
  sender_name?: string;
  attachments?: TicketAttachment[];
  recalled?: boolean;
  recalled_at?: string | null;
  quote?: TicketQuote | null;
  created_at?: string;
}

export interface TicketServiceSpec {
  key?: string;
  label?: string;
  value?: string;
}

/** 关联实例摘要（v2 详情只给到这些字段） */
export interface TicketLinkedService {
  id?: number | string;
  name?: string;
  display_name?: string;
  domain?: string;
  status?: number;
  status_label?: string;
  billing_cycle?: string;
  billing_cycle_label?: string;
  amount?: string;
  expires_at?: string;
  specs?: TicketServiceSpec[];
  /** 连接信息按 v3 结构预留：当前后端详情接口不返回，页面兜底展示 '--' */
  connection?: {
    dedicated_ip?: string;
    internal_ip?: string;
    username?: string;
    password?: string;
    has_password?: boolean;
    port?: number | string;
  };
}

export interface TicketRecord {
  id: number | string;
  user_id?: number | string;
  subject?: string;
  status?: number | string;
  status_label?: string;
  priority?: number | string;
  priority_label?: string;
  department?: string;
  department_label?: string;
  service_id?: number | string | null;
  assignee_id?: number | string | null;
  close_reason?: string | null;
  close_reason_label?: string | null;
  created_at?: string;
  updated_at?: string;
  user?: TicketUserBrief | null;
  assignee?: TicketAssigneeBrief | null;
}

export interface TicketSummary {
  pending?: number;
  handled?: number;
  closed?: number;
  open?: number;
  client_reply?: number;
  staff_reply?: number;
  closed_today?: number;
  total?: number;
}

export interface TicketUpstreamDelivery {
  configured?: boolean;
  status?: string;
  status_label?: string;
  provider_key?: string | null;
  supplier_id?: number | string | null;
  upstream_department_id?: string | null;
  upstream_service_id?: string | null;
  upstream_ticket_id?: string | null;
  attempts?: number;
  last_attempt_at?: string | null;
  delivered_at?: string | null;
  last_error?: string | null;
  last_event?: {
    event?: string;
    status?: string;
    reason_code?: string | null;
    message?: string | null;
    occurred_at?: string | null;
  } | null;
}

export interface TicketUpstreamDeliveryLog {
  id: number | string;
  direction?: string;
  operation?: string;
  event?: string;
  status?: string;
  status_label?: string;
  reason_code?: string | null;
  attempt?: number | null;
  http_status?: number | null;
  duration_ms?: number | null;
  message?: string | null;
  occurred_at?: string | null;
}

export interface TicketDetail extends TicketRecord {
  service?: TicketLinkedService | null;
  replies?: TicketReply[];
  replies_summary?: { total?: number; default_page_size?: number };
  upstream_delivery?: TicketUpstreamDelivery;
}

export interface TicketAdminUser {
  id: number | string;
  username?: string;
  nickname?: string;
  email?: string;
}

export interface TicketReplyPayload {
  content?: string;
  attachments?: string[];
  quote_reply_id?: number | string;
}

export type TicketDeliveryScopeMode = "all" | "selected";

export interface TicketDeliveryRuleRecord {
  id: number | string;
  name?: string;
  department?: string;
  supplier_id?: number | string | null;
  provider_key?: string;
  product_scope_mode?: TicketDeliveryScopeMode;
  product_ids?: Array<number | string>;
  upstream_department_id?: string;
  enabled?: boolean;
  sync_admin_replies?: boolean;
  mask_keywords?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface TicketDeliveryRulePayload {
  name: string;
  department: string;
  supplier_id: number | string;
  /** 上游链路标识；后端在保存时固定为 ZJMF 财务，因此可不传 */
  provider_key?: string;
  product_scope_mode: TicketDeliveryScopeMode;
  product_ids: Array<number | string>;
  upstream_department_id: string;
  enabled: boolean;
  sync_admin_replies: boolean;
  mask_keywords?: string;
}

export interface TicketDeliveryDepartment {
  id: string;
  name: string;
  description?: string;
}

export interface TicketUploadGuardConfig {
  upload_image_enabled?: boolean;
  allowed_ips?: string;
  rate_limit?: number;
  block_non_whitelisted?: boolean;
  unused_retention_minutes?: number;
}

export interface TicketUploadGuardPayload {
  upload_image_enabled: boolean;
  allowed_ips: string;
  rate_limit: number;
  block_non_whitelisted: boolean;
}

export interface TicketPreReplySettings {
  enabled?: boolean;
  admin_user_id?: number | string;
  content?: string;
  upstream_content?: string;
}

export interface TicketPreReplySettingsPayload {
  enabled: boolean;
  // 停用时只提交开关；管理员与内容仅在启用时提交，缺失字段由后端保留旧值
  admin_user_id?: number | string;
  content?: string;
  upstream_content?: string;
}

export interface TicketPreReplySettingsResponse {
  settings?: TicketPreReplySettings;
  admin_users?: TicketAdminUser[];
}

/** 传递规则的下拉数据源：按 ZJMF 供应商与其绑定商品过滤 */
export interface TicketDeliverySupplier {
  id: number | string;
  name?: string;
  provider_key?: string;
  provider_label?: string;
  status?: number | string;
}

export interface TicketDeliveryProduct {
  id: number | string;
  name?: string;
  display_name?: string;
  product_display_name?: string;
}

type TicketDetailEnvelope = { ticket?: TicketDetail | null };
type TicketRepliesEnvelope = {
  list?: TicketReply[];
  total?: number;
  page?: number;
  page_size?: number;
};

/**
 * 详情 + 全部回复
 *
 * v3 只取回复的第一页（page_size=100），超过 100 条时最新消息会被截断——
 * 而回复按时间正序返回，缺的正是客服最需要的尾部。这里按 total 翻页取全，
 * 上限 10 页用于挡住异常总数导致的请求风暴。
 */
async function fetchDetailWithReplies(
  id: number | string,
  options: { retry?: boolean } = {},
): Promise<TicketDetail> {
  // 轮询路径要关掉重试：5xx 时每次轮询会自己放大 3 倍请求
  const retry = options.retry === false ? false : undefined;
  const [detailEnvelope, firstPage] = await Promise.all([
    request<TicketDetailEnvelope>({ url: `/v2/admin/tickets/${id}`, retry }),
    request<TicketRepliesEnvelope>({
      url: `/v2/admin/tickets/${id}/replies`,
      params: { page: 1, page_size: 100 },
      retry,
    }),
  ]);

  const ticket = detailEnvelope.ticket || ({} as TicketDetail);
  const replies = Array.isArray(firstPage.list) ? [...firstPage.list] : [];
  const total = Number(firstPage.total ?? replies.length);
  let page = 2;

  while (replies.length < total && page <= 10) {
    const next = await request<TicketRepliesEnvelope>({
      url: `/v2/admin/tickets/${id}/replies`,
      params: { page, page_size: 100 },
      retry,
    });
    const list = Array.isArray(next.list) ? next.list : [];
    if (list.length === 0) break;
    replies.push(...list);
    page += 1;
  }

  return { ...ticket, replies };
}

export const ticketApi = {
  list: (params: TicketListParams) =>
    request<PageResult<TicketRecord>>({ url: "/v2/admin/tickets", params }),

  /** 各栏角标：pending / handled / closed */
  summary: () => request<TicketSummary>({ url: "/v2/admin/tickets/summary" }),

  /** 指派候选：可回复工单的启用管理员 */
  adminUsers: () => request<{ list?: TicketAdminUser[] }>({ url: "/v2/admin/tickets/admin-users" }),

  detail: (id: number | string, options: { retry?: boolean } = {}) =>
    fetchDetailWithReplies(id, options),

  /** 轮询探测：只取详情封套（1 个请求），带 replies_summary.total 用来判断有没有新回复 */
  probe: (id: number | string) =>
    request<TicketDetailEnvelope>({ url: `/v2/admin/tickets/${id}`, retry: false }),

  close: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/tickets/${id}/closures`, method: "post" }),

  reopen: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/tickets/${id}/reopen`, method: "post" }),

  assign: (id: number | string, assigneeId: number | string) =>
    request<unknown>({
      url: `/v2/admin/tickets/${id}/assignment`,
      method: "put",
      data: { assignee_id: assigneeId },
    }),

  reply: (id: number | string, data: TicketReplyPayload) =>
    request<{ reply?: TicketReply }>({
      url: `/v2/admin/tickets/${id}/replies`,
      method: "post",
      data,
    }),

  recall: (id: number | string, replyId: number | string) =>
    request<unknown>({
      url: `/v2/admin/tickets/${id}/replies/${replyId}/recalls`,
      method: "post",
    }),

  /**
   * 图片上传走 multipart：此处必须显式声明，否则 axios 按 JSON 序列化 FormData。
   * 缺 attachment 时必须报错——静默降级成空对象会让"缩略图已显示、提交后图片丢失"。
   */
  uploadImage: (data: FormData, onProgress?: (percent: number) => void) =>
    request<{ attachment?: TicketAttachment }>({
      url: "/v2/admin/tickets/upload-images",
      method: "post",
      data,
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
      onUploadProgress: (event) => {
        if (!onProgress || !event.total) return;
        onProgress(Math.round((event.loaded / event.total) * 100));
      },
    }).then((response) => {
      const attachment = response?.attachment;
      if (!attachment?.path) {
        const error = new Error("上传接口未返回附件信息") as Error & { handled?: boolean };
        error.handled = false;
        throw error;
      }
      return attachment;
    }),

  upstreamDeliveryLogs: (id: number | string, params: PageParams) =>
    request<PageResult<TicketUpstreamDeliveryLog>>({
      url: `/v2/admin/tickets/${id}/upstream-delivery/logs`,
      params,
    }),

  registerUpstreamCallback: (id: number | string) =>
    request<unknown>({
      url: `/v2/admin/tickets/${id}/upstream-delivery/callback-registration`,
      method: "post",
    }),

  deliveryDepartments: (supplierId: number | string) =>
    request<{ list?: TicketDeliveryDepartment[] }>({
      url: "/v2/admin/ticket-delivery-departments",
      params: { supplier_id: supplierId },
    }),

  deliveryRules: {
    list: () =>
      request<{ list?: TicketDeliveryRuleRecord[] }>({ url: "/v2/admin/ticket-delivery-rules" }),
    create: (data: TicketDeliveryRulePayload) =>
      request<TicketDeliveryRuleRecord>({
        url: "/v2/admin/ticket-delivery-rules",
        method: "post",
        data,
      }),
    update: (id: number | string, data: TicketDeliveryRulePayload) =>
      request<TicketDeliveryRuleRecord>({
        url: `/v2/admin/ticket-delivery-rules/${id}`,
        method: "put",
        data,
      }),
    remove: (id: number | string) =>
      request<unknown>({ url: `/v2/admin/ticket-delivery-rules/${id}`, method: "delete" }),
  },

  uploadGuard: {
    config: () =>
      request<TicketUploadGuardConfig>({ url: "/v2/admin/ticket-delivery-upload-guard" }),
    save: (data: TicketUploadGuardPayload) =>
      request<TicketUploadGuardPayload>({
        url: "/v2/admin/ticket-delivery-upload-guard",
        method: "post",
        data,
      }),
  },

  preReply: {
    config: () =>
      request<TicketPreReplySettingsResponse>({ url: "/v2/admin/ticket-pre-reply-settings" }),
    save: (data: TicketPreReplySettingsPayload) =>
      request<TicketPreReplySettingsPayload>({
        url: "/v2/admin/ticket-pre-reply-settings",
        method: "post",
        data,
      }),
  },

  /**
   * 传递规则的下拉数据
   *
   * v4 还没有 supplier / product 接口模块，而这两组数据只服务于本模块的
   * 供应商与商品范围选择，就近收纳在这里，避免为两行请求新建一个模块。
   */
  deliveryOptions: {
    suppliers: () =>
      request<{ list?: TicketDeliverySupplier[] }>({
        url: "/v2/admin/suppliers",
        params: { page: 1, page_size: 100, status: 1 },
      }),
    products: (params: PageParams & { supplier_id?: number | string; provider_key?: string }) =>
      request<{ list?: TicketDeliveryProduct[]; total?: number }>({
        url: "/v2/admin/products",
        params: { lifecycle_status: "active", ...params },
      }),
  },
};

export default ticketApi;
