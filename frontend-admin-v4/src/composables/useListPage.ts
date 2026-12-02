import { reactive, ref } from "vue";

import { fromPageResult, toPageParams, type TuraPageResult } from "@/utils/pagination";

type Row = Record<string, unknown>;

/**
 * 列表页统一取数
 *
 * 图拉各模块的分页返回不总是同一个形状（有的多包一层 `data`），fetcher 里先规整成
 * `{ list, total }` 再交给这里；这里只负责分页、加载态与竞态。
 *
 * 竞态保护是从 v3 的 `useListPage` 学来的：先发出的请求后返回会把新结果覆盖回旧数据，
 * 慢网下表现为「筛选条件变了、列表还是上一次的」。
 */
export function useListPage<T extends Row = Row>(
  fetcher: (params: Record<string, unknown>) => Promise<TuraPageResult<T> | null | undefined>,
  options: {
    pageSize?: number;
    /** 额外筛选参数，每次取数时现取，避免闭包拿到旧值 */
    params?: () => Record<string, unknown>;
    /** 挂载时自动取数 */
    immediate?: boolean;
    onLoaded?: (page: { list: T[]; total: number }) => void;
  } = {},
) {
  const rows = ref<T[]>([]) as { value: T[] };
  const total = ref(0);
  const loading = ref(false);
  const pagination = reactive({ pageNum: 1, pageSize: options.pageSize ?? 20 });
  let seq = 0;

  async function load(): Promise<void> {
    const current = ++seq;
    loading.value = true;
    try {
      const result = await fetcher({
        ...toPageParams({ pageNum: pagination.pageNum, pageSize: pagination.pageSize }),
        ...(options.params ? options.params() : {}),
      });
      // 过期响应直接丢弃，连 loading 都不归它管
      if (current !== seq) return;
      const page = fromPageResult(result);
      rows.value = page.list;
      total.value = page.total;
      options.onLoaded?.({ list: page.list, total: page.total });
    } catch {
      // 失败提示由请求层统一给出，这里保留上次结果
    } finally {
      if (current === seq) loading.value = false;
    }
  }

  /** 条件变化后回到第一页再查 */
  function search(): Promise<void> {
    pagination.pageNum = 1;
    return load();
  }

  /** 仅重置页码，筛选值由页面自己清（各页筛选控件不一样） */
  function resetPage(): void {
    pagination.pageNum = 1;
  }

  if (options.immediate) void load();

  return { rows, total, loading, pagination, load, search, resetPage };
}

/** 非分页列表（下拉、全量树、汇总表）统一取数 */
export function useAsyncData<T>(
  fetcher: () => Promise<T>,
  options: { immediate?: boolean; fallback?: T } = {},
) {
  const data = ref(options.fallback) as { value: T };
  const loading = ref(false);
  const loaded = ref(false);
  const failed = ref(false);
  let seq = 0;

  async function load(): Promise<T | undefined> {
    const current = ++seq;
    loading.value = true;
    failed.value = false;
    try {
      const result = await fetcher();
      if (current === seq) {
        data.value = result;
        loaded.value = true;
      }
      return result;
    } catch {
      // 失败提示由请求层统一给出；不往外抛，调用方用 void load() 时不会留下 unhandled rejection
      if (current === seq) failed.value = true;
      return undefined;
    } finally {
      if (current === seq) loading.value = false;
    }
  }

  if (options.immediate) void load();

  return { data, loading, loaded, failed, load };
}
