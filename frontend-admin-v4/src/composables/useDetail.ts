import { computed, ref } from "vue";

/**
 * 详情取数（弹窗 / 独立详情页共用）
 *
 * 与列表一样带竞态保护：刷新按钮可以连点，旧响应不能覆盖新响应。
 * 同时区分「加载失败」与「没有数据」——后端 500 不该显示成「记录不存在」。
 */
export function useDetail<T extends Record<string, unknown> = Record<string, unknown>>(
  fetcher: (id: string) => Promise<Record<string, unknown> | null | undefined>,
  options: { pick?: (raw: Record<string, unknown>) => T } = {},
) {
  const data = ref<Record<string, unknown>>({});
  const loading = ref(false);
  const loadFailed = ref(false);
  const loaded = ref(false);
  let seq = 0;

  async function load(id?: string | number): Promise<void> {
    if (id === undefined || id === null || id === "") return;
    const current = ++seq;
    loading.value = true;
    loadFailed.value = false;
    try {
      const raw = await fetcher(String(id));
      if (current !== seq) return;
      const record = (raw || {}) as Record<string, unknown>;
      data.value = options.pick ? options.pick(record) : record;
      loaded.value = true;
    } catch {
      if (current !== seq) return;
      loadFailed.value = true;
    } finally {
      if (current === seq) loading.value = false;
    }
  }

  const isEmpty = computed(
    () => loaded.value && !loadFailed.value && Object.keys(data.value).length === 0,
  );

  return { data, loading, loadFailed, loaded, isEmpty, load };
}
