import { onMounted, ref, watch } from "vue";

export type ViewMode = "table" | "card";

const STORAGE_KEY = ["admin-v4", "view-mode"].join(":");
const MOBILE_QUERY = "(max-width: 768px)";

/**
 * 列表 / 卡片视图切换（v3 有、v4 原先缺）
 *
 * 选择记在 localStorage：同一台机器上的运营习惯应当保留，而不是每次进页面重置。
 * 桌面与手机的偏好分开存：手机默认卡片（表格在窄屏只能横向拖），桌面默认沿用页面给的默认值。
 */
export function useViewMode(defaultMode: ViewMode = "table") {
  const isNarrow = () => typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches;
  const storageKey = () => (isNarrow() ? `${STORAGE_KEY}:mobile` : STORAGE_KEY);

  const mode = ref<ViewMode>(defaultMode);

  onMounted(() => {
    const saved = localStorage.getItem(storageKey());
    if (saved === "table" || saved === "card") {
      mode.value = saved;
      return;
    }
    if (isNarrow()) mode.value = "card";
  });

  watch(mode, (value) => localStorage.setItem(storageKey(), value));

  return { mode, isCard: () => mode.value === "card" };
}
