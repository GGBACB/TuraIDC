import request from "@/utils/request";
import type { PageParams, PageResult } from "./common";

export interface UserListParams extends PageParams {
  keyword?: string;
  status?: string | number;
  start_date?: string;
  end_date?: string;
}

export interface AdminUser {
  id: number | string;
  email?: string;
  phone?: string;
  nickname?: string;
  display_name?: string;
  company?: string;
  qq?: string;
  real_name?: string;
  id_card_masked?: string;
  status?: number | string;
  verification_status?: number | string;
  is_verified?: number | boolean;
  cash_balance?: number | string;
  credit_limit?: number | string;
  referral_withdrawn_balance?: number | string;
  opened_product_count?: number | string;
  last_login_at?: string;
  last_login_ip?: string;
  created_at?: string;
  admin_note?: string;
  referrer_user_id?: number | string;
  member_level?: Record<string, unknown> | null;
  agent_group?: { id?: number | string; name?: string } | null;
  [key: string]: unknown;
}

export interface UserDetailResponse {
  user?: AdminUser;
  stats?: Record<string, number | string>;
  referral?: Record<string, unknown> | null;
}

/** 与后端 StoreUserRequest 对齐：手机号、邮箱、密码必填 */
export interface UserCreatePayload {
  phone: string;
  email: string;
  password: string;
  nickname?: string;
}

export interface UserRechargePayload {
  /** 正数加余额，负数扣余额，不能为 0 */
  amount: number;
  remark: string;
  /** 幂等标识，同一次调账重复提交只执行一次 */
  idempotency_key: string;
}

export interface UserUpdatePayload {
  admin_note?: string;
  nickname?: string;
  phone?: string;
  /** 重置登录密码；留空表示不改 */
  password?: string;
  status?: number | string;
  /** 代理分组；null 表示移出分组（与 v3 的 0 → null 同口径） */
  agent_group_id?: number | string | null;
}

export interface UserServiceListParams extends PageParams {
  keyword?: string;
  status?: string | number | Array<string | number>;
}

export interface UserInvoiceListParams extends PageParams {
  status?: string | number;
  type?: string;
}

export interface UserBalanceLogParams extends PageParams {
  event_type?: string;
}

export interface UserOperationLogParams extends PageParams {
  keyword?: string;
  start_date?: string;
  end_date?: string;
  ip_address?: string;
  source?: string;
}

export interface UserLoginAsResult {
  login_code?: string;
  target_url?: string;
}

export interface RefundInvoicePayload {
  refund_method: "balance" | "original";
  amount?: number | string;
  remark: string;
}

export interface UserToggleStatusPayload {
  enabled: boolean;
}

export interface UserServicePayload {
  product_id: number;
  billing_cycle: string;
  status?: number;
  name?: string;
  amount?: number;
  auto_renew?: number;
  create_order?: number;
  create_invoice?: number;
  deduct_balance?: number;
  os?: string;
  remark?: string;
}
export const userApi = {
  list: (params: UserListParams) =>
    request<PageResult<AdminUser>>({ url: "/v2/admin/users", params }),
  detail: (id: number | string) =>
    request<UserDetailResponse>({ url: `/v2/admin/users/${id}` }),
  create: (data: UserCreatePayload) =>
    request<{ user?: AdminUser }>({ url: "/v2/admin/users", method: "post", data }),
  update: (id: number | string, data: UserUpdatePayload) =>
    request<{ user?: AdminUser }>({ url: `/v2/admin/users/${id}`, method: "put", data }),
  /** 余额调账（正数加、负数扣） */
  recharge: (id: number | string, data: UserRechargePayload) =>
    request<{ user?: AdminUser }>({
      url: `/v2/admin/users/${id}/recharges`,
      method: "post",
      data,
    }),
  /** 启用/停用账号，body 为 { enabled } */
  toggleStatus: (id: number | string, enabled: boolean) =>
    request<unknown>({
      url: `/v2/admin/users/${id}/status`,
      method: "patch",
      data: { enabled } satisfies UserToggleStatusPayload,
    }),
  /** 代登录：换一次性 code，配合客户端 /client/login-as 页 postMessage 换票据 */
  loginAs: (id: number | string) =>
    request<UserLoginAsResult>({ url: `/v2/admin/users/${id}/login-as`, method: "post" }),
  /** 账单退款：退款方式与原因必填，金额默认已付金额 */
  refundInvoice: (id: number | string, invoiceId: number | string, data: RefundInvoicePayload) =>
    request<unknown>({
      url: `/v2/admin/users/${id}/invoices/${invoiceId}/refunds`,
      method: "post",
      data,
    }),
  /** 在用户上下文手工开实例（v3 的「添加实例」，后端固定 source_type=manual） */
  storeService: (id: number | string, data: UserServicePayload) =>
    request<Record<string, unknown>>({
      url: `/v2/admin/users/${id}/services`,
      method: "post",
      data: { source_type: "manual", ...data },
    }),
  /** 重装 / 开实例用的系统镜像下拉 */
  osOptions: () => request<{ list?: Array<Record<string, unknown>> }>({ url: "/v2/admin/os-options" }),
  services: (id: number | string, params: UserServiceListParams) =>
    request<PageResult<Record<string, unknown>>>({
      url: `/v2/admin/users/${id}/services`,
      params,
    }),
  invoices: (id: number | string, params: UserInvoiceListParams) =>
    request<PageResult<Record<string, unknown>>>({
      url: `/v2/admin/users/${id}/invoices`,
      params,
    }),
  /** 单个账单详情：带 payment_summary / refund_actions / payments，退款判据要用 */
  invoiceDetail: (id: number | string, invoiceId: number | string) =>
    request<Record<string, unknown>>({
      url: `/v2/admin/users/${id}/invoices/${invoiceId}`,
    }),
  balanceLogs: (id: number | string, params: UserBalanceLogParams) =>
    request<PageResult<Record<string, unknown>>>({
      url: `/v2/admin/users/${id}/balance-logs`,
      params,
    }),
  tickets: (id: number | string, params: PageParams) =>
    request<PageResult<Record<string, unknown>>>({
      url: `/v2/admin/users/${id}/tickets`,
      params,
    }),
  emailLogs: (id: number | string, params: PageParams) =>
    request<PageResult<Record<string, unknown>>>({
      url: `/v2/admin/users/${id}/email-logs`,
      params,
    }),
  smsLogs: (id: number | string, params: PageParams) =>
    request<PageResult<Record<string, unknown>>>({
      url: `/v2/admin/users/${id}/sms-logs`,
      params,
    }),
  operationLogs: (id: number | string, params: UserOperationLogParams) =>
    request<PageResult<Record<string, unknown>>>({
      url: `/v2/admin/users/${id}/operation-logs`,
      params,
    }),
  /** 单个实例远程状态刷新（只读，回写状态字段） */
  serviceRemoteStatus: (id: number | string, serviceId: number | string) =>
    request<Record<string, unknown>>({
      url: `/v2/admin/users/${id}/services/${serviceId}/remote-status`,
    }),
  /** 批量刷新该用户下全部实例状态 */
  refreshServiceStatuses: (id: number | string, serviceIds: Array<number | string>) =>
    request<unknown>({
      url: `/v2/admin/users/${id}/services/refresh-statuses`,
      method: "post",
      data: { service_ids: serviceIds },
    }),
};

export default userApi;