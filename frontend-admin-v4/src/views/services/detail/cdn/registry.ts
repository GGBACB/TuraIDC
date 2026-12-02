/**
 * CDN 控制台 · tab 元信息。
 *
 * 与通用控制台刻意分开：CDN 没有 CPU / 内存 / 系统盘，没有开关机、安全组、VNC，
 * 也没有操作系统概念。沿用通用注册表会让这些入口先出现再被裁剪，属于「先给再收」。
 *
 * 保留的四类入口：
 *   overview  CDN 总览（流量、加速区域、防护能力）
 *   panel     套餐与面板（产品规格分组 + 面板入口）
 *   finance   财务日志
 *   自定义区域（如天理云的「面板信息」）按 key 动态插入，走 iframe
 */

export interface CdnTabMeta {
  key: string;
  label: string;
}

const CDN_TAB_LABELS: Record<string, string> = {
  overview: "CDN 总览",
  panel: "套餐与面板",
  finance: "财务日志",
};

/** 内置 tab 顺序；自定义区域按上游下发顺序插在 panel 之后 */
export const CDN_BUILTIN_TABS = ["overview", "panel", "finance"];

export function resolveCdnTabLabel(key: string, areaLabels: Record<string, string> = {}): string {
  return areaLabels[key] || CDN_TAB_LABELS[key] || key;
}

export function isCdnBuiltinTab(key: string): boolean {
  return CDN_BUILTIN_TABS.includes(key);
}
