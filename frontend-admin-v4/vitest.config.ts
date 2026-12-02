import { fileURLToPath, URL } from "node:url";

import vue from "@vitejs/plugin-vue";
import AutoImport from "unplugin-auto-import/vite";
import { ElementPlusResolver } from "unplugin-vue-components/resolvers";
import Components from "unplugin-vue-components/vite";
import { defineConfig } from "vitest/config";

/**
 * 单测只跑"错了会出事"的纯逻辑：分页收敛、设置 payload/校验、列表竞态、权限码、请求层。
 * 这里复用主 vite 配置里的自动导入，否则 defineStore / useStorage / ElMessage 这些
 * 全局标识符在测试环境里不存在，模块一加载就 ReferenceError。
 */
export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      imports: ["vue", "@vueuse/core", "pinia", "vue-router", "vue-i18n"],
      resolvers: [ElementPlusResolver({ importStyle: false })],
      vueTemplate: true,
      dts: false,
    }),
    Components({
      resolvers: [ElementPlusResolver({ importStyle: false })],
      dirs: ["src/components"],
      dts: false,
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.spec.ts"],
  },
});
