import type { RouteRecordRaw } from "vue-router";
import NProgress from "@/plugins/nprogress";
import router from "@/router";
import { usePermissionStore, useUserStore } from "@/stores";

/**
 * 路由守卫：登录校验、动态路由注册、无权限回退
 */
export function setupPermissionGuard() {
  const whiteList = ["/login"];

  router.beforeEach(async (to) => {
    NProgress.start();

    const userStore = useUserStore();

    if (!userStore.isLoggedIn()) {
      if (whiteList.includes(to.path)) return true;
      NProgress.done();
      return { path: "/login", query: { redirect: to.fullPath } };
    }

    if (to.path === "/login") {
      return { path: "/" };
    }

    const permissionStore = usePermissionStore();

    if (!permissionStore.isRouteGenerated) {
      try {
        // 刷新后 store 为空，先用令牌换回资料与权限
        if (!userStore.userInfo.id) {
          await userStore.fetchUserInfo();
        }
        const dynamicRoutes = permissionStore.generateRoutes();
        dynamicRoutes.forEach((route: RouteRecordRaw) => router.addRoute(route));
        return { ...to, replace: true };
      } catch (error) {
        // 令牌失效已由请求层统一跳登录，这里不重复导航
        console.error("生成路由失败：", error);
        userStore.resetAllState();
        NProgress.done();
        return { path: "/login", query: { redirect: to.fullPath } };
      }
    }

    // 无权限或路径不存在：回到第一个可访问页面，避免重定向死循环
    if (to.matched.length === 0) {
      if (to.path === permissionStore.homePath) {
        return "/401";
      }
      return { path: permissionStore.homePath, replace: true };
    }

    const title = (to.params.title as string) || (to.query.title as string);
    if (title) to.meta.title = title;

    return true;
  });

  router.afterEach(() => {
    NProgress.done();
  });
}