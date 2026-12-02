// 视图组件注册表：静态路由按 `component` 字符串解析到实际页面

/** 全部视图模块，键形如 /src/views/orders/index.vue */
const viewModules = import.meta.glob("/src/views/**/*.vue");

const VIEW_PREFIX = "/src/views/";
const FALLBACK = "internal/error/404";

/**
 * 规整组件路径：去首尾空白、开头斜杠与 .vue 后缀
 */
export function normalizeViewPath(componentPath: string): string {
  return componentPath
    .trim()
    .replace(/^\/+/, "")
    .replace(/\.vue$/i, "");
}

/**
 * 解析组件：支持 `orders/index` 与 `orders` 两种写法，未命中回退 404
 */
export function resolveComponent(componentPath?: string) {
  if (!componentPath) return viewModules[`${VIEW_PREFIX}${FALLBACK}.vue`];

  const path = normalizeViewPath(componentPath);
  return (
    viewModules[`${VIEW_PREFIX}${path}.vue`] ||
    viewModules[`${VIEW_PREFIX}${path}/index.vue`] ||
    viewModules[`${VIEW_PREFIX}${FALLBACK}.vue`]
  );
}