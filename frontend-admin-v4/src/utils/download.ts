/** 浏览器侧的文件落盘小工具：把"解析响应 + 造 a 标签"从 api 层挪出来 */

/** 把 Blob 存成本地文件；object URL 用完即弃 */
export function saveBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(objectUrl);
}

/** 从 Content-Disposition 取文件名（兼容 RFC 5987 的 UTF-8'' 形式） */
export function filenameFromDisposition(disposition: string, fallback: string): string {
  const matched = String(disposition || "").match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
  return matched?.[1] ? decodeURIComponent(matched[1].replace(/"/g, "")) : fallback;
}
