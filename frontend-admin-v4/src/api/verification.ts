import request from "@/utils/request";
import type { PageParams, PageResult } from "./common";

export interface VerificationListParams extends PageParams {
  keyword?: string;
  verification_status?: number | string;
  is_verified?: number | string;
}

export interface VerificationRecord {
  id: number | string;
  display_name?: string;
  email?: string;
  phone?: string;
  nickname?: string;
  real_name?: string;
  id_card?: string;
  id_card_masked?: string;
  verification_status?: number | string;
  verification_status_label?: string;
  verification_message?: string;
  verification_certify_id?: string;
  verification_biz_code?: string;
  verification_method_label?: string;
  verification_type_label?: string;
  document_type_label?: string;
  identity_region_label?: string;
  created_at?: string;
  updated_at?: string;
  verified_at?: string;
  submitted_at?: string;
  completed_at?: string;
  /** 证件影像：后端目前不下发，页面按存在即渲染处理 */
  id_card_front_url?: string;
  id_card_back_url?: string;
  handheld_url?: string;
  photo_url?: string;
  verification_images?: string[];
  [key: string]: unknown;
}

export interface VerificationSummaryStats {
  total?: number;
  verified?: number;
  pending?: number;
  failed?: number;
  unbound?: number;
}

export interface VerificationSummaryConfig {
  verification_api_masked?: string;
  verification_biz_code?: string;
  configured?: boolean;
  driver_key?: string;
  plugin_id?: number;
  free_attempts?: number;
  retry_fee?: number;
  charge_enabled?: boolean;
  amount?: number;
  [key: string]: unknown;
}

export interface VerificationSummary {
  stats?: VerificationSummaryStats;
  config?: VerificationSummaryConfig;
}

export interface VerificationHistoryResponse {
  user_name?: string;
  list?: VerificationRecord[];
  total?: number;
  page?: number;
  page_size?: number;
}

export interface VerificationUpdatePayload {
  verification_status?: number | string;
  real_name?: string;
  id_card?: string;
  verification_message?: string;
}

export const verificationApi = {
  list: (params: VerificationListParams) =>
    request<PageResult<VerificationRecord>>({ url: "/v2/admin/verifications", params }),
  summary: () => request<VerificationSummary>({ url: "/v2/admin/verifications/summary" }),
  detail: (id: number | string) =>
    request<VerificationRecord>({ url: `/v2/admin/verifications/${id}` }),
  history: (id: number | string, params?: PageParams) =>
    request<VerificationHistoryResponse>({
      url: `/v2/admin/verifications/${id}/history`,
      params,
    }),
  /** 驳回同时解除实名；原因会写入操作日志 */
  unbind: (id: number | string, data: { reject_reason: string }) =>
    request<unknown>({
      url: `/v2/admin/verifications/${id}/unbindings`,
      method: "post",
      data,
    }),
  /** 人工修正实名资料 / 审核通过（verification_status=2） */
  update: (id: number | string, data: VerificationUpdatePayload) =>
    request<unknown>({ url: `/v2/admin/verifications/${id}`, method: "put", data }),
};

export default verificationApi;
