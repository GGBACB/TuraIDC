import { store } from "@/stores";
import { usePermissionStoreHook } from "@/stores/permission";
import { useTagsViewStore } from "@/stores";
import router from "@/router";
import { authApi, type AdminProfile, type LoginPayload } from "@/api/auth";
import { AuthStorage, registerSessionExpiredHandler, resetSessionExpired } from "@/utils/auth";

/**
 * 管理端用户状态：单令牌 + 权限码 + 插件开关
 */
export const useUserStore = defineStore("user", () => {
  const userInfo = ref<AdminProfile>({});
  const features = ref<Record<string, boolean>>({});
  /** 说明：图拉后端下发的是 `permissions` 数组，`*` 为超级管理员 */
  const permissions = computed<string[]>(() => userInfo.value.permissions ?? []);
  const role = computed(() => (typeof userInfo.value.role === "string" ? userInfo.value.role : ""));
  const displayName = computed(
    () => userInfo.value.nickname || userInfo.value.username || userInfo.value.email || "管理员",
  );

  const isLoggedIn = () => Boolean(AuthStorage.getToken());

  /**
   * 登录：图拉返回单 token，前端不再有 refresh 流程
   */
  async function login(payload: LoginPayload): Promise<void> {
    const result = await authApi.login(payload);
    AuthStorage.setToken(result.token);
    resetSessionExpired();
    if (result.admin) userInfo.value = result.admin;
    features.value = result.features ?? {};
  }

  /**
   * 拉取当前登录管理员资料与插件开关
   */
  async function fetchUserInfo(): Promise<AdminProfile> {
    const result = await authApi.info();
    userInfo.value = result.admin ?? {};
    features.value = result.features ?? {};
    return userInfo.value;
  }

  /**
   * 更新个人资料：后端只改 nickname，成功后把新资料并回本地状态（螨称会同步到顶栏）
   */
  async function updateProfile(payload: { nickname?: string | null }): Promise<AdminProfile> {
    const result = await authApi.updateProfile(payload);
    userInfo.value = { ...userInfo.value, ...(result?.admin ?? {}) };
    return userInfo.value;
  }

  /**
   * 退出登录：服务端失败也要清空本地状态
   */
  async function logout(): Promise<void> {
    try {
      await authApi.logout();
    } finally {
      resetAllState();
    }
  }

  /** 仅清理用户侧状态 */
  function resetUserState(): void {
    AuthStorage.clearToken();
    userInfo.value = {};
    features.value = {};
  }

  /** 清理用户 + 路由 + 标签页 */
  function resetAllState(): void {
    resetUserState();
    usePermissionStoreHook().resetRouter();
    useTagsViewStore().delAllViews();
  }

  /**
   * 会话失效：清空状态后整页 replace 到登录页，避免回退到失效页面
   */
  function redirectToLogin(): void {
    const current = router.currentRoute.value;
    // 已经在登录页就不再 replace，避免登录页自身的 401 触发循环刷新
    if (current.path === "/login") return;
    const redirect =
      current.path === "/login" ? (current.query.redirect as string | undefined) : current.fullPath;
    const loginHref = router.resolve({
      path: "/login",
      query: redirect && !redirect.startsWith("/login") ? { redirect } : {},
    }).href;

    resetAllState();
    window.location.replace(loginHref);
  }

  return {
    userInfo,
    features,
    permissions,
    role,
    displayName,
    isLoggedIn,
    login,
    fetchUserInfo,
    updateProfile,
    logout,
    resetUserState,
    resetAllState,
    redirectToLogin,
  };
});

export function useUserStoreHook() {
  return useUserStore(store);
}

/** 注册到请求层，令牌失效时统一跳登录 */
export function initSessionExpiredHandler(): void {
  registerSessionExpiredHandler(() => {
    useUserStoreHook().redirectToLogin();
  });
}
