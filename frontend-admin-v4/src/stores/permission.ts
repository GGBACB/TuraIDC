import type { RouteRecordRaw } from "vue-router";
import router, { constantRoutes, Layout } from "@/router";
import { resolveComponent } from "@/router/views";
import { adminRoutes, type AdminRouteItem } from "@/router/routes";
import { store } from "@/stores";
import { hasFeature, hasPerm } from "@/utils/permission";

/**
 * 按权限与插件开关生成动态路由
 *
 * 数据源是本地静态路由表（图拉后端没有菜单表），不再请求 `menus/routes`。
 */
export const usePermissionStore = defineStore("permission", () => {
  const routes = ref<RouteRecordRaw[]>([...constantRoutes]);
  const mixLayoutSideMenus = ref<RouteRecordRaw[]>([]);
  const isRouteGenerated = ref(false);
  /** 无权限回退的落地页：第一个可访问的叶子页 */
  const homePath = ref("/dashboard");

  function filterItems(items: AdminRouteItem[]): AdminRouteItem[] {
    return items
      .filter((item) => {
        if (item.meta.requiresFeature && !hasFeature(item.meta.requiresFeature)) return false;
        if (item.children?.length) return true;
        return !item.meta.permission || hasPerm(item.meta.permission);
      })
      .map((item) =>
        item.children?.length
          ? { ...item, children: filterItems(item.children).sort(byOrderNo) }
          : item,
      )
      .filter((item) => !item.children || item.children.length > 0)
      .sort(byOrderNo);
  }

  function resolveHomePath(items: AdminRouteItem[], parentPath = ""): string {
    for (const item of items) {
      const fullPath = joinPath(parentPath, item.path);
      if (item.children?.length) {
        const childHome = resolveHomePath(item.children, fullPath);
        if (childHome) return childHome;
        continue;
      }
      if (item.meta.hidden) continue;
      return fullPath;
    }
    return "";
  }

  function generateRouteRecords(): RouteRecordRaw[] {
    const accessible = filterItems(adminRoutes);
    homePath.value = resolveHomePath(accessible) || "/401";

    const records = accessible.map(buildTopLevelRoute);
    routes.value = [...constantRoutes, ...records];
    isRouteGenerated.value = true;
    return records;
  }

  /** 设置混合布局左侧菜单 */
  const setMixLayoutSideMenus = (parentPath: string) => {
    const parentMenu = routes.value.find((item) => item.path === parentPath);
    mixLayoutSideMenus.value = parentMenu?.children || [];
  };

  /** 移除动态路由，静态路由保留 */
  const resetRouter = () => {
    const constantNames = new Set(constantRoutes.map((route) => route.name).filter(Boolean));
    routes.value.forEach((route) => {
      if (route.name && !constantNames.has(route.name)) {
        router.removeRoute(route.name);
      }
    });
    routes.value = [...constantRoutes];
    mixLayoutSideMenus.value = [];
    isRouteGenerated.value = false;
    homePath.value = "/dashboard";
  };

  return {
    routes,
    mixLayoutSideMenus,
    isRouteGenerated,
    homePath,
    generateRoutes: generateRouteRecords,
    setMixLayoutSideMenus,
    resetRouter,
  };
});

function joinPath(parentPath: string, path: string): string {
  if (!path) return parentPath || "/";
  if (path.startsWith("/")) return path;
  return `${parentPath.replace(/\/+$/, "")}/${path}`;
}

/** 菜单顺序只认 meta.orderNo（缺省者沉到末尾，sort 是稳定的，声明序保持不变） */
function byOrderNo(a: AdminRouteItem, b: AdminRouteItem): number {
  const ao = Number(a.meta.orderNo ?? Number.MAX_SAFE_INTEGER);
  const bo = Number(b.meta.orderNo ?? Number.MAX_SAFE_INTEGER);
  return ao - bo;
}

/**
 * 顶层统一套 Layout：分组作容器，页面下沉为 path 为空的子路由
 */
function buildTopLevelRoute(item: AdminRouteItem): RouteRecordRaw {
  if (item.children?.length) {
    return {
      path: item.path,
      name: item.name,
      component: Layout,
      meta: { ...item.meta },
      redirect: item.redirect || resolveHomePathUnsafe(item.children, item.path),
      children: buildChildRoutes(item.children, item.path),
    };
  }

  return {
    path: item.path,
    name: item.name,
    component: Layout,
    meta: { hidden: item.meta.hidden },
    children: [
      {
        path: "",
        name: `${item.name}Page`,
        component: resolveComponent(item.component),
        meta: { ...item.meta },
      },
    ],
  };
}

function buildChildRoutes(items: AdminRouteItem[], basePath: string): RouteRecordRaw[] {
  return items.map((item) => {
    const fullPath = joinPath(basePath, item.path);

    if (item.children?.length) {
      return {
        path: item.path,
        meta: { ...item.meta },
        redirect: item.redirect || resolveHomePathUnsafe(item.children, fullPath),
        children: buildChildRoutes(item.children, fullPath),
      };
    }

    return {
      path: item.path,
      name: item.name,
      component: resolveComponent(item.component),
      meta: { ...item.meta },
    };
  });
}

/** 分组默认跳转：第一个非隐藏子页 */
function resolveHomePathUnsafe(items: AdminRouteItem[], basePath: string): string | undefined {
  const first = items.find((item) => !item.meta.hidden && !item.children?.length);
  return first ? joinPath(basePath, first.path) : undefined;
}

export function usePermissionStoreHook() {
  return usePermissionStore(store);
}