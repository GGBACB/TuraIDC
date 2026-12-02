/**
 * 退款申请状态机（唯一来源：执行计划 auto-refund-plugin 的状态定义）。
 *
 * 插件自己的状态不属于 `@/shared/statusConfig` 的既有枚举，所以只在本地建映射，不改
 * shared。文案按 v4 口径中文硬编码；颜色语义与 shared 的 status-tag 约定保持一致
 * （warning 待处理、success 完结、danger 失败/驳回、info 终态）。
 */
export interface RefundStatusConfig {
  label: string;
  tagType: string;
}

export const REFUND_STATUS_MAP: Record<string, RefundStatusConfig> = {
  created: { label: "待提交", tagType: "info" },
  pending_review: { label: "待上游审核", tagType: "warning" },
  failed: { label: "提交失败", tagType: "danger" },
  uncertain: { label: "结果未知", tagType: "warning" },
  cancelled: { label: "用户已取消", tagType: "info" },
  settled: { label: "已结算", tagType: "success" },
  rejected: { label: "已驳回", tagType: "danger" },
  closed: { label: "已作废", tagType: "info" },
};

export function refundStatusLabel(status: unknown): string {
  return REFUND_STATUS_MAP[String(status ?? "")]?.label || String(status ?? "") || "-";
}

export function refundStatusTagType(status: unknown): string {
  return REFUND_STATUS_MAP[String(status ?? "")]?.tagType || "info";
}

/**
 * 可结算 / 可驳回的状态：状态机里只有 `pending_review` 能走向 settled / rejected。
 * `uncertain`（结果未知）要先由管理员到上游核对，再决定结算还是作废。
 */
export function canSettleStatus(status: unknown): boolean {
  return String(status ?? "") === "pending_review";
}

export function canRejectStatus(status: unknown): boolean {
  return String(status ?? "") === "pending_review";
}

/**
 * 可作废的状态：`pending_review`（卡死）与 `uncertain`（结果未知）。
 * 作废是手动收口、不可撤回，成功后会释放 `active_service_id` 幂等闸门。
 */
export function canCloseStatus(status: unknown): boolean {
  const value = String(status ?? "");
  return value === "pending_review" || value === "uncertain";
}
