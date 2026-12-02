import request from "@/utils/request";

import type { PageParams } from "./common";

/**
 * 商品模块权限码（对齐后端 AdminPermissions）
 *
 * 放在本模块而不是 auth.ts：products 是全量迁移过来的模块，权限码较多，
 * 散落到通用文件里会让其他模块的主人也要改同一份文件。
 */
export const ProductPermissions = {
  PRODUCT_LIST: "product.list",
  PRODUCT_MANAGE: "product.manage",
  PRODUCT_SYNC: "product.sync",
  SUPPLIER_LIST: "supplier.list",
  SUPPLIER_MANAGE: "supplier.manage",
  SUPPLIER_SYNC: "supplier.sync",
  SUPPLIER_SECRET_REVEAL: "supplier.secret_reveal",
  COUPON_LIST: "coupon.list",
  COUPON_MANAGE: "coupon.manage",
} as const;

export type ProductLifecycleStatus = "active" | "deleted" | "all";

export interface ProductTypeIconResolved {
  mode: "image" | "text" | "icon" | "abbr" | string;
  image?: string | null;
  text?: string | null;
  icon_name?: string | null;
  abbr?: string | null;
}

export interface ProductTypeRecord {
  value: string;
  label: string;
  slug?: string;
  product_type?: string;
  product_type_label?: string;
  icon?: string | null;
  icon_text?: string | null;
  icon_image?: string | null;
  icon_resolved?: ProductTypeIconResolved | null;
  usage_count?: number;
  group_count?: number;
  first_product_group_id?: number | string | null;
  first_product_group_code?: string;
  first_product_group_name?: string;
  is_hidden?: boolean;
  sort_order?: number;
  [key: string]: unknown;
}

export interface ProductCategoryRecord {
  id: number | string;
  name?: string;
  label?: string;
  product_type?: string;
  product_type_label?: string;
  first_product_group_id?: number | string | null;
  first_product_group_code?: string;
  first_product_group_name?: string;
  second_product_group_id?: number | string | null;
  second_product_group_name?: string;
  third_product_group_id?: number | string | null;
  third_product_group_name?: string | null;
  effective_product_group_id?: number | string | null;
  effective_product_group_level?: number | string | null;
  parent_id?: number | string | null;
  slogan?: string;
  is_visible?: number | string | boolean;
  status?: number | string;
  children?: ProductCategoryRecord[];
  children_count?: number | string;
  sort_order?: number | string;
  product_count?: number | string;
  products_count?: number | string;
  products_with_trashed_count?: number | string;
  [key: string]: unknown;
}

export interface ProductUpstreamBinding {
  provider_key?: string;
  provider_label?: string;
  supplier_id?: number | string | null;
  supplier_name?: string | null;
  upstream_product_id?: number | string | null;
  [key: string]: unknown;
}

export interface ProductRecord {
  id: number | string;
  name?: string;
  display_name?: string;
  product_display_name?: string;
  custom_display_name?: string;
  product_spec_display?: string;
  cpu_memory_display?: string;
  combined_display_name?: string;
  description?: string;
  first_product_group_id?: number | string | null;
  first_product_group_code?: string;
  first_product_group_name?: string;
  second_product_group_id?: number | string | null;
  second_product_group_name?: string;
  third_product_group_id?: number | string | null;
  third_product_group_name?: string;
  effective_product_group_id?: number | string | null;
  effective_product_group_level?: number | string | null;
  effective_product_group_full_name?: string;
  category_full_name?: string;
  product_type?: string;
  product_type_label?: string;
  console_template?: string;
  status?: number | string;
  is_deleted?: boolean;
  lifecycle_status?: string;
  deleted_at?: string | null;
  auto_setup?: number | string | boolean;
  monthly_price?: number | string;
  primary_price?: { cycle?: string; amount?: number | string };
  stock?: number | string;
  services_count?: number | string;
  active_services_count?: number | string;
  pricing?: Record<string, number | string>;
  setup_fee?: number | string;
  upstream_binding?: ProductUpstreamBinding | null;
  sort_order?: number | string;
  cpu_model?: string | null;
  cpu_turbo?: string | null;
  product_discount_group_id?: number | string | null;
  product_discount_group_name?: string | null;
  product_discount_group_min_discount_rate?: number | string | null;
  product_discount_group?: { id?: number | string; name?: string; min_discount_rate?: number | string } | null;
  config_options?: ProductConfigOption[];
  purchase_requires?: {
    require_verification?: boolean;
    require_phone?: boolean;
    provision_hostname?: unknown;
  };
  [key: string]: unknown;
}

