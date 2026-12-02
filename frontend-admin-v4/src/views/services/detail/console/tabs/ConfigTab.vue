<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="tab-head">
          <span class="tab-head__title">规格清单</span>
          <el-button v-if="canChangeHostConfig" size="small" @click="hostConfigVisible = true">改配</el-button>
        </div>
      </template>

      <el-descriptions v-if="specRows.length" :column="3" border>
        <el-descriptions-item v-for="item in specRows" :key="item.key" :label="item.label">
          {{ item.value }}
        </el-descriptions-item>
      </el-descriptions>
      <el-empty v-else description="上游尚未回传规格项，配置详情以上游面板为准" :image-size="80" />
    </el-card>

    <el-card shadow="never">
      <template #header><span class="tab-head__title">连接配置</span></template>
      <el-descriptions :column="3" border>
        <el-descriptions-item label="主机名">{{ fieldValue(detail.connection?.hostname || detail.domain) }}</el-descriptions-item>
        <el-descriptions-item label="端口">{{ Number(detail.connection?.port || 0) || "--" }}</el-descriptions-item>
        <el-descriptions-item label="用户名">{{ fieldValue(detail.connection?.username) }}</el-descriptions-item>
        <el-descriptions-item label="内网 IP">{{ fieldValue(detail.connection?.internal_ip) }}</el-descriptions-item>
        <el-descriptions-item label="公网 IP">
          {{ primaryValues.length ? primaryValues.join(" / ") : "--" }}
        </el-descriptions-item>
        <el-descriptions-item label="NAT 远程地址">
          {{ fieldValue(detail.connection?.nat_remote_address || detail.connection?.nat_remote_host) }}
        </el-descriptions-item>
      </el-descriptions>
    </el-card>

    <el-card shadow="never">
      <template #header><span class="tab-head__title">运行信息</span></template>
      <el-descriptions :column="3" border>
        <el-descriptions-item label="运行状态">
          {{ fieldValue(detail.runtime?.power_label || detail.runtime?.description) }}
        </el-descriptions-item>
        <el-descriptions-item label="机器分类">{{ fieldValue(detail.machine_category?.label) }}</el-descriptions-item>
        <el-descriptions-item label="控制台模板">{{ fieldValue(detail.console_template || detail.console_mode) }}</el-descriptions-item>
        <el-descriptions-item label="上游主机 ID">{{ fieldValue(detail.upstream?.host_id) }}</el-descriptions-item>
        <el-descriptions-item label="上游状态">{{ fieldValue(detail.upstream?.status) }}</el-descriptions-item>
        <el-descriptions-item label="最后更新">{{ fieldValue(detail.updated_at) }}</el-descriptions-item>
      </el-descriptions>
      <el-alert
        v-if="detail.upstream?.remote_error"
        class="mt-12"
        type="warning"
        :closable="false"
        show-icon
        :title="String(detail.upstream.remote_error)"
      />
    </el-card>

    <HostConfigDialog
      v-model="hostConfigVisible"
      :user-id="userId"
      :service-id="serviceId"
      @refresh="emit('refresh')"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { fieldValue } from "@/utils/format";
import HostConfigDialog from "../dialogs/HostConfigDialog.vue";
import { normalizeConsoleDetail, normalizeConnectionValues } from "../composables/useConsoleCore";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const serviceId = computed(() => Number(props.serviceId || 0));
const detail = computed(() => normalizeConsoleDetail(props.service || {}));

const hostConfigVisible = ref(false);

/**
 * 改配入口的显隐沿用 v3「能对上游下控制指令」这一档判定：
 * 后端 actions.reinstall 就是 canExecuteConsoleActions（可控上游 + 状态允许 + 运行态正常，
 * 面板型产品一律 false），改配同样只在服务可控上游时才有意义。
 */
const canChangeHostConfig = computed(() => Boolean(detail.value.actions?.reinstall));

const specRows = computed(() => {
  const specs = Array.isArray(detail.value.specs) ? detail.value.specs : [];
  return specs
    .map((item, index) => ({
      key: String(item.key || item.label || item.name || index),
      label: String(item.label || item.name || item.key || "-"),
      value: String(item.value ?? "-"),
    }))
    .filter((item) => item.value !== "" && item.value !== "-");
});

const primaryValues = computed(() => {
  const connection = detail.value.connection || {};
  return normalizeConnectionValues([
    connection.dedicated_ip,
    detail.value.upstream?.dedicated_ip,
    connection.assigned_ips,
  ]);
});
</script>

<style lang="scss" scoped>
.console-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tab-head__title {
  font-size: 14px;
  font-weight: 600;
}

.mt-12 {
  margin-top: 12px;
}
</style>
