<template>
  <div class="page-container">
    <div class="page-toolbar">
      <div class="page-toolbar__left">
        <div class="page-head-inline">
          <span class="page-header__title">订单详情</span>
          <span v-if="head.orderNo" class="page-head-inline__meta">
            订单号 {{ fieldValue(head.orderNo) }}
          </span>
          <template v-if="head.serviceId && head.serviceId !== '-'">
            <span class="page-head-inline__meta">
              <span class="page-head-inline__sep">·</span>
              实例 {{ head.serviceId }}
            </span>
          </template>
        </div>
      </div>
      <div class="page-toolbar__right">
        <el-tag v-if="head.statusLabel" :type="head.statusType as TagType" effect="light">
          {{ head.statusLabel }}
        </el-tag>
        <el-button :icon="Refresh" @click="panelRef?.reload()">刷新</el-button>
        <el-button :icon="Back" @click="goBack">返回列表</el-button>
      </div>
    </div>

    <OrderDetailPanel ref="panelRef" :order-id="orderId" @loaded="(payload) => (head = payload)" />
  </div>
</template>

<script setup lang="ts">
import { Back, Refresh } from "@element-plus/icons-vue";
import { useRoute, useRouter } from "vue-router";
import OrderDetailPanel from "./components/OrderDetailPanel.vue";
import { fieldValue } from "@/utils/format";

type TagType = "primary" | "success" | "warning" | "danger" | "info";

const route = useRoute();
const router = useRouter();
const orderId = computed(() => String(route.params.id));
const panelRef = ref<InstanceType<typeof OrderDetailPanel>>();
const head = ref({
  orderNo: "",
  statusLabel: "",
  statusType: "primary" as TagType,
  serviceId: "",
});

function goBack() {
  router.push("/admin/finance/orders");
}
</script>

<style lang="scss" scoped>
.page-header__sep {
  margin: 0 6px;
  color: var(--el-text-color-placeholder);
}
</style>
