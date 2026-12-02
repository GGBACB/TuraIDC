/**
 * 分页参数适配
 *
 * 图拉后端吃 `page` / `page_size` 并原样返回，Element Plus 生态惯用 `pageNum` / `pageSize`。
 * 只在适配层转换，页面里不出现 `page_size` 字样。
 */
export interface PageQuery {
  pageNum: number;
  pageSize: number;
}

export interface TuraPageParams {
  page: number;
  page_size: number;
}

export interface TuraPageResult<T> {
  list?: T[];
  total?: number;
  page?: number;
  page_size?: number;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Element Plus 分页参数 → 图拉查询参数 */
export function toPageParams(query: PageQuery): TuraPageParams {
  return { page: query.pageNum, page_size: query.pageSize };
}

/** 图拉分页结果 → 页面用分页结果 */
export function fromPageResult<T>(result?: TuraPageResult<T> | null): PageResult<T> {
  return {
    list: Array.isArray(result?.list) ? result.list : [],
    total: Number(result?.total ?? 0),
    page: Number(result?.page ?? 1),
    pageSize: Number(result?.page_size ?? 20),
  };
}