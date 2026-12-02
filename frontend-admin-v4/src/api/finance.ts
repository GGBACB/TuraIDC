import request from "@/utils/request";
import type { PageParams, PageResult } from "./common";
export interface OrderListParams extends PageParams {
  keyword?: string;
  type?: string;
  /** 附加配置订单的配置类型：all / traffic_package */
  upgrade_kind?: string;
  status?: string | number;
  start_date?: string;
  end_date?: string;
}

export interface OrderRecord {
  id: number | string;
  order_no?: string;
  user_id?: number | string;
  user?: Record<string, unknown>;
  product_id?: number | string;
  product_name?: string;
  product_full_path?: string;
  service?: Record<string, unknown> | null;
  invoice?: Record<string, unknown> | null;
  type?: string;
  type_label?: string;
  amount?: number | string;
  quantity?: number | string;
  status?: number | string;
  status_label?: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export const orderApi = {
  list: (params: OrderListParams) =>
    request<PageResult<OrderRecord>>({ url: "/v2/admin/orders", params }),
  detail: (id: number | string) =>
    request<{ order?: Record<string, unknown> | null }>({ url: `/v2/admin/orders/${id}` }),
};

export interface InvoiceListParams extends PageParams {
  keyword?: string;
  type?: string;
  status?: string | number;
  start_date?: string;
  end_date?: string;
}

export interface InvoiceRecord {
  id: number | string;
  invoice_no?: string;
  user_id?: number | string;
  user?: Record<string, unknown>;
  order_id?: number | string;
  order?: Record<string, unknown> | null;
  order_no?: string;
  product_id?: number | string;
  product?: Record<string, unknown> | null;
  service?: Record<string, unknown> | null;
  type?: string;
  type_label?: string;
  amount?: number | string;
  paid_amount?: number | string;
  status?: number | string;
  status_label?: string;
  due_date?: string;
  paid_at?: string;
  created_at?: string;
  updated_at?: string;
  trace_id?: string;
  refund_trace_id?: string;
  product_full_path?: string;
  product_display_name?: string;
  combined_display_name?: string;
  product_spec_display?: string;
  can_cancel?: boolean;
  [key: string]: unknown;
}

/** 详情接口按 basic / financial / display / configuration / payment_chain 分组下发，这里保留原始结构 */
export interface InvoiceDetailPayload {
  invoice?: Record<string, unknown> & {
    payments?: Record<string, unknown>[];
    items?: Record<string, unknown>[];
    logs?: Record<string, unknown>[];
  };
}

export const invoiceApi = {
  list: (params: InvoiceListParams) =>
    request<PageResult<InvoiceRecord>>({ url: "/v2/admin/invoices", params }),
  detail: (id: number | string) =>
    request<InvoiceDetailPayload>({ url: `/v2/admin/invoices/${id}` }),
  cancel: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/invoices/${id}/cancellations`, method: "post" }),
};

// ── 财务：充值记录 / 新客户日报 / 续费与附加配置订单 ──
// 与 v3 的 `adminApi.financeMenu` 一一对应，路径前缀都在 /v2/admin/finance 下
export interface RechargeListParams extends PageParams {
  keyword?: string;
  status?: string | number;
  start_date?: string;
  end_date?: string;
}

export interface RechargeRecord {
  id: number | string;
  payment_no?: string;
  invoice_no?: string;
  invoice_id?: number | string | null;
  gateway?: string;
  trade_no?: string;
  user_id?: number | string;
  user?: Record<string, unknown>;
  payment?: Record<string, unknown> | null;
  invoice?: Record<string, unknown> | null;
  order?: Record<string, unknown> | null;
  amount?: number | string;
  paid_amount?: number | string;
  status?: number | string;
  status_label?: string;
  created_at?: string;
  paid_at?: string | null;
  [key: string]: unknown;
}

export interface NewCustomerSummaryParams {
  start_date: string;
  end_date: string;
}

export interface NewCustomerDailyRecord {
  date: string;
  new_customers?: number | string;
  new_orders?: number | string;
  completed_orders?: number | string;
  new_tickets?: number | string;
  ticket_replies?: number | string;
  cancel_requests?: number | string;
  [key: string]: unknown;
}

/** 日报接口只回一行一条日期，不分页 */
export interface NewCustomerDailySummary {
  list?: NewCustomerDailyRecord[];
  total?: number;
}

export const financeApi = {
  recharges: (params: RechargeListParams) =>
    request<PageResult<RechargeRecord>>({ url: "/v2/admin/finance/recharges", params }),
  newCustomerDailySummary: (params: NewCustomerSummaryParams) =>
    request<NewCustomerDailySummary>({
      url: "/v2/admin/finance/new-customer-daily-summary",
      params,
    }),
  renewalOrders: (params: OrderListParams) =>
    request<PageResult<OrderRecord>>({ url: "/v2/admin/finance/renewal-orders", params }),
  upgradeOrders: (params: OrderListParams) =>
    request<PageResult<OrderRecord>>({ url: "/v2/admin/finance/upgrade-orders", params }),
};

// ── 看板统计（与订单/账单同属图拉管理端聚合接口）
export interface DashboardStats {
  today?: {
    income?: number | string;
    new_invoices?: number | string;
    new_users?: number | string;
  };
  month?: {
    income?: number | string;
    new_invoices?: number | string;
    new_users?: number | string;
  };
  counts?: {
    active_services?: number | string;
    total_invoices?: number | string;
    open_tickets?: number | string;
    total_users?: number | string;
  };
}

export interface RecentInvoice {
  id: number | string;
  invoice_no?: string;
  amount?: number | string;
  status?: number | string;
  status_label?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface MonthlyRevenueItem {
  label?: string;
  product_name?: string;
  name?: string;
  income?: number | string;
  amount?: number | string;
  value?: number | string;
  date?: string;
  day?: string;
  [key: string]: unknown;
}

export interface MonthlyRevenue {
  month_label?: string;
  revenue_by_product?: MonthlyRevenueItem[];
  daily_revenue?: MonthlyRevenueItem[];
}

export const dashboardApi = {
  stats: () => request<DashboardStats>({ url: "/v2/admin/dashboard/stats" }),
  recentInvoices: () =>
    request<{ recent_invoices?: RecentInvoice[] }>({
      url: "/v2/admin/dashboard/recent-invoices",
    }),
  monthlyRevenue: () =>
    request<MonthlyRevenue>({ url: "/v2/admin/dashboard/monthly-revenue" }),
};

export default dashboardApi;
