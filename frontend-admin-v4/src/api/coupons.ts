import request from "@/utils/request";

import type { PageParams } from "./common";
import type { ProductBindingRecord } from "./products";

/**
 * 计费周期与后端 BillingCycle.php 一一对应。
 * 优惠券/活动券的可选周期只取「可续费」四档，与 CouponService 白名单同源。
 */
export const BILLING_CYCLE_OPTIONS = [
  { value: "monthly", label: "月付" },
  { value: "quarterly", label: "季付" },
  { value: "semiannually", label: "半年付" },
  { value: "annually", label: "年付" },
];

export const BILLING_CYCLE_MONTHS: Record<string, number> = {
  monthly: 1,
  quarterly: 3,
  semiannually: 6,
  annually: 12,
  biennially: 24,
  triennially: 36,
};

export const WEEKDAY_OPTIONS = [
  { value: 1, label: "周一" },
  { value: 2, label: "周二" },
  { value: 3, label: "周三" },
  { value: 4, label: "周四" },
  { value: 5, label: "周五" },
  { value: 6, label: "周六" },
  { value: 0, label: "周日" },
];

export interface CouponRecord {
  id: number | string;
  name?: string;
  description?: string | null;
  remark?: string | null;
  distribution_type?: string;
  distribution_type_label?: string;
  discount_type?: string;
  discount_type_label?: string;
  discount_scope?: string;
  discount_scope_label?: string;
  discount_value?: number | string;
  discount_value_raw?: number | string | null;
  discount_label?: string;
  min_amount?: number | string;
  min_amount_raw?: number | string | null;
  max_discount_amount?: number | string | null;
  max_discount_amount_raw?: number | string | null;
  billing_cycles?: string[];
  product_ids?: Array<number | string>;
  first_order_only?: boolean | number;
  allow_agent?: boolean | number;
  user_ids?: Array<number | string>;
  total_usage_limit?: number | string | null;
  per_user_limit?: number | string | null;
  remaining_stock?: number | string | null;
  used_count?: number | string;
  status?: number | string;
  sort_order?: number | string;
  starts_at?: string | null;
  expires_at?: string | null;
  validity_text?: string;
  display_status?: string;
  display_status_label?: string;
  display_status_reason?: string;
  locked_fields?: string[];
  lock_reason?: string;
  can_update?: boolean;
  can_delete?: boolean;
  delete_reason?: string;
  coupon_campaign_name?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface CouponPayload {
  name: string;
  description: string | null;
  distribution_type: string;
  discount_scope: string;
  discount_type: string;
  discount_value: number;
  min_amount: number;
  max_discount_amount: number | null;
  billing_cycles: string[];
  product_ids: number[];
  first_order_only: boolean;
  allow_agent: boolean;
  user_ids: number[];
  total_usage_limit: number | null;
  per_user_limit: number | null;
  status: number;
  sort_order: number;
  starts_at: string | null;
  expires_at: string | null;
  remark: string | null;
}

export interface CouponCampaignRecord {
  id: number | string;
  name?: string;
  description?: string | null;
  remark?: string | null;
  weekdays?: number[];
  trigger_time?: string | null;
  issue_quantity?: number | string;
  valid_duration_hours?: number | string | null;
  discount_type?: string;
  discount_type_label?: string;
  discount_scope?: string;
  discount_scope_label?: string;
  discount_value?: number | string;
  discount_value_raw?: number | string | null;
  discount_label?: string;
  min_amount?: number | string;
  min_amount_raw?: number | string | null;
  max_discount_amount?: number | string | null;
  max_discount_amount_raw?: number | string | null;
  per_user_limit?: number | string | null;
  billing_cycles?: string[];
  product_ids?: Array<number | string>;
  first_order_only?: boolean | number;
  status?: number | string;
  display_status?: string;
  display_status_label?: string;
  schedule_text?: string;
  next_run_at?: string | null;
  last_dispatched_at?: string | null;
  last_coupon_name?: string | null;
  last_coupon_code?: string | null;
  generated_coupon_count?: number | string;
  sort_order?: number | string;
  can_update?: boolean;
  can_delete?: boolean;
  lock_reason?: string;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface CouponCampaignPayload {
  name: string;
  description: string | null;
  weekdays: number[];
  trigger_time: string | null;
  issue_quantity: number;
  valid_duration_hours: number | null;
  discount_type: string;
  discount_scope: string;
  discount_value: number;
  min_amount: number;
  max_discount_amount: number | null;
  billing_cycles: string[];
  product_ids: number[];
  first_order_only: boolean;
  per_user_limit: number | null;
  status: number;
  sort_order: number;
  remark: string | null;
}

export interface CouponListParams extends PageParams {
  keyword?: string;
  status?: number | string;
  discount_type?: string;
  discount_scope?: string;
  distribution_type?: string;
}

export interface CouponCampaignListParams extends PageParams {
  keyword?: string;
  status?: number | string;
}

export const couponsApi = {
  summary: () => request<{ enabled?: boolean; [key: string]: unknown }>({ url: "/v2/admin/coupons/summary" }),
  list: (params: CouponListParams) =>
    request<{ list?: CouponRecord[]; total?: number; page?: number; page_size?: number }>({
      url: "/v2/admin/coupons",
      params,
    }),
  create: (data: CouponPayload) => request<CouponRecord>({ url: "/v2/admin/coupons", method: "post", data }),
  update: (id: number | string, data: CouponPayload) =>
    request<CouponRecord>({ url: `/v2/admin/coupons/${id}`, method: "put", data }),
  toggleStatus: (id: number | string, enabled: boolean) =>
    request<unknown>({ url: `/v2/admin/coupons/${id}/status`, method: "patch", data: { enabled } }),
  delete: (id: number | string) => request<unknown>({ url: `/v2/admin/coupons/${id}`, method: "delete" }),
};

export const couponCampaignsApi = {
  summary: () => request<Record<string, unknown>>({ url: "/v2/admin/coupon-campaigns/summary" }),
  list: (params: CouponCampaignListParams) =>
    request<{ list?: CouponCampaignRecord[]; total?: number; page?: number; page_size?: number }>({
      url: "/v2/admin/coupon-campaigns",
      params,
    }),
  create: (data: CouponCampaignPayload) =>
    request<CouponCampaignRecord>({ url: "/v2/admin/coupon-campaigns", method: "post", data }),
  update: (id: number | string, data: CouponCampaignPayload) =>
    request<CouponCampaignRecord>({ url: `/v2/admin/coupon-campaigns/${id}`, method: "put", data }),
  toggleStatus: (id: number | string, enabled: boolean) =>
    request<unknown>({ url: `/v2/admin/coupon-campaigns/${id}/status`, method: "patch", data: { enabled } }),
  /** 手动发一批：与定时任务走同一个队列动作 */
  trigger: (id: number | string) =>
    request<unknown>({
      url: `/v2/admin/coupon-campaigns/${id}/tasks`,
      method: "post",
      data: { type: "trigger", payload: {} },
    }),
  delete: (id: number | string) => request<unknown>({ url: `/v2/admin/coupon-campaigns/${id}`, method: "delete" }),
};

/** 使用范围树节点：分组节点与商品叶子共用一套结构，el-tree-select 直接吃 */
export interface CouponTreeNode {
  value: string;
  label: string;
  node_type: "first_product_group" | "second_product_group" | "third_product_group" | "product";
  groupId?: number;
  level?: number;
  product_id?: number;
  bindings?: ProductBindingRecord;
  children?: CouponTreeNode[];
  disabled?: boolean;
}

interface FlatGroup {
  id: number;
  name: string;
  level: number;
  parent_id: number | null;
  sort_order: number;
  [key: string]: unknown;
}

interface FlatProduct {
  id?: number | string;
  product_id?: number | string;
  name?: string;
  display_name?: string;
  product_display_name?: string;
  custom_display_name?: string;
  product_spec_display?: string;
  group_path?: string;
  category_full_name?: string;
  [key: string]: unknown;
}

/**
 * 使用范围（商品组）树。
 *
 * 后端整树接口一次给全部分组与「层级:分组 ID → 商品列表」；分组三张表各自自增，
 * 裸 ID 会跨级重号，所以节点 value 一律用 `层级:ID`，商品叶子用 `product:ID`。
 */
export async function fetchCouponProductTree(): Promise<CouponTreeNode[]> {
  const response = await request<{ groups?: FlatGroup[]; products?: Record<string, FlatProduct[]> }>({
    url: "/v2/admin/coupon-product-groups/tree",
  });

  const groups = Array.isArray(response?.groups) ? response.groups : [];
  const productMap = (response?.products || {}) as Record<string, FlatProduct[]>;
  const childrenByParent = new Map<string, FlatGroup[]>();

  groups.forEach((group) => {
    if (group.parent_id === null || group.parent_id === undefined) return;
    const key = `${Number(group.level) - 1}:${group.parent_id}`;
    const list = childrenByParent.get(key) || [];
    list.push(group);
    childrenByParent.set(key, list);
  });

  function productBinding(product: FlatProduct): ProductBindingRecord {
    const productId = Number(product.product_id || product.id || 0);
    const label = String(
      product.custom_display_name ||
        product.product_spec_display ||
        product.product_display_name ||
        product.display_name ||
        product.name ||
        `商品 #${productId}`,
    ).trim();
    return {
      product_id: productId,
      value: String(productId),
      label,
      display_name: label,
      category_full_name: String(product.group_path || product.category_full_name || ""),
      effective_product_group_id: 0,
    };
  }

  function buildGroupNodes(parentKey: string | null, level: number): CouponTreeNode[] {
    const key = parentKey === null ? null : parentKey;
    const source = key === null ? groups.filter((group) => Number(group.level) === 1) : childrenByParent.get(key) || [];

    return source
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || a.id - b.id)
      .map((group) => {
        const groupKey = `${level}:${group.id}`;
        const childGroups = buildGroupNodes(groupKey, level + 1);
        const products = (productMap[groupKey] || []).map<CouponTreeNode>((product) => {
          const binding = productBinding(product);
          return {
            value: `product:${binding.product_id}`,
            label: binding.label || `商品 #${binding.product_id}`,
            node_type: "product",
            product_id: Number(binding.product_id),
            bindings: binding,
          };
        });

        return {
          value: groupKey,
          label: String(group.name || `分组 #${group.id}`),
          node_type:
            level === 1 ? "first_product_group" : level === 2 ? "second_product_group" : "third_product_group",
          groupId: group.id,
          level,
          children: [...childGroups, ...products],
        };
      });
  }

  return buildGroupNodes(null, 1);
}

export default couponsApi;
