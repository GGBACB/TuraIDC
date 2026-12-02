/**
 * 格式化增长率的绝对值，最多保留两位小数；零值显示“-”
 *
 * @param growthRate 小数形式的增长率，如 0.15 表示 15%
 */

/** 金额格式化：¥X.XX，空值视为 0（与 v3 一致，便于对拍） */
export function formatMoney(value?: unknown): string {
  return `¥${Number(value || 0).toFixed(2)}`;
}

/** 日期时间：YYYY-MM-DD HH:mm:ss，非法值原样返回 */
export function formatDateTime(value?: unknown): string {
  if (!value && value !== 0) return "-";
  const date = new Date(value as string | number | Date);
  if (Number.isNaN(date.getTime())) return String(value);

  const pad = (item: number) => String(item).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 字段值兜底：空字符串 / null / undefined 显示 '-' */
export function fieldValue(value?: unknown): string {
  if (value === "" || value === undefined || value === null) return "-";
  return String(value);
}
