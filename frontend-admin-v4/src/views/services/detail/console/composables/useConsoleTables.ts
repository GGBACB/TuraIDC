import { ACCOUNT_TRANSACTION_EVENT_MAP, getStatusLabel } from "@/shared/statusConfig";
import type { FinanceLedgerRecord } from "../types";

/**
 * 财务流水的展示口径（v3 useConsoleTables 的等价物）。
 *
 * v3 里这个文件同时放着表格列定义，v4 的 el-table 列写在模板里，
 * 所以这里只留「取哪一列、显示什么颜色/文案」这类与框架无关的判定，
 * 保证同一条流水在两张框架下读起来一致。
 */

export type ElTagType = "primary" | "success" | "warning" | "danger" | "info";

export function resolveFinanceTagTheme(row: FinanceLedgerRecord): ElTagType {
  const sceneKey = resolveFinanceBusinessKey(row);
  if (sceneKey.includes("refund") || String(row?.event_type || "").includes("refund")) return "danger";
  if (sceneKey === "auto_renew") return "success";
  if (sceneKey === "manual_renew") return "warning";
  if (sceneKey === "purchase") return "primary";

  const badgeType = String(row?.display?.badge_type || "").trim();
  if (badgeType === "success") return "success";
  if (badgeType === "danger") return "danger";
  const amount = Number(row?.change_amount || 0);
  if (amount > 0) return "success";
  if (amount < 0) return "danger";
  return "info";
}

export function resolveFinanceBusinessLabel(row: FinanceLedgerRecord): string {
  const sceneKey = resolveFinanceBusinessKey(row);
  if (sceneKey.includes("refund") || String(row?.event_type || "").includes("refund")) return "已退款";
  if (sceneKey === "auto_renew") return "自动续费";
  if (sceneKey === "manual_renew") return "手动续费";
  if (sceneKey === "purchase") return "商品购买";

  const label = String(
    row?.business_scene_label ||
      row?.invoice?.business_scene_label ||
      row?.display?.business_scene_label ||
      row?.invoice?.type_label ||
      resolveFinanceEventLabel(row?.event_type) ||
      "--",
  );
  if (label.includes("退款")) return "已退款";
  if (label === "购买") return "商品购买";

  return label;
}

export function resolveFinanceEventLabel(eventType: unknown): string {
  const normalized = String(eventType || "").trim();
  return normalized ? getStatusLabel(ACCOUNT_TRANSACTION_EVENT_MAP, normalized) : "";
}

function resolveFinanceBusinessKey(row: FinanceLedgerRecord) {
  return String(row?.business_scene || row?.invoice?.business_scene || "").trim();
}
