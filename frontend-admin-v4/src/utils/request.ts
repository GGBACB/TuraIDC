import axios, { type AxiosError, type AxiosRequestConfig, type AxiosResponse } from "axios";
import qs from "qs";

import type { ApiResult } from "@/api/common";
import { ApiCodeEnum } from "@/enums/api";
import { AuthStorage, notifySessionExpired } from "@/utils/auth";

/** 安全方法才允许自动重试：非幂等请求重试会造成重复下单 */
const SAFE_METHODS = new Set(["get", "head", "options"]);
const RETRY_MAX = 2;
const RETRY_DELAY = 1000;

export interface RequestOptions {
  /** 失败后自动重试次数，仅 GET/HEAD/OPTIONS 生效；false 关闭 */
  retry?: boolean | number;
  /** 是否携带令牌 */
  withToken?: boolean;
  /** 静默失败：不弹全局提示，由调用方自行处理 */
  silent?: boolean;
}

export type RequestConfig = AxiosRequestConfig & RequestOptions;

/**
 * 业务错误：携带图拉 `code` 与 HTTP 状态，`handled` 表示请求层已统一提示过
 */
export class ApiError extends Error {
  code?: number;
  status?: number;
  data?: unknown;
  handled = false;

  constructor(message: string, options: { code?: number; status?: number; data?: unknown } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = options.code;
    this.status = options.status;
    this.data = options.data;
  }
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
  timeout: 15000,
  withCredentials: true,
  headers: { "Content-Type": "application/json;charset=utf-8" },
  // 数组参数序列化为 ids=1&ids=2，而非 ids[]=1&ids=2
  paramsSerializer: (params) => qs.stringify(params, { arrayFormat: "repeat" }),
});

function createRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `admin-v4-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isSilent(config?: RequestConfig): boolean {
  return config?.silent === true;
}

function toast(message: string): void {
  ElMessage.error(message);
}

function readEnvelope(response?: AxiosResponse<unknown>): ApiResult | undefined {
  const data = response?.data;
  if (!data || typeof data !== "object" || !("code" in data)) return undefined;
  return data as ApiResult;
}

/** 令牌失效：清本地令牌 + 跳登录，提示只出现一次 */
function handleUnauthorized(message?: string): ApiError {
  AuthStorage.clearToken();
  notifySessionExpired();
  const error = new ApiError(message || "登录已失效，请重新登录", {
    code: ApiCodeEnum.UNAUTHENTICATED,
  });
  error.handled = true;
  return error;
}

http.interceptors.request.use((config) => {
  const token = AuthStorage.getToken();
  const headers = (config.headers ?? {}) as Record<string, string>;

  if (token && (config as RequestConfig).withToken !== false) {
    headers.Authorization = `Bearer ${token}`;
  }

  const method = String(config.method ?? "get").toLowerCase();
  // 非安全方法带幂等头；已显式指定时沿用调用方的值
  if (!SAFE_METHODS.has(method)) {
    headers["X-Request-Id"] = headers["X-Request-Id"] || createRequestId();
  }

  config.headers = headers as typeof config.headers;
  return config;
});

http.interceptors.response.use(
  (response: AxiosResponse) => {
    const body = readEnvelope(response);
    // 文件流等非封套响应原样交给调用方
    if (!body) return response;

    if (body.code === ApiCodeEnum.SUCCESS) return response;

    if (body.code === ApiCodeEnum.UNAUTHENTICATED) {
      throw handleUnauthorized(body.message);
    }

    const error = new ApiError(body.message || "请求失败", {
      code: body.code,
      status: response.status,
      data: body.data,
    });
    if (!isSilent(response.config as RequestConfig)) {
      toast(error.message);
      error.handled = true;
    }
    throw error;
  },
  async (error: AxiosError<ApiResult>) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const config = error.config as RequestConfig | undefined;
    const response = error.response;
    const body = readEnvelope(response as AxiosResponse<unknown> | undefined);
    const status = response?.status;

    if (status === 401 || body?.code === ApiCodeEnum.UNAUTHENTICATED) {
      throw handleUnauthorized(body?.message);
    }

    // 4xx 重试无意义且会加剧后端限流；只对网络异常与 5xx 重试
    const retryTimes = typeof config?.retry === "number" ? config.retry : RETRY_MAX;
    const canRetry =
      config?.retry !== false &&
      SAFE_METHODS.has(String(config?.method ?? "get").toLowerCase()) &&
      (!status || status >= 500) &&
      retryTimes > 0;

    if (canRetry && config) {
      config.retry = retryTimes - 1;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
      return http.request(config);
    }

    const message =
      body?.message || (!response ? "网络连接失败，请检查网络" : `请求失败（HTTP ${status}）`);
    const apiError = new ApiError(message, { code: body?.code, status, data: body?.data });
    if (!isSilent(config)) {
      toast(message);
      apiError.handled = true;
    }
    throw apiError;
  },
);

/**
 * 发起请求并解包业务 `data`
 */
async function request<T = unknown>(config: RequestConfig): Promise<T> {
  const response = await http.request<ApiResult<T>>(config);
  const body = readEnvelope(response);
  return (body ? body.data : response.data) as T;
}

request.get = <T = unknown>(config: Omit<RequestConfig, "method">) =>
  request<T>({ ...config, method: "get" });

request.post = <T = unknown>(config: Omit<RequestConfig, "method">) =>
  request<T>({ ...config, method: "post" });

request.put = <T = unknown>(config: Omit<RequestConfig, "method">) =>
  request<T>({ ...config, method: "put" });

request.patch = <T = unknown>(config: Omit<RequestConfig, "method">) =>
  request<T>({ ...config, method: "patch" });

request.delete = <T = unknown>(config: Omit<RequestConfig, "method">) =>
  request<T>({ ...config, method: "delete" });

export { http, request };
export default request;