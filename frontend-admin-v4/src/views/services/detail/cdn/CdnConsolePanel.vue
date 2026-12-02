<template>
  <div class="cdn-console">
    <el-card shadow="never" class="cdn-head">
      <div class="cdn-head__main">
        <div class="cdn-head__title">
          <span class="cdn-head__name">{{ displayName }}</span>
          <el-tag effect="plain" size="small">CDN</el-tag>
          <el-tag :type="statusTagType" effect="light" size="small">{{ statusText }}</el-tag>
        </div>
        <div class="cdn-head__meta">
          <span>{{ productText }}</span>
          <span v-if="detail.expires_at">到期 {{ detail.expires_at }}</span>
          <span v-if="detail.machine_category?.label">{{ detail.machine_category.label }}</span>
        </div>
      </div>
      <div class="cdn-head__actions">
        <el-button
          :loading="syncing"
          :disabled="!canSyncStatus"
          @click="syncStatus"
        >
          同步信息
        </el-button>
        <el-button @click="renewDialogVisible = true">续费</el-button>
        <el-button @click="nameDialogVisible = true">改名称</el-button>
        <el-button @click="remarkDialogVisible = true">编辑备注</el-button>
      </div>
      <!-- CDN 的管理动作（暂停/恢复/上游绑定/调价/上游开通/退款）与云主机同源，
           否则 CDN 会拿到一套错误的按钮显隐口径 -->
      <ConsoleAdminActions
        v-if="userId"
        class="cdn-head__admin-actions"
        :user-id="userId"
        :service-id="serviceId"
        :service="(service as unknown as Row)"
        @refresh="emit('refresh')"
      />
    </el-card>

    <el-alert
      v-if="detail.upstream?.remote_error"
      type="warning"
      :closable="false"
      show-icon
      :title="String(detail.upstream.remote_error)"
      class="cdn-alert"
    />

    <el-tabs v-model="activeTab" class="cdn-tabs">
      <el-tab-pane v-for="tabKey in tabKeys" :key="tabKey" :label="resolveCdnTabLabel(tabKey, areaLabels)" :name="tabKey">
        <CdnOverviewTab
          v-if="tabKey === 'overview'"
          :user-id="userId"
          :service-id="serviceId"
          :service="detail"
          :capabilities="capabilities"
          @refresh="emit('refresh')"
        />
        <PanelTab
          v-else-if="tabKey === 'panel'"
          :user-id="userId"
          :service-id="serviceId"
          :service="detail"
          :capabilities="capabilities"
        />
        <FinanceTab
          v-else-if="tabKey === 'finance'"
          :user-id="userId"
          :service-id="serviceId"
          :service="detail"
          :capabilities="capabilities"
          @refresh="emit('refresh')"
        />
        <AreaTab
          v-else
          :user-id="userId"
          :service-id="serviceId"
          :service="detail"
          :capabilities="capabilities"
          :module-key="tabKey"
          :label="resolveCdnTabLabel(tabKey, areaLabels)"
          @refresh="emit('refresh')"
        />
      </el-tab-pane>
    </el-tabs>

    <RenewDialog v-model="renewDialogVisible" :user-id="userId" :service-id="serviceId" @refresh="emit('refresh')" />
    <NameDialog
      v-model="nameDialogVisible"
      :user-id="userId"
      :service-id="serviceId"
      :detail="detail"
      @refresh="emit('refresh')"
    />
    <RemarkDialog
      v-model="remarkDialogVisible"
      :user-id="userId"
      :service-id="serviceId"
      :detail="detail"
      @refresh="emit('refresh')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { fieldValue } from "@/utils/format";
import { serviceApi } from "@/api/services";
import ConsoleAdminActions from "@/views/services/detail/components/ConsoleAdminActions.vue";
import PanelTab from "../console/tabs/PanelTab.vue";
import FinanceTab from "../console/tabs/FinanceTab.vue";
import AreaTab from "../console/tabs/AreaTab.vue";
import NameDialog from "../console/dialogs/NameDialog.vue";
import RemarkDialog from "../console/dialogs/RemarkDialog.vue";
import RenewDialog from "../console/dialogs/RenewDialog.vue";
import { normalizeConsoleDetail } from "../console/composables/useConsoleCore";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../console/types";
import CdnOverviewTab from "./tabs/CdnOverviewTab.vue";
import { CDN_BUILTIN_TABS, resolveCdnTabLabel } from "./registry";

