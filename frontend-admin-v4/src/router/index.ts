import type { App } from "vue";
import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";

/**
 * 布局组件，供各路由复用（懒加载）
 */
export const Layout = () => import("@/layouts/index.vue");

/**
 * 静态路由：登录、错误页、首页容器
 */
export const constantRoutes: RouteRecordRaw[] = [
  {
    path: "/redirect",
    component: Layout,
    meta: { hidden: true },
    children: [
      {
        path: "/redirect/:path(.*)",
        component: () => import("@/views/internal/redirect.vue"),
      },
    ],
  },
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/login/index.vue"),
    meta: { hidden: true },
  },
  {
    path: "/401",
    name: "Unauthorized",
    component: () => import("@/views/internal/error/401.vue"),
    meta: { hidden: true },
  },
  {
    path: "/403",
    name: "Forbidden",
    component: () => import("@/views/internal/error/403.vue"),
    meta: { hidden: true },
  },
  {
    path: "/404",
    name: "NotFound",
    component: () => import("@/views/internal/error/404.vue"),
    meta: { hidden: true },
  },
  {
    path: "/500",
    name: "ServerError",
    component: () => import("@/views/internal/error/500.vue"),
    meta: { hidden: true },
  },
  {
    // 根路径只作跳转壳，落地页由守卫按权限决定
    path: "/",
    name: "Root",
    redirect: "/dashboard",
    meta: { hidden: true },
  },
];

const router = createRouter({
  // 子路径部署时需要 history 前缀；hash 无法与 nginx 子路径配合使用
  history: createWebHistory(import.meta.env.VITE_BASE_URL || "/"),
  routes: constantRoutes,
  scrollBehavior: () => ({ left: 0, top: 0 }),
});

export function setupRouter(app: App<Element>) {
  app.use(router);
}

export default router;