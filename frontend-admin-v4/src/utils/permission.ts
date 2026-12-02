import { useUserStoreHook } from "@/stores/user";

/**
 * 权限判断（图拉 `user.list` 风格权限码）
 *
 * `*` 为超级管理员，命中即放行；数组按「任一命中」处理。
 */
export function hasPerm(value: string | string[]): boolean {
  const { permissions } = useUserStoreHook();
  if (permissions.includes("*")) return true;

  const required = Array.isArray(value) ? value : [value];
  if (required.includes("*")) return true;
  return required.some((permission) => permissions.includes(permission));
}

/**
 * 插件门控：未启用（或未知）的插件对应菜单整体隐藏
 */
export function hasFeature(feature?: string): boolean {
  if (!feature) return true;
  return useUserStoreHook().features[feature] === true;
}