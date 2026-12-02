import { ElMessage } from "element-plus";
import { ref } from "vue";
import type { Ref } from "vue";
import type { ServiceVncCredentials } from "../types";
import { createServiceConsoleApi } from "./adminServiceApi";
import { resolveErrorMessage, VNC_CREDENTIAL_STORAGE_PREFIX } from "./useConsoleCore";

export interface UseConsoleVncOptions {
  userId: number | string;
  serviceId: Ref<number>;
}

export function useConsoleVnc(options: UseConsoleVncOptions) {
  const { userId, serviceId } = options;

  const clientApi = createServiceConsoleApi(userId);

  const vncUrl = ref("");
  const vncLoading = ref(false);

  function decorateVncUrl(rawUrl: unknown): string {
    const url = String(rawUrl || "").trim();
    if (!url) return "";
    try {
      const target = new URL(url, window.location.origin);
      target.searchParams.set("service_id", String(serviceId.value));
      return target.toString();
    } catch {
      return url;
    }
  }

  function extractVncLaunchToken(rawUrl: unknown): string {
    try {
      return new URL(String(rawUrl || ""), window.location.origin).searchParams.get("token") || "";
    } catch {
      return "";
    }
  }

  function normalizeVncCredentials(payload: unknown): ServiceVncCredentials | null {
    if (!payload || typeof payload !== "object") return null;
    const source = payload as ServiceVncCredentials;
    const credentials: Record<string, string> = {};
    const username = String(source.username || "").trim();
    const target = String(source.target || "").trim();
    const password = String(source.password || "").trim();

    if (username) {
      credentials.username = String(source.username || "").trim();
    }
    if (target) credentials.target = target;
    if (password) {
      credentials.password = String(source.password || "").trim();
    }

    return Object.keys(credentials).length > 0 ? credentials : null;
  }

  function storeVncCredentialsForUrl(rawUrl: string, payload: unknown, targetWindow: Window | null = window) {
    const token = extractVncLaunchToken(rawUrl);
    const credentials = normalizeVncCredentials(payload);
    if (!token || !credentials) return;

    try {
      targetWindow?.sessionStorage?.setItem?.(
        `${VNC_CREDENTIAL_STORAGE_PREFIX}${token}`,
        JSON.stringify({ ...credentials, service_id: serviceId.value, saved_at: Date.now() }),
      );
    } catch {
      // sessionStorage 在受限窗口/跨源窗口里不可用，凭据交回页面本身使用即可
    }
  }

  async function requestVncUrl(targetWindow: Window | null = null): Promise<string> {
    const res = await clientApi.serviceVnc(serviceId.value);
    const url = String(res.data?.url || "").trim();
    if (!url) throw new Error("未获取到可用的 VNC 地址");
    const decoratedUrl = decorateVncUrl(url);
    const credentials = (res.data || {}).vnc_credentials;
    storeVncCredentialsForUrl(decoratedUrl, credentials);
    if (targetWindow) storeVncCredentialsForUrl(decoratedUrl, credentials, targetWindow);
    return decoratedUrl;
  }

  async function handleOpenVnc(mode: "embed" | "window" = "embed") {
    const popup = mode === "window" ? window.open("about:blank", "_blank") : null;
    if (mode === "window" && !popup) {
      ElMessage.warning("浏览器已拦截新窗口，请允许弹窗后重试");
      return;
    }

    if (popup) {
      popup.opener = null;
    }

    vncLoading.value = true;
    try {
      const url = await requestVncUrl(popup);
      if (mode === "window" && popup) {
        popup.location.replace(url);
        ElMessage.success("VNC 新窗口已打开");
      } else {
        vncUrl.value = url;
        ElMessage.success("VNC 控制台已载入");
      }
    } catch (error: unknown) {
      if (popup) popup.close();
      ElMessage.error(resolveErrorMessage(error, "获取 VNC 地址失败"));
    } finally {
      vncLoading.value = false;
    }
  }

  return {
    vncUrl,
    vncLoading,
    handleOpenVnc,
  };
}