type Row = Record<string, unknown>;

const syncing = ref(false);

/** 能回源上游才允许同步（与云主机头部同一口径） */
const canSyncStatus = computed(() => {
  const record = (props.service || {}) as Row;
  const actions = (record.actions || {}) as Row;
  const upstream = (record.upstream || {}) as Row;
  return Boolean(actions.refresh) || Boolean(actions.module_status) || Number(upstream.host_id || 0) > 0;
});

async function syncStatus(): Promise<void> {
  if (!props.userId || !props.serviceId) return;
  syncing.value = true;
  try {
    await serviceApi.remoteStatus(props.userId, props.serviceId);
    ElMessage.success("CDN 实例信息已同步");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    syncing.value = false;
  }
}

/**
 * CDN 实例控制台外壳。
 *
 * 实例详情与能力矩阵由父级（实例详情页）持有并通过 props 下传：
 * 面板本身不再重复请求详情，避免同屏两条拉取链路互相覆盖。
 */
const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const detail = computed(() => normalizeConsoleDetail(props.service || {}));
const activeTab = ref("overview");
const renewDialogVisible = ref(false);
const nameDialogVisible = ref(false);
const remarkDialogVisible = ref(false);

const areaLabels = computed<Record<string, string>>(() => {
  const labels: Record<string, string> = {};
  for (const area of props.capabilities?.areas || []) {
    const key = String(area?.key || "").trim();
    const name = String(area?.name || "").trim();
    if (key && name && name !== key) labels[key] = name;
  }
  return labels;
});

/** 内置三页 + 上游自定义区域；自定义区域没有 key 的一律丢弃 */
const tabKeys = computed(() => {
  const keys = [...CDN_BUILTIN_TABS];
  for (const area of props.capabilities?.areas || []) {
    const key = String(area?.key || "").trim();
    if (key && !keys.includes(key) && key !== "overview") keys.push(key);
  }
  return keys;
});

const displayName = computed(
  () =>
    detail.value.custom_service_name ||
    detail.value.name ||
    detail.value.product_display_name ||
    detail.value.domain ||
    `CDN #${detail.value.id || props.serviceId}`,
);

const productText = computed(
  () =>
    detail.value.product_display_name ||
    detail.value.combined_display_name ||
    detail.value.product?.display_name ||
    fieldValue(detail.value.product?.type_label),
);

const statusText = computed(() => {
  const label = String(detail.value.runtime?.power_label || detail.value.runtime?.description || "").trim();
  return label || fieldValue(detail.value.status);
});

const statusTagType = computed<"success" | "warning" | "danger" | "info">(() => {
  const text = statusText.value;
  if (/运行中|运行|正常|已开通|成功|完成/.test(text)) return "success";
  if (/处理中|同步中|创建中|执行中/.test(text)) return "warning";
  if (/失败|错误|异常|超时|欠费|锁定/.test(text)) return "danger";
  return "info";
});

// 换实例时回到总览：旧实例的 tab 在新实例上可能根本不存在
watch(
  () => props.serviceId,
  () => {
    activeTab.value = "overview";
  },
);

watch(tabKeys, (keys) => {
  if (!keys.includes(activeTab.value)) activeTab.value = "overview";
});
</script>

<style lang="scss" scoped>
.cdn-console {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cdn-head {
  :deep(.el-card__body) {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: flex-start;
    justify-content: space-between;
  }
}

.cdn-head__title {
  display: flex;
  gap: 8px;
  align-items: center;
}

.cdn-head__name {
  font-size: 16px;
  font-weight: 600;
}

.cdn-head__meta {
  display: flex;
  gap: 14px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.cdn-head__actions {
  display: flex;
  gap: 8px;
}

.cdn-alert {
  margin-bottom: 4px;
}

.cdn-tabs :deep(.el-tabs__header) {
  margin-bottom: 12px;
}
</style>
