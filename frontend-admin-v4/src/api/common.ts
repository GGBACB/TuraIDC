/**
 * 图拉统一响应封套：`code` 为数字，0 表示成功
 */
export interface ApiResult<T = unknown> {
  code: number;
  message: string;
  data: T;
  timestamp?: number;
}

/**
 * 下拉或树形选项
 */
export interface OptionItem {
  label: string;
  value: string | number;
  children?: OptionItem[];
}

/**
 * 分页请求参数（沿用图拉后端的 page / page_size 命名）
 */
export interface PageParams {
  page: number;
  page_size: number;
}

/**
 * 分页响应体
 */
export interface PageResult<T> {
  list: T[];
  total: number;
  page?: number;
  page_size?: number;
}