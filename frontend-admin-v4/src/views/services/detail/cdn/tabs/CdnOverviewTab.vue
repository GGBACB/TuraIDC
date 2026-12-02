<template>
  <section class="cdn-overview">
    <el-card v-if="trafficVisible" shadow="never">
      <template #header>
        <div class="card-head">
          <span class="card-head__title">流量用量</span>
          <el-button
            v-if="canBuyTrafficPackage"
            link
            type="primary"
            :loading="trafficLoading"
            @click="trafficDialogVisible = true"
          >
            {{ detail.traffic?.button_text || "购买流量包" }}
          </el-button>
        </div>
      </template>
      <div class="cdn-grid">
        <InfoCell label="已用流量" :value="detail.traffic?.usage_label || '0G'" strong />
        <InfoCell
          label="流量上限"
          :value="detail.traffic?.limited ? detail.traffic?.limit_label || '不限' : '不限'"
          strong
        />
        <InfoCell
          label="剩余流量"
          :value="detail.traffic?.limited ? detail.traffic?.remaining_label || '--' : '不限'"
          strong
          :warning="isTrafficOverWarning"
        />
        <InfoCell label="用量占比" :value="trafficPercentText" strong :warning="isTrafficOverWarning" />
      </div>
      <el-progress
        v-if="trafficPercent !== null"
        class="traffic-progress"
        :percentage="trafficPercent"
        :status="isTrafficOverWarning ? 'warning' : undefined"
        :show-text="false"
      />
    </el-card>

    <!-- 实例档案：去掉操作系统 / 公网 IP / CPU 内存等云主机字段 -->
    <el-card shadow="never">
      <template #header><span class="card-head__title">实例档案</span></template>
      <div class="cdn-grid">
        <InfoCell label="实例名称" :value="instanceName" strong />
        <InfoCell label="实例 ID" :value="String(detail.id || '--')" copyable @copy="copy" />
        <InfoCell label="商品" :value="productText" strong />
        <InfoCell label="加速区域" :value="regionText" strong />
        <InfoCell label="计费周期" :value="String(detail.billing_cycle_label || '--')" strong />
        <InfoCell label="到期时间" :value="detail.expires_at || '长期有效'" strong />
        <div class="cdn-cell">
          <span class="cdn-cell__label">运行状态</span>
          <div class="cdn-cell__value">
            <el-tag :type="statusTagType" effect="light" size="small">{{ statusText }}</el-tag>
          </div>
        </div>
        <div class="cdn-cell">
          <span class="cdn-cell__label">自动续费</span>
          <div class="cdn-cell__value">
            <strong>{{ Number(detail.auto_renew) === 1 ? "已开启" : "未开启" }}</strong>
          </div>
        </div>
      </div>
    </el-card>

    <el-card v-if="capabilityItems.length" shadow="never">
      <template #header><span class="card-head__title">加速与防护能力</span></template>
      <p class="cdn-hint">套餐已开通的加速与安全功能，未开通项如需使用请升级套餐</p>
      <div class="capability-grid">
        <div v-for="item in capabilityItems" :key="item.key" class="capability-item">
          <span class="capability-label">{{ item.label }}</span>
          <el-tag :type="capabilityTheme(item.state)" effect="light" size="small">{{ item.value }}</el-tag>
        </div>
      </div>
    </el-card>

    <el-card v-for="group in groups" :key="group.title" shadow="never">
      <template #header><span class="card-head__title">{{ group.title }}</span></template>
      <p class="cdn-hint">{{ group.hint }}</p>
      <div class="cdn-grid">
        <InfoCell v-for="item in group.items" :key="item.key" :label="item.label" :value="item.value" strong />
      </div>
    </el-card>

    <el-alert
      v-if="!groups.length && !capabilityItems.length"
      type="info"
      :closable="false"
      show-icon
      title="暂无套餐配置数据"
      description="该实例的上游尚未回传配置项，具体加速参数以上游 CDN 面板为准。"
    />

    <TrafficPackageDialog
      v-model="trafficDialogVisible"
      :user-id="userId"
      :service-id="serviceId"
      :detail="detail"
      @refresh="emit('refresh')"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { SERVICE_STATUS_MAP, getStatusLabel, getStatusTagType } from "@/shared/statusConfig";