export interface ProductConfigSubItem {
  id?: string | number;
  value?: string;
  label?: string;
  name?: string;
  option_name?: string;
  option_name_first?: string;
  monthly?: string | number;
  monthly_price?: string | number;
  pricing?: { monthly?: string | number };
  sort_order?: number;
  hidden?: number | boolean;
  [key: string]: unknown;
}

export interface ProductConfigMarkup {
  enabled: boolean;
  mode: "inherit" | "multiplier" | "fixed" | "both";
  multiplier: number;
  unit_price: number;
  extra_amount: number;
}

export interface ProductConfigOption {
  uid?: string;
  source?: string;
  field: string;
  name?: string;
  option_name?: string;
  option_mode?: string;
  option_type?: number | string;
  parameter?: string;
  sub?: ProductConfigSubItem[];
  sub_items?: ProductConfigSubItem[];
  markup?: ProductConfigMarkup | null;
  description?: string;
  suffix_text?: string;
  qty_minimum?: number;
  qty_maximum?: number;
  qty_step?: number;
  qty_stage?: number;
  unit?: string;
  default_value?: number | string;
  submit_field?: string;
  text_content?: string;
  advanced?: boolean;
  required?: boolean;
  hidden?: boolean;
  sort_order?: number;
  [key: string]: unknown;
}

export interface ProductPricingSyncPayload {
  from_cycle: string;
  to_cycles: string[];
  overwrite: boolean;
}

export interface ProductPricingSyncRow {
  cycle: string;
  label: string;
  months?: number;
  before?: string;
  after?: string;
  reason?: string;
  current?: string;
}

export interface ProductPricingSyncResult {
  product_id: number;
  from_cycle: string;
  from_price: string;
  pricing: Record<string, string>;
  updated: ProductPricingSyncRow[];
  skipped: ProductPricingSyncRow[];
}

export interface SpecHighlightDimension {
  key: string;
  label: string;
}

export interface SpecHighlightItem {
  key: string;
  label: string;
  value: string;
}

export interface ProductSpecHighlightResponse {
  product_id: number | string;
  spec_highlights?: SpecHighlightItem[];
  spec_highlight_text?: string;
  overrides?: Record<string, string>;
  dimensions?: SpecHighlightDimension[];
}

export interface ProductDescriptionItem {
  key: string;
  label: string;
  value: string;
}

export interface ProductDescriptionResponse {
  product_id: number | string;
  description?: string | null;
  html?: string;
  source?: "manual" | "auto" | "empty" | string;
  auto_html?: string;
  auto_items?: ProductDescriptionItem[];
  description_sync_enabled?: number;
}

export interface DescriptionSyncItem {
  id?: number | string;
  status?: string;
  changed?: boolean | null;
  message?: string;
}

export interface DescriptionSyncResult {
  items?: DescriptionSyncItem[];
  summary?: { total?: number; synced?: number; changed?: number; skipped?: number; failed?: number };
  outcome?: string;
}

export interface ProductDiscountGroupRecord {
  id: number;
  name?: string;
  code?: string;
  min_discount_rate?: number | string;
  cost_rate?: number | string;
  [key: string]: unknown;
}

/** 商品列表 / 分组的公共查询：v3 用 `first_product_group_code` + 三级分组 ID 三连筛 */
export interface ProductGroupPayload {
  first_product_group_id?: number | null;
  second_product_group_id?: number | null;
  third_product_group_id?: number | null;
}

