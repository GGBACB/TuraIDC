import type { DescriptionSyncResult } from "@/api/products";

export interface DescriptionSyncNotice {
  tone: "success" | "warning" | "error";
  message: string;
}

function firstReason(result: DescriptionSyncResult | null | undefined): string {
  const items = Array.isArray(result?.items) ? result.items : [];
  for (const item of items) {
    const status = String(item?.status ?? "");
    if (status === "skipped" || status === "failed") {
      const message = String(item?.message ?? "").trim();
      if (message) return message;
    }
  }
  return "";
}

/**
 * 把「从上游同步描述」的真实结果翻译成提示。
 *
 * 一律回「已同步」会让「上游没有描述」「上游目录里找不到商品」「与上游逐字一致」
 * 三种情况长得一样，管理员只能判断成同步坏了。
 */
export function describeDescriptionSyncResult(
  result: DescriptionSyncResult | null | undefined,
): DescriptionSyncNotice {
  const summary = result?.summary ?? {};
  const synced = Number(summary.synced ?? 0);
  const changed = Number(summary.changed ?? 0);
  const skipped = Number(summary.skipped ?? 0);
  const failed = Number(summary.failed ?? 0);
  const reason = firstReason(result) || "上游未返回原因";

  if (changed > 0) {
    if (skipped === 0 && failed === 0) {
      return {
        tone: "success",
        message: changed === 1 ? "已同步 1 个商品的描述" : `已同步 ${changed} 个商品的描述`,
      };
    }
    return { tone: "warning", message: `已更新 ${changed} 个，跳过 ${skipped} 个，失败 ${failed} 个` };
  }
  if (failed > 0 && synced === 0) {
    return { tone: "error", message: `同步失败：${reason}` };
  }
  if (synced > 0) {
    return { tone: "warning", message: "上游描述与本地一致，未产生变更" };
  }
  if (skipped > 0) {
    return { tone: "warning", message: `已跳过：${reason}` };
  }
  return { tone: "success", message: "同步完成" };
}

export function notifyDescriptionSyncResult(result: DescriptionSyncResult | null | undefined) {
  const notice = describeDescriptionSyncResult(result);
  if (notice.tone === "error") ElMessage.error(notice.message);
  else if (notice.tone === "warning") ElMessage.warning(notice.message);
  else ElMessage.success(notice.message);
}
