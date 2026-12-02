import { ElMessage } from "element-plus";
import type {
  ConsoleMachineCategory,
  ConsoleServiceDetail,
  ServiceConsoleCapabilities,
  ServiceSpecItem,
} from "../types";

type ConsoleDetailPatch = Partial<ConsoleServiceDetail>;

export const DEFAULT_TAB = "overview";
export const CLOUD_TABS = ["overview", "monitor", "security", "logs", "finance", "vnc"];
export const NAT_TABS = ["overview", "monitor", "security", "nat", "logs", "finance", "vnc"];
/**
 * 面板型产品（CDN / 虚拟主机）的基础 tab：控制能力全部来自上游自定义区域，
 * 不具备云服务器的监控/安全组/VNC，因此兜底时不套用云主机集合。
 */
export const PANEL_TABS = ["overview", "panel", "finance"];
const PANEL_CATEGORY_KEYS = new Set(["cdn", "web_hosting"]);
/** 虚拟主机：后台「控制台面板」可选值与兜底识别的机器分类 / 产品类型 */
const VIRTUAL_HOST_TEMPLATE_KEYS = new Set(["virtualhost", "virtual_host", "web_hosting", "hosting"]);
/** 内置控制台 tab 展示顺序（自定义区域插入到 overview 之后） */
export const BUILTIN_TABS_ORDER = ["overview", "panel", "monitor", "security", "nat", "logs", "finance", "vnc"];
export const VNC_CREDENTIAL_STORAGE_PREFIX = ["tura", "vnc", "credential", ""].join(":");

export function emptyDetail(): ConsoleServiceDetail {
  return {
    id: 0,
    name: "",
    custom_service_name: "",
    combined_display_name: "",
    product_display_name: "",
    remark: "",
    domain: "",
    status: 0,
    status_tone: "info",
    billing_cycle: "",
    billing_cycle_label: "",
    amount: "0.00",
    expires_at: "",
    created_at: "",
    auto_renew: 0,
    console_template: "",
    console_mode: "",
    can_manage: false,
    machine_category: { key: "", label: "" },
    product: { id: 0, name: "", type: "", type_label: "", display_name: "", catalog_type: "" },
    invoice: { id: 0, invoice_no: "", order_no: "", status: 0 },
    upstream: { provider_key: "", host_id: 0, status: "", remote_error: "", os: "", dedicated_ip: "" },
    runtime: { power_state: "", power_label: "", description: "" },
    traffic: {
      usage: "0",
      limit: 0,
      remaining: "",
      usage_label: "0G",
      limit_label: "不限",
      remaining_label: "不限",
      usage_percent: null,
      limited: false,
      button_text: "购买流量包",
      purchase_enabled: false,
    },
    connection: {
      hostname: "",
      username: "",
      has_password: false,
      port: 0,
      dedicated_ip: "",
      internal_ip: "",
      assigned_ips: [],
      nat_remote_address: "",
      nat_remote_host: "",
      nat_remote_port: 0,
    },
    specs: [],
    actions: {
      refresh: true,
      power: false,
      module_status: false,
      password_reset: false,
      reinstall: false,
      rescue: false,
      traffic_package: false,
      available: [],
    },
    _sync: null,
  };
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function normalizeMachineCategory(value: unknown): ConsoleMachineCategory {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const source = value as ConsoleMachineCategory;
    return { key: String(source.key || "").trim(), label: String(source.label || "").trim() };
  }
  return { key: "", label: String(value || "").trim() };
}

export function normalizeConsoleDetail(payload: ConsoleDetailPatch = {}): ConsoleServiceDetail {
  const base = emptyDetail();
  const { status_label: _statusLabel, ...detailPayload } = payload as ConsoleDetailPatch & { status_label?: unknown };

  return {
    ...base,
    ...detailPayload,
    machine_category: normalizeMachineCategory(payload.machine_category),
    product: { ...base.product, ...(payload.product || {}) },
    invoice: { ...base.invoice, ...toRecord(payload.invoice) },
    upstream: { ...base.upstream, ...toRecord(payload.upstream) },
    runtime: { ...base.runtime, ...(payload.runtime || {}) },
    traffic: { ...base.traffic, ...(payload.traffic || {}) },
    connection: { ...base.connection, ...(payload.connection || {}) },
    actions: { ...base.actions, ...(payload.actions || {}) },
    specs: Array.isArray(payload.specs) ? (payload.specs as ServiceSpecItem[]) : [],
  };
}

