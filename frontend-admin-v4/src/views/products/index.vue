<template>
  <div class="products-page">
    <ProductCatalog v-if="activeTab === 'catalog'" />
    <TrafficPackages v-else-if="activeTab === 'traffic-packages'" />
    <Suppliers v-else />
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from "vue";
import { useRoute } from "vue-router";

defineOptions({ name: "AdminProducts" });

const ProductCatalog = defineAsyncComponent(() => import("./components/ProductCatalog.vue"));
const TrafficPackages = defineAsyncComponent(() => import("./components/TrafficPackages.vue"));
const Suppliers = defineAsyncComponent(() => import("./components/Suppliers.vue"));

const route = useRoute();

// 三条路由共用本组件（v4 routes.ts 已登记），tab 只能由 path 决定
const TAB_BY_PATH: Record<string, "catalog" | "traffic-packages" | "suppliers"> = {
  "/admin/products/list": "catalog",
  "/admin/products/traffic-packages": "traffic-packages",
  "/admin/products/suppliers": "suppliers",
};

const activeTab = computed(() => TAB_BY_PATH[route.path] ?? "catalog");
</script>

<style lang="scss" scoped>
.products-page {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
}
</style>
