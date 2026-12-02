import request from "@/utils/request";
import type { PageParams, PageResult } from "./common";

// ─── 会员等级 ─────────────────────────────────────────────────

export interface MemberLevelRecord {
  id: number | string;
  name?: string;
  code?: string | null;
  sales_amount_min?: number | string;
  sales_amount_max?: number | string | null;
  reward_rate?: number | string;
  status?: number | string;
  sort_order?: number | string;
  remark?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

/** 与后端 StoreMemberLevelRequest 对齐：上限为空表示不封顶，编码/备注为空串时后端存 null */
export interface MemberLevelPayload {
  name: string;
  code: string | null;
  sales_amount_min: number;
  sales_amount_max: number | null;
  reward_rate: number;
  status: number;
  sort_order: number;
  remark: string | null;
}

// ─── 代理组 / 商品折扣组 ──────────────────────────────────────

export interface AgentGroupRecord {
  id: number | string;
  name?: string;
  code?: string;
  status?: number | string;
  default_discount_rate?: number | string | null;
  sort_order?: number | string;
  remark?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface AgentGroupPayload {
  name: string;
  code: string;
  status?: number;
  default_discount_rate?: number | null;
  sort_order?: number;
  remark?: string | null;
}

export interface ProductDiscountGroupRecord {
  id: number | string;
  name?: string;
  code?: string;
  min_discount_rate?: number | string;
  cost_rate?: number | string;
  status?: number | string;
  sort_order?: number | string;
  remark?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface ProductDiscountGroupPayload {
  name: string;
  code: string;
  min_discount_rate: number;
  cost_rate: number;
  status?: number;
  sort_order?: number;
  remark?: string | null;
}

/** 矩阵一行 = 一个商品折扣组，`discounts` 按代理组给出折扣率 */
export interface AgentGroupDiscountMatrixRow {
  id: number | string;
  name?: string;
  code?: string;
  min_discount_rate?: number | string;
  discounts?: Array<{
    agent_group_id: number | string;
    discount_rate: number | string | null;
  }>;
  [key: string]: unknown;
}

export interface AgentGroupDiscountMatrixSavePayload {
  items: Array<{
    agent_group_id: number | string;
    product_discount_group_id: number | string;
    discount_rate: number | null;
  }>;
}

// ─── 推广 ─────────────────────────────────────────────────────

export interface ReferralListParams extends PageParams {
  keyword?: string;
  status?: string | number;
}

export interface ReferralOverview {
  summary?: Record<string, unknown>;
  top_referrers?: Array<Record<string, unknown>>;
}

export interface ReferralRewardRecord {
  id: number | string;
  referrer?: Record<string, unknown> | null;
  referred_user?: Record<string, unknown> | null;
  order?: Record<string, unknown> | null;
  product?: Record<string, unknown> | null;
  order_amount?: number | string;
  reward_rate?: number | string;
  reward_amount?: number | string;
  status?: number | string;
  rewarded_at?: string | null;
  available_at?: string | null;
  released_at?: string | null;
  remark?: string | null;
  [key: string]: unknown;
}

export interface ReferralWithdrawalRecord {
  id: number | string;
  user?: Record<string, unknown> | null;
  amount?: number | string;
  method?: string;
  account_name?: string | null;
  account_no?: string | null;
  status?: number | string;
  operator?: string | null;
  remark?: string | null;
  created_at?: string | null;
  processed_at?: string | null;
  [key: string]: unknown;
}

/** 驳回必须带原因，通过的原因可留空 */
export interface ReferralWithdrawalPayload {
  remark?: string;
}

interface ListEnvelope<T> {
  list?: T[];
}

interface MatrixEnvelope {
  rows?: AgentGroupDiscountMatrixRow[];
}

export const memberLevelApi = {
  // 等级是固定档位表，后端一次性下发，不分页
  list: async () => {
    const response = await request<ListEnvelope<MemberLevelRecord>>({
      url: "/v2/admin/member-levels",
    });
    return response?.list || [];
  },
  create: (data: MemberLevelPayload) =>
    request<MemberLevelRecord>({ url: "/v2/admin/member-levels", method: "post", data }),
  update: (id: number | string, data: MemberLevelPayload) =>
    request<MemberLevelRecord>({ url: `/v2/admin/member-levels/${id}`, method: "put", data }),
  remove: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/member-levels/${id}`, method: "delete" }),
};

export const agentGroupApi = {
  list: async () => {
    const response = await request<ListEnvelope<AgentGroupRecord>>({
      url: "/v2/admin/agent-groups",
    });
    return response?.list || [];
  },
  create: (data: AgentGroupPayload) =>
    request<AgentGroupRecord>({ url: "/v2/admin/agent-groups", method: "post", data }),
  update: (id: number | string, data: AgentGroupPayload) =>
    request<AgentGroupRecord>({ url: `/v2/admin/agent-groups/${id}`, method: "put", data }),
  remove: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/agent-groups/${id}`, method: "delete" }),
};

export const productDiscountGroupApi = {
  list: async () => {
    const response = await request<ListEnvelope<ProductDiscountGroupRecord>>({
      url: "/v2/admin/product-discount-groups",
    });
    return response?.list || [];
  },
  create: (data: ProductDiscountGroupPayload) =>
    request<ProductDiscountGroupRecord>({
      url: "/v2/admin/product-discount-groups",
      method: "post",
      data,
    }),
  update: (id: number | string, data: ProductDiscountGroupPayload) =>
    request<ProductDiscountGroupRecord>({
      url: `/v2/admin/product-discount-groups/${id}`,
      method: "put",
      data,
    }),
  remove: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/product-discount-groups/${id}`, method: "delete" }),
};

export const agentDiscountMatrixApi = {
  get: async () => {
    const response = await request<MatrixEnvelope>({ url: "/v2/admin/agent-group-discounts" });
    return response?.rows || [];
  },
  /** 后端 items.*.discount_rate 为 required|numeric：空格子不能提交，否则整批 422 */
  save: (items: AgentGroupDiscountMatrixSavePayload["items"]) =>
    request<unknown>({
      url: "/v2/admin/agent-group-discounts",
      method: "put",
      data: { items } satisfies AgentGroupDiscountMatrixSavePayload,
    }),
};

export const referralApi = {
  overview: () => request<ReferralOverview>({ url: "/v2/admin/referral/overview" }),
  rewards: (params: ReferralListParams) =>
    request<PageResult<ReferralRewardRecord>>({ url: "/v2/admin/referral/rewards", params }),
  withdrawals: (params: ReferralListParams) =>
    request<PageResult<ReferralWithdrawalRecord>>({
      url: "/v2/admin/referral-withdrawals",
      params,
    }),
  approveWithdrawal: (id: number | string, data: ReferralWithdrawalPayload) =>
    request<unknown>({ url: `/v2/admin/referral-withdrawals/${id}/approvals`, method: "post", data }),
  rejectWithdrawal: (id: number | string, data: ReferralWithdrawalPayload) =>
    request<unknown>({ url: `/v2/admin/referral-withdrawals/${id}/rejections`, method: "post", data }),
};

export default {
  memberLevel: memberLevelApi,
  agentGroup: agentGroupApi,
  productDiscountGroup: productDiscountGroupApi,
  matrix: agentDiscountMatrixApi,
  referral: referralApi,
};