import { fieldValue } from "@/utils/format";
import InfoCell from "../../console/InfoCell.vue";
import TrafficPackageDialog from "../../console/dialogs/TrafficPackageDialog.vue";
import { copyText, normalizeConsoleDetail } from "../../console/composables/useConsoleCore";
import { useConsoleTrafficPackages } from "../../console/composables/useConsoleTrafficPackages";
import type { PanelCapabilityState } from "../../console/tabs/panelSpecs";
import { splitPanelSpecs } from "../../console/tabs/panelSpecs";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../../console/types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const serviceId = computed(() => Number(props.serviceId || 0));
const detail = computed(() => normalizeConsoleDetail(props.service || {}));
const trafficDialogVisible = ref(false);

const { trafficLoading } = useConsoleTrafficPackages({ userId: props.userId, serviceId });

function copy(value: unknown) {
  void copyText(value);
}

const instanceName = computed(
  () => detail.value.name || detail.value.custom_service_name || `实例 #${detail.value.id || props.serviceId}`,
);

const productText = computed(
  () =>
    detail.value.product_display_name ||
    detail.value.combined_display_name ||
    detail.value.product?.display_name ||
    detail.value.product?.type_label ||
    "--",
);

/**
 * 加速区域：CDN 是一组节点而非单一机房，
 * 优先取规格里的加速区域，退化到 machine_category（分组名）。
 */
const regionText = computed(() => {
  const specs = Array.isArray(detail.value.specs) ? detail.value.specs : [];
  for (const alias of ["加速区域", "区域", "地区", "线路"]) {
    const token = alias.replace(/\s/g, "");
    const hit = specs.find((spec) => {
      const keys = [spec.key, spec.label].map((value) => String(value || "").replace(/\s/g, ""));
      // 空白 key 必须先剔除：token.includes('') 恒为 true
      return keys.some((key) => key !== "" && (key.includes(token) || token.includes(key)));
    });
    const value = String(hit?.value || "").trim();
    if (value) return value;
  }
  return fieldValue(detail.value.machine_category?.label);
});

const statusText = computed(() => {
  const label = String(detail.value.runtime?.power_label || detail.value.runtime?.description || "").trim();
  if (label) return label;
  return getStatusLabel(SERVICE_STATUS_MAP, String(detail.value.status ?? "")) || fieldValue(detail.value.status);
});

const statusTagType = computed<"success" | "warning" | "danger" | "info" | "primary">(() => {
  const text = statusText.value;
  if (/运行中|运行|正常|已开通|成功|完成/.test(text)) return "success";
  if (/处理中|同步中|创建中|执行中/.test(text)) return "warning";
  if (/失败|错误|异常|超时|欠费|锁定/.test(text)) return "danger";
  const fallback = getStatusTagType(SERVICE_STATUS_MAP, String(detail.value.status ?? ""));
  if (fallback === "success" || fallback === "warning" || fallback === "danger" || fallback === "primary") {
    return fallback;
  }
  return "info";
});

const trafficPercent = computed(() => {
  const percent = detail.value.traffic?.usage_percent;
  return typeof percent === "number" && Number.isFinite(percent) ? percent : null;
});

const trafficPercentText = computed(() => (trafficPercent.value === null ? "--" : `${trafficPercent.value}%`));

/** 超过 80% 视为预警，与流量包购买阈值语义一致 */
const isTrafficOverWarning = computed(() => (trafficPercent.value ?? 0) >= 80);

const trafficVisible = computed(() => detail.value.traffic?.limited === true || trafficPercent.value !== null);

const canBuyTrafficPackage = computed(
  () => Boolean(detail.value.actions?.traffic_package) && detail.value.traffic?.limited === true,
);

const panelSpecs = computed(() => splitPanelSpecs(detail.value.specs || []));
const capabilityItems = computed(() => panelSpecs.value.capabilities);
const groups = computed(() => panelSpecs.value.groups);

function capabilityTheme(state: PanelCapabilityState): "success" | "info" | "warning" {
  if (state === "supported") return "success";
  if (state === "unsupported") return "info";
  return "warning";
}
</script>

<style lang="scss" scoped>
.cdn-overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-head__title {
  font-size: 14px;
  font-weight: 600;
}

.cdn-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 24px;
}

.cdn-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.cdn-cell__label {
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.cdn-cell__value {
  display: flex;
  gap: 4px;
  align-items: center;
  font-size: 14px;
  line-height: 22px;
}

.cdn-hint {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--el-text-color-placeholder);
}

.traffic-progress {
  margin-top: 12px;
}

.capability-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.capability-item {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
}

.capability-label {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

@media (width <= 1200px) {
  .cdn-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
