import { vi } from "vitest";

/**
 * 项目用 unplugin-auto-import 注入 ElMessage 等全局，单测里手工补一份，
 * 否则 request.ts / 页面逻辑一调提示就 ReferenceError。
 */
const message = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };

Object.assign(globalThis, {
  ElMessage: message,
  ElMessageBox: { confirm: vi.fn(), alert: vi.fn() },
  ElNotification: vi.fn(),
  // vite define 注入的构建信息，src/settings.ts 顶层会读它
  __APP_INFO__: { pkg: { name: "turaidc-admin-v4", version: "0.1.0" }, lastBuildTime: "test" },
});

// jsdom 没有 matchMedia，Element Plus 的响应式组件会用到
if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}
