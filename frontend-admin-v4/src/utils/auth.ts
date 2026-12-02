import { STORAGE_KEYS } from "@/constants";
import { Storage } from "./storage";

/** 单令牌存储键，与图拉后端 Sanctum 单一 access token 对应 */
const TOKEN_KEY = STORAGE_KEYS.ACCESS_TOKEN;

/**
 * 会话失效的统一出口：清空本地令牌并跳登录页
 *
 * 由 stores/user 在应用启动时注册，请求层只负责触发，避免 request ↔ store 循环依赖。
 */
let sessionExpiredHandler: (() => void) | null = null;
let sessionExpiredNotified = false;

export function registerSessionExpiredHandler(handler: () => void): void {
  sessionExpiredHandler = handler;
}

/** 同一轮失效只处理一次，避免并发请求各自跳转/各弹一次提示 */
export function notifySessionExpired(): void {
  if (sessionExpiredNotified) return;
  sessionExpiredNotified = true;
  // 跳登录是整页 replace，提示带不过去：写进 sessionStorage 交给登录页展示（只写一次）
  try {
    window.sessionStorage.setItem("admin-v4:login-notice", "登录已失效，请重新登录");
  } catch {
    // 隐私模式下不可用，不影响跳转
  }
  sessionExpiredHandler?.();
}

/** 登录成功后复位，允许下一次失效再次触发 */
export function resetSessionExpired(): void {
  sessionExpiredNotified = false;
}

export const AuthStorage = {
  getToken(): string {
    return Storage.get(TOKEN_KEY, "", (value): value is string => typeof value === "string");
  },

  setToken(token: string): void {
    Storage.set(TOKEN_KEY, token);
    resetSessionExpired();
  },

  clearToken(): void {
    Storage.remove(TOKEN_KEY);
  },
};
