import request from "@/utils/request";

/**
 * 管理员账号信息（后端 AdminResource 常量集）
 */
export interface AdminProfile {
  id?: number;
  username?: string;
  nickname?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  /** 角色标识，图拉用单角色字符串 */
  role?: string;
  /** 权限码数组，`*` 表示超级管理员 */
  permissions?: string[];
  status?: number;
  last_login_at?: string;
  [key: string]: unknown;
}

/**
 * 图拉权限码全集（与后端 AdminPermissions 一致），P0 只用到前四项
 */
export const AdminPermissions = {
  ALL: "*",
  DASHBOARD_VIEW: "dashboard.view",
  ORDER_LIST: "order.list",
  ORDER_DETAIL: "order.detail",
  INVOICE_LIST: "invoice.list",
  INVOICE_DETAIL: "invoice.detail",
  INVOICE_MANAGE: "invoice.manage",
  USER_LIST: "user.list",
  USER_DETAIL: "user.detail",
  USER_MANAGE: "user.manage",
  USER_RECHARGE: "user.recharge",
  USER_LOGIN_AS: "user.login_as",
} as const;

export interface LoginPayload {
  username: string;
  password: string;
  /** 人机验证结果，未开启验证码时不传 */
  captcha?: unknown;
}

export interface LoginResult {
  token: string;
  admin?: AdminProfile;
  features?: Record<string, boolean>;
}

export interface AdminInfoResult {
  admin?: AdminProfile;
  features?: Record<string, boolean>;
}

export const authApi = {
  login: (data: LoginPayload) =>
    request<LoginResult>({
      url: "/v2/admin/login",
      method: "post",
      data,
      // 登录失败不重试，避免触发后端限流（throttle:5,1）
      retry: false,
      withToken: false,
      // 凭据错误由登录页就地提示，不走全局提示
      silent: true,
    }),
  info: () => request<AdminInfoResult>({ url: "/v2/admin/auth/info" }),
  /** 个人资料：后端只接受 nickname（邮箱等字段由员工管理维护） */
  updateProfile: (data: { nickname?: string | null }) =>
    request<{ admin?: AdminProfile }>({ url: "/v2/admin/auth/profile", method: "put", data }),
  /** 改密：confirmed 校验要求同时传 password_confirmation */
  updatePassword: (data: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }) => request<void>({ url: "/v2/admin/auth/password", method: "put", data }),
  logout: () => request<void>({ url: "/v2/admin/auth/logout", method: "post" }),
};

export default authApi;