export function mergeConsoleDetail(
  current: ConsoleServiceDetail,
  patch: ConsoleDetailPatch = {},
): ConsoleServiceDetail {
  return normalizeConsoleDetail({
    ...current,
    ...patch,
    product: { ...(current.product || {}), ...(patch.product || {}) },
    invoice: { ...(current.invoice || {}), ...(patch.invoice || {}) },
    upstream: { ...(current.upstream || {}), ...(patch.upstream || {}) },
    runtime: { ...(current.runtime || {}), ...(patch.runtime || {}) },
    traffic: { ...(current.traffic || {}), ...(patch.traffic || {}) },
    connection: { ...(current.connection || {}), ...(patch.connection || {}) },
    actions: { ...(current.actions || {}), ...(patch.actions || {}) },
  });
}

export function normalizeToken(value: unknown): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

export function resolveErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message.trim() || fallback;
  }
  return fallback;
}

/**
 * 上游回源过慢的判定。
 *
 * v4 的 request 把 axios 超时统一成「网络连接失败」，没有单独的错误类型，
 * 所以这里同时看 HTTP 504 与错误码 / 文案里的超时特征，避免把「后台仍在同步」
 * 误报成红色失败。
 */
export function isSlowResponseError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const source = error as { status?: number; code?: number | string; message?: string };
  if (source.status === 504 || source.status === 408) return true;
  const text = `${String(source.code || "")} ${String(source.message || "")}`;
  return /timeout|timedout|ETIMEDOUT|ECONNABORTED|超时/i.test(text);
}

export function isNatConsole(detail: ConsoleServiceDetail): boolean {
  const consoleTemplate = String(detail.console_template || detail.product?.console_template || "")
    .trim()
    .toLowerCase();

  return consoleTemplate === "port_mapping";
}

/**
 * 是否走 CDN 专用控制台。
 *
 * 由产品配置的「控制台面板」= cdn 决定（运营在产品编辑页切换）；
 * 未配置（历史数据）时按产品类型兜底，避免漏配又落回一屏云主机字段。
 */
export function isCdnConsole(detail: ConsoleServiceDetail): boolean {
  const consoleTemplate = String(detail.console_template || detail.product?.console_template || "")
    .trim()
    .toLowerCase();
  if (consoleTemplate === "cdn") return true;
  // 虚拟主机已明确不是 CDN，直接短路，避免再按分类/类型兜底时误判成 CDN
  if (
    consoleTemplate === "compute" ||
    consoleTemplate === "port_mapping" ||
    VIRTUAL_HOST_TEMPLATE_KEYS.has(consoleTemplate)
  ) {
    return false;
  }

  const categoryKey = String(detail.machine_category?.key || "")
    .trim()
    .toLowerCase();
  if (categoryKey === "cdn") return true;

  const productType = String(
    (detail as { product_type?: string }).product_type || (detail.product as { type?: string } | undefined)?.type || "",
  )
    .trim()
    .toLowerCase();

  return productType === "cdn";
}

export function isVirtualHostConsole(detail: ConsoleServiceDetail): boolean {
  const consoleTemplate = String(detail.console_template || detail.product?.console_template || "")
    .trim()
    .toLowerCase();
  if (VIRTUAL_HOST_TEMPLATE_KEYS.has(consoleTemplate)) return true;
  if (consoleTemplate === "cdn" || consoleTemplate === "compute" || consoleTemplate === "port_mapping") {
    return false;
  }

  const categoryKey = String(detail.machine_category?.key || "")
    .trim()
    .toLowerCase();
  if (VIRTUAL_HOST_TEMPLATE_KEYS.has(categoryKey)) return true;

  const productType = String(
    (detail as { product_type?: string }).product_type || (detail.product as { type?: string } | undefined)?.type || "",
  )
    .trim()
    .toLowerCase();

  return VIRTUAL_HOST_TEMPLATE_KEYS.has(productType);
}

export interface ResolvedConsoleTabs {
  keys: string[];
  /** 自定义区域 tab 的中文名（key -> name），供页签标题展示 */
  areaLabels: Record<string, string>;
}

export function isPanelConsole(detail: ConsoleServiceDetail): boolean {
  if (isCdnConsole(detail)) return true;
  // 虚拟主机同理：没有 CPU / 内存，也没有电源、开关机、重装、安全组、VNC。
  // 判定放在兜底之前，因为后台商品可能仍带着云主机的 product_type / machine_category，
  // 但 console_template=virtualhost 已经是运营明确选择的控制台类别。
  if (isVirtualHostConsole(detail)) return true;

  const categoryKey = String(detail.machine_category?.key || "")
    .trim()
    .toLowerCase();
  if (PANEL_CATEGORY_KEYS.has(categoryKey)) return true;

  const productType = String(
    (detail as { product_type?: string }).product_type || (detail.product as { type?: string } | undefined)?.type || "",
  )
    .trim()
    .toLowerCase();

  return PANEL_CATEGORY_KEYS.has(productType);
}

/**
 * 依据上游能力下发结果组装可用 tab。
 *
 * - 上游为「智简魔方类」（supported && fetchable）时动态组装：
 *   overview -> 自定义区域(areas) -> 内置能力 tab（monitor/nat 按能力裁剪）；
 * - 面板型产品（CDN / 虚拟主机）不具备云服务器的监控/安全组/VNC 能力，
 *   动态与兜底路径都只保留 overview + finance，其余入口由自定义区域承载；
 * - 其余场景回退到原有 NAT / 云服务器静态集合，保证非自定义产品行为不变。
 */
export function resolveAvailableTabs(
  detail: ConsoleServiceDetail,
  capabilities?: ServiceConsoleCapabilities | null,
): ResolvedConsoleTabs {
  const panelConsole = isPanelConsole(detail);
  const dynamicReady = Boolean(capabilities?.supported && capabilities?.fetchable);

  if (!dynamicReady) {
    const fallbackKeys = panelConsole ? PANEL_TABS : isNatConsole(detail) ? NAT_TABS : CLOUD_TABS;
    return { keys: [...fallbackKeys], areaLabels: {} };
  }

  const keys: string[] = ["overview"];
  const seen = new Set<string>(keys);
  const areaLabels: Record<string, string> = {};

  const areas = Array.isArray(capabilities?.areas) ? capabilities.areas : [];
  for (const area of areas) {
    const key = String(area?.key || "").trim();
    const name = String(area?.name || "").trim();
    if (!key || key === "overview" || seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
    if (name && name !== key) areaLabels[key] = name;
  }

  const natSupported = capabilities?.nat_supported === true;

  for (const key of BUILTIN_TABS_ORDER) {
    if (key === "overview" || seen.has(key)) continue;
    // 面板型产品没有监控/安全组/VNC/操作日志能力，只保留产品配置与账单
    if (panelConsole && key !== "panel" && key !== "finance") continue;
    if (key === "nat" && !natSupported) continue;
    seen.add(key);
    keys.push(key);
  }

  return { keys, areaLabels };
}

/** 规格命中：别名与 key/label 双向包含，空白 key 先剔除（否则 token.includes('') 恒真） */
export function findSpecValue(specs: ServiceSpecItem[] | undefined, aliases: string[], fallback = "--"): string {
  const list = Array.isArray(specs) ? specs : [];
  for (const alias of aliases) {
    const token = normalizeToken(alias);
    if (!token) continue;
    const matched = list.find((spec) => {
      const keys = [spec.key, spec.label, spec.name].map(normalizeToken);
      return keys.some((item) => item !== "" && (item.includes(token) || token.includes(item)));
    });
    const value = String(matched?.value ?? "").trim();
    if (value) return value;
  }
  return fallback;
}

/** 连接信息里的地址可能混着逗号/空格分隔的多个值，这里统一拆开去重 */
export function normalizeConnectionValues(values: unknown[]): string[] {
  const normalized: string[] = [];

  for (const value of values) {
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      const candidates = String(item || "").split(/[\s,，;；、]+/);
      for (const candidate of candidates) {
        const text = candidate.trim();
        if (text !== "" && text !== "--" && !normalized.includes(text)) {
          normalized.push(text);
        }
      }
    }
  }

  return normalized;
}

export function formatCount(count: number): string {
  return `${count} 个`;
}

/** 复制到剪贴板：不支持 Clipboard API 时回落到临时 textarea，失败给中文提示 */
export async function copyText(value: unknown): Promise<boolean> {
  const text = String(value ?? "");
  if (!text) return false;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      ElMessage.success("内容已复制");
      return true;
    }
  } catch {
    // 非安全上下文（http / 无权限）会抛错，继续走兜底
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (copied) {
      ElMessage.success("内容已复制");
      return true;
    }
  } catch {
    // 兜底下也失败，落到统一失败提示
  }

  ElMessage.warning("当前浏览器不支持自动复制，请手动复制");
  return false;
}

/** 面板密码打码：保留首尾各 2 位，长度不足全打码 */
export function maskPassword(value: string): string {
  if (value.length <= 4) return "*".repeat(value.length);
  return `${value.slice(0, 2)}${"*".repeat(Math.max(value.length - 4, 6))}${value.slice(-2)}`;
}