export interface ProductListParams extends PageParams {
  keyword?: string;
  product_type?: string;
  first_product_group_code?: string;
  first_product_group_id?: number | null;
  second_product_group_id?: number | null;
  third_product_group_id?: number | null;
  status?: number | string;
  lifecycle_status?: string;
  supplier_id?: number | string;
  provider_key?: string;
  [key: string]: unknown;
}

export interface ProductTypeListResponse {
  list?: ProductTypeRecord[];
}

export interface CategoryTreeResponse {
  tree?: ProductCategoryRecord[];
  list?: ProductCategoryRecord[];
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function normalizeCategory(item: ProductCategoryRecord, children: ProductCategoryRecord[] = []): ProductCategoryRecord {
  const level = Number(item.effective_product_group_level || (item as { level?: number }).level || 0);
  const name = String(item.name || item.label || "");
  return {
    ...item,
    name,
    label: name,
    product_type: String(item.product_type || ""),
    product_type_label: String(item.product_type_label || ""),
    first_product_group_id: item.first_product_group_id ?? (level === 1 ? item.id : null),
    second_product_group_id: item.second_product_group_id ?? (level === 2 ? item.id : null),
    third_product_group_id: item.third_product_group_id ?? (level === 3 ? item.id : null),
    effective_product_group_id: item.effective_product_group_id || item.id,
    effective_product_group_level: level || 2,
    is_visible: item.is_visible ?? item.status ?? 0,
    product_count: item.product_count ?? item.products_count ?? 0,
    products_count: item.products_count ?? item.product_count ?? 0,
    children_count: item.children_count ?? children.length,
    children: children.length ? children : Array.isArray(item.children) ? item.children : [],
  };
}

function normalizeCategoryTree(items?: ProductCategoryRecord[]): ProductCategoryRecord[] {
  if (!Array.isArray(items)) return [];
  return items.map((item) =>
    normalizeCategory(item, normalizeCategoryTree(item.children as ProductCategoryRecord[] | undefined)),
  );
}

export const productApi = {
  summary: () => request<Record<string, number | string>>({ url: "/v2/admin/products/summary" }),
  list: (params: ProductListParams) =>
    request<{ list?: ProductRecord[]; total?: number; page?: number; page_size?: number }>({
      url: "/v2/admin/products",
      params,
    }),
  detail: (id: number | string) =>
    request<{ product?: Record<string, unknown> }>({ url: `/v2/admin/products/${id}` }),
  create: (data: Record<string, unknown>) =>
    request<{ product?: Record<string, unknown> }>({ url: "/v2/admin/products", method: "post", data }),
  update: (id: number | string, data: Record<string, unknown>) =>
    request<{ product?: Record<string, unknown> }>({
      url: `/v2/admin/products/${id}`,
      method: "put",
      data,
    }),
  /** 按月价同步到其他周期；金额只由服务端算，返回的 pricing 直接回填表单 */
  copyPricing: (id: number | string, data: ProductPricingSyncPayload) =>
    request<ProductPricingSyncResult>({
      url: `/v2/admin/products/${id}/pricing/copy`,
      method: "put",
      data,
    }),
  delete: (id: number | string) => request<unknown>({ url: `/v2/admin/products/${id}`, method: "delete" }),
  restore: (id: number | string) =>
    request<{ product?: Record<string, unknown> }>({
      url: `/v2/admin/products/${id}/restorations`,
      method: "post",
    }),
  forceDelete: (id: number | string) =>
    request<unknown>({ url: `/v2/admin/products/${id}/force`, method: "delete" }),
  toggleStatus: (id: number | string, enabled: boolean) =>
    request<unknown>({ url: `/v2/admin/products/${id}/status`, method: "patch", data: { enabled } }),
  sortOrder: (data: Record<string, unknown>) =>
    request<unknown>({ url: "/v2/admin/products/sort-order", method: "post", data }),
  splitPreview: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({ url: "/v2/admin/products/split-previews", method: "post", data }),
  splitProducts: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({ url: "/v2/admin/products/splits", method: "post", data }),
  batchUpdateCategory: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({ url: "/v2/admin/products/category-batches", method: "post", data }),
  batchUpdateProducts: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({ url: "/v2/admin/products/batch-update", method: "post", data }),
  batchDeleteProducts: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({ url: "/v2/admin/products/batch-delete", method: "post", data }),
  batchForceDeleteProducts: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({ url: "/v2/admin/products/batch-force-delete", method: "post", data }),
  batchUpdateProvisionHostname: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({
      url: "/v2/admin/products/provision-hostname-batches",
      method: "post",
      data,
    }),
  pullTrafficPackages: (data: Record<string, unknown>) =>
    request<Record<string, unknown>>({ url: "/v2/admin/products/traffic-package-pulls", method: "post", data }),
  trafficPackageTask: (taskId: string) =>
    request<Record<string, unknown>>({ url: `/v2/admin/products/traffic-package-pulls/${taskId}` }),
  specHighlight: (id: number | string) =>
    request<ProductSpecHighlightResponse>({ url: `/v2/admin/products/${id}/spec-highlight` }),
  saveSpecHighlight: (id: number | string, items: Record<string, string>) =>
    request<unknown>({ url: `/v2/admin/products/${id}/spec-highlight`, method: "post", data: { items } }),
  description: (id: number | string) =>
    request<ProductDescriptionResponse>({ url: `/v2/admin/products/${id}/description` }),
  /** 回源拉上游目录：单独的 60s 超时，且不开自动重试（重试会放大等待） */
  syncDescription: (id: number | string, data: Record<string, unknown> = {}) =>
    request<DescriptionSyncResult>({
      url: `/v2/admin/products/${id}/description/sync`,
      method: "post",
      data,
      timeout: 60000,
    }),
  syncDescriptionBatch: (data: Record<string, unknown>) =>
    request<DescriptionSyncResult>({
      url: "/v2/admin/products/description/sync-batch",
      method: "post",
      data,
      timeout: 60000,
    }),
  updateDescriptionAutoSync: (data: Record<string, unknown>) =>
    request<unknown>({ url: "/v2/admin/products/description/auto-sync", method: "post", data }),
  syncGroupDescription: (id: number | string, data: Record<string, unknown>) =>
    request<DescriptionSyncResult>({
      url: `/v2/admin/product-groups/${id}/description/sync`,
      method: "post",
      data,
      timeout: 60000,
    }),
  updateGroupDescriptionAutoSync: (id: number | string, data: Record<string, unknown>) =>
    request<unknown>({ url: `/v2/admin/product-groups/${id}/description/auto-sync`, method: "post", data }),
  descriptionSyncSettings: () =>
    request<{
      schedule_mode?: string;
      schedule_time?: string;
      stats?: { total?: number; auto_sync_enabled?: number; synced?: number };
    }>({ url: "/v2/admin/products/description/sync-settings" }),

  types: async () => {
    const response = await request<ProductTypeRecord[] | ProductTypeListResponse>({
      url: "/v2/admin/product-types",
    });
    return Array.isArray(response) ? response : Array.isArray(response?.list) ? response.list : [];
  },
  createType: (data: Record<string, unknown>) =>
    request<unknown>({ url: "/v2/admin/product-types", method: "post", data }),
  updateType: (value: number | string, data: Record<string, unknown>) =>
    request<unknown>({ url: `/v2/admin/product-types/${value}`, method: "put", data }),
  deleteType: (value: number | string) =>
    request<unknown>({ url: `/v2/admin/product-types/${value}`, method: "delete" }),
  reorderTypes: (data: Record<string, unknown>) =>
    request<unknown>({ url: "/v2/admin/product-types/reorders", method: "post", data }),

  /** 分组树：一次拿到当前的二级/三级结构，后续所有分组级操作都基于它 */
  categories: async (params?: Record<string, unknown>) => {
    const response = await request<CategoryTreeResponse>({
      url: "/v2/admin/product-groups/tree",
      params,
    });
    const source = Array.isArray(response?.tree) ? response.tree : response?.list;
    const tree = normalizeCategoryTree(source);
    return { ...response, tree, list: tree };
  },
  createCategory: (data: Record<string, unknown>) =>
    request<unknown>({ url: "/v2/admin/product-groups", method: "post", data }),
  updateCategory: (id: number | string, data: Record<string, unknown>) =>
    request<unknown>({ url: `/v2/admin/product-groups/${id}`, method: "put", data }),
  deleteCategory: (id: number | string, params?: Record<string, unknown>) =>
    request<unknown>({ url: `/v2/admin/product-groups/${id}`, method: "delete", params }),
  forceDeleteCategory: (id: number | string, params?: Record<string, unknown>) =>
    request<unknown>({ url: `/v2/admin/product-groups/${id}/force`, method: "delete", params }),
  batchUpdateGroupProducts: (id: number | string, data: Record<string, unknown>) =>
    request<Record<string, unknown>>({
      url: `/v2/admin/product-groups/${id}/batch-update-products`,
      method: "post",
      data,
    }),
  reorderCategory: (data: Record<string, unknown>) =>
    request<unknown>({ url: "/v2/admin/product-groups/reorders", method: "post", data }),

  discountGroups: async () => {
    const response = await request<ProductDiscountGroupRecord[] | { list?: ProductDiscountGroupRecord[] }>({
      url: "/v2/admin/product-discount-groups",
    });
    return Array.isArray(response) ? response : Array.isArray(response?.list) ? response.list : [];
  },
  /** 流量包目录存在 admin settings 的 traffic_package_catalog 分组里（沿用 v3 的存储形态） */
  trafficSettings: () =>
    request<Record<string, unknown>>({ url: "/v2/admin/settings", params: { group: "traffic_package_catalog" } }),
  saveTrafficSettings: (data: Record<string, unknown>) =>
    request<unknown>({ url: "/v2/admin/settings", method: "post", data }),
};

export interface SupplierFormOption {
  label: string;
  value: string | number | boolean;
}

export type SupplierFormFieldType =
  | "text"
  | "url"
  | "password"
  | "select"
  | "switch"
  | "boolean"
  | "number"
  | "textarea";

export interface SupplierFormField {
  key: string;
  label: string;
  type?: SupplierFormFieldType;
  required?: boolean;
  secret?: boolean;
  placeholder?: string;
  description?: string;
  default?: unknown;
  options?: SupplierFormOption[];
}

export interface SupplierFormSchema {
  fields?: SupplierFormField[];
  help?: string;
}

export interface SupplierCardField {
  key?: string;
  label?: string;
  value?: unknown;
  theme?: string;
}

export interface SupplierCardAction {
  key: string;
  label: string;
  action: string;
  request_action?: string;
  theme?: string;
  variant?: string;
  disabled?: boolean;
  disabled_reason?: string;
}

export interface SupplierCardRecord {
  provided?: boolean;
  title?: string;
  subtitle?: string;
  status?: { label?: string; theme?: string; variant?: string } | null;
  fields?: SupplierCardField[];
  actions?: SupplierCardAction[];
  empty_text?: string;
}

export interface SupplierUpstreamBinding {
  id?: number | string | null;
  provider_key?: string;
  base_url?: string;
  has_base_url?: boolean;
  account_name?: string;
  status?: number | string;
  last_checked_at?: string | null;
  last_check_status?: string | null;
  last_check_error?: string | null;
  has_secret_values?: Record<string, boolean>;
  [key: string]: unknown;
}

export interface SupplierRecord {
  id: number | string;
  name?: string;
  provider_key?: string;
  provider_label?: string;
  api_url?: string;
  api_username?: string;
  has_api_url?: boolean;
  has_api_key?: boolean;
  has_provider_secret_values?: Record<string, boolean>;
  provider_config?: Record<string, unknown>;
  upstream_binding?: SupplierUpstreamBinding | null;
  balance_setting?: Record<string, unknown>;
  remote_balance?: number | string;
  remote_balance_status?: string;
  status?: number | string;
  updated_at?: string;
  card?: SupplierCardRecord;
  [key: string]: unknown;
}

export interface SupplierUpsertPayload {
  name: string;
  status: number;
  api_url: unknown;
  api_username: unknown;
  api_key: unknown;
  provider_config: Record<string, unknown>;
  upstream_binding?: { provider_key: string; base_url?: unknown; account_name?: unknown };
  low_balance_threshold?: number;
  low_balance_alert_enabled?: boolean;
}

export interface ProviderTypeRecord {
  value: string;
  label: string;
  supplier_form?: SupplierFormSchema;
  [key: string]: unknown;
}

export interface SupplierListParams extends PageParams {
  keyword?: string;
  status?: number | string;
}

function normalizeSupplier(record: SupplierRecord): SupplierRecord {
  const connection = toRecord((record as { connection?: unknown }).connection);
  const credentials = toRecord((record as { credentials?: unknown }).credentials);
  const binding = toRecord(record.upstream_binding);
  const baseUrl = String(record.api_url || connection.base_url || binding.base_url || "");

  return {
    ...record,
    api_url: baseUrl,
    has_api_url: Boolean(record.has_api_url ?? connection.base_url_configured ?? binding.base_url_configured),
    api_username: String(record.api_username || connection.account_name || binding.account_name || ""),
    has_api_key: Boolean(record.has_api_key ?? credentials.api_credential_configured),
    has_provider_secret_values:
      record.has_provider_secret_values ||
      (credentials.provider_values_configured as Record<string, boolean> | undefined) ||
      {},
    upstream_binding: {
      ...binding,
      base_url: baseUrl,
      has_base_url: Boolean(binding.has_base_url ?? binding.base_url_configured),
      has_secret_values:
        (binding.has_secret_values as Record<string, boolean> | undefined) ||
        (binding.credentials_configured as Record<string, boolean> | undefined) ||
        {},
    },
  };
}

export const supplierApi = {
  list: async (params: SupplierListParams) => {
    const response = await request<{ list?: SupplierRecord[]; total?: number; page?: number; page_size?: number }>({
      url: "/v2/admin/suppliers",
      params,
    });
    return {
      ...response,
      list: Array.isArray(response?.list) ? response.list.map((item) => normalizeSupplier(item)) : [],
    };
  },
  summary: () => request<Record<string, number | string>>({ url: "/v2/admin/suppliers/summary" }),
  providerTypes: async () => {
    const response = await request<
      ProviderTypeRecord[] | { list?: ProviderTypeRecord[] } | Record<string, string>
    >({ url: "/v2/admin/suppliers/provider-types" });

    /** 后端返回的是 { list: [...] } 信封而不是裸数组；
     *  早期版本没认信封，会把整个数组当成一个选项，渲染成「[object Object],[object Object]」 */
    const raw = Array.isArray(response)
      ? response
      : Array.isArray((response as { list?: unknown })?.list)
        ? (response as { list: ProviderTypeRecord[] }).list
        : null;

    if (raw) {
      return raw
        .map((item) => {
          const value = String(item?.value ?? "");
          const label = item?.label;
          return {
            ...item,
            value,
            label: typeof label === "string" && label ? label : value,
          };
        })
        .filter((item) => item.value);
    }

    // 兼容 { key: 显示名 } 的扁平映射（旧接口形态）
    return Object.entries(response || {})
      .filter(([, label]) => typeof label === "string")
      .map(([value, label]) => ({ value, label: String(label) }));
  },
  detail: async (id: number | string) => {
    const response = await request<{ supplier?: SupplierRecord }>({ url: `/v2/admin/suppliers/${id}` });
    return normalizeSupplier((response?.supplier || {}) as SupplierRecord);
  },
  revealSecret: (id: number | string, key: string) =>
    request<{ key: string; value: unknown }>({
      url: `/v2/admin/suppliers/${id}/secrets/${encodeURIComponent(key)}`,
    }),
  create: async (data: SupplierUpsertPayload) => {
    const response = await request<{ supplier?: SupplierRecord }>({
      url: "/v2/admin/suppliers",
      method: "post",
      data,
    });
    return normalizeSupplier((response?.supplier || {}) as SupplierRecord);
  },
  update: async (id: number | string, data: SupplierUpsertPayload) => {
    const response = await request<{ supplier?: SupplierRecord }>({
      url: `/v2/admin/suppliers/${id}`,
      method: "put",
      data,
    });
    return normalizeSupplier((response?.supplier || {}) as SupplierRecord);
  },
  delete: (id: number | string) =>
    request<Record<string, unknown>>({ url: `/v2/admin/suppliers/${id}`, method: "delete" }),
  toggleStatus: (id: number | string, enabled: boolean) =>
    request<Record<string, unknown>>({
      url: `/v2/admin/suppliers/${id}/status`,
      method: "patch",
      data: { enabled },
    }),
  products: (id: number | string) =>
    request<{ list?: Record<string, unknown>[]; products?: Record<string, unknown>[]; groups?: unknown[] }>({
      url: `/v2/admin/suppliers/${id}/products`,
      silent: true,
    }),
  /** 插件动作统一走 tasks 队列；返回 detail.result */
  executeAction: async (id: number | string, action: string, payload: Record<string, unknown> = {}) => {
    const response = await request<{ detail?: { result?: Record<string, unknown> }; [key: string]: unknown }>({
      url: `/v2/admin/suppliers/${id}/tasks`,
      method: "post",
      data: { type: action, payload },
    });
    return (response?.detail?.result || {}) as Record<string, unknown>;
  },
  productConfigTemplate: (supplierId: number | string, productId: number | string) =>
    request<Record<string, unknown>>({
      url: `/v2/admin/suppliers/${supplierId}/products/${productId}/config-template`,
    }),
};

export interface ProductBindingRecord {
  product_id?: number | string;
  value?: string;
  label?: string;
  display_name?: string;
  product_display_name?: string;
  custom_display_name?: string;
  product_spec_display?: string;
  cpu_memory_display?: string;
  category_full_name?: string;
  group_path?: string;
  primary_price?: { cycle?: string; amount?: string };
  status?: number;
  product_type?: string;
  first_product_group_id?: number | null;
  second_product_group_id?: number | null;
  third_product_group_id?: number | null;
  effective_product_group_id?: number | null;
  effective_product_group_level?: number | null;
  [key: string]: unknown;
}

export interface InstanceSpecRecord {
  id: string;
  value: string;
  text: string;
  alias: string;
  note: string;
  /** 中文状态值（展示中 / 隐藏）与后端历史字段一致，不做英文映射 */
  status: string;
  sort_order: number;
  bindings: ProductBindingRecord[];
}

export interface CpuModelRecord {
  id: string;
  value: string;
  name: string;
  base_frequency: string;
  turbo_frequency: string;
  sort_order: number;
  bindings: ProductBindingRecord[];
}

export interface CpuModelGroupRecord {
  id: string;
  value: string;
  name: string;
  sort_order: number;
  model_count?: number;
  models: CpuModelRecord[];
}

export const instanceSpecCatalogApi = {
  list: (params?: Record<string, unknown>) =>
    request<{ list?: InstanceSpecRecord[] }>({ url: "/v2/admin/instance-spec-catalog", params }),
  save: (data: { list: Record<string, unknown>[] }) =>
    request<{ list?: InstanceSpecRecord[] }>({
      url: "/v2/admin/instance-spec-catalog",
      method: "post",
      data,
    }),
};

export const cpuModelCatalogApi = {
  list: () => request<{ list?: CpuModelGroupRecord[] }>({ url: "/v2/admin/cpu-model-catalog" }),
  save: (data: { list: Record<string, unknown>[] }) =>
    request<{ list?: CpuModelGroupRecord[] }>({ url: "/v2/admin/cpu-model-catalog", method: "post", data }),
};

export default productApi;
