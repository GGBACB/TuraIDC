<template>
  <section class="console-tab">
    <el-card v-if="trafficOverviewVisible" shadow="never">
      <template #header><span class="console-card__title">流量概览</span></template>
      <div class="console-grid">
        <InfoCell label="已用流量" :value="detail.traffic?.usage_label || '0G'" strong />
        <InfoCell label="流量上限" :value="detail.traffic?.limit_label || '不限'" strong />
        <InfoCell
          label="剩余流量"
          :value="detail.traffic?.remaining_label || '不限'"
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

    <el-card shadow="never">
      <template #header><span class="console-card__title">接入信息</span></template>
      <div class="console-grid">
        <InfoCell label="实例名称" :value="instanceName" strong />
        <InfoCell label="商品类型" :value="String(detail.machine_category?.label || detail.product?.type_label || '--')" strong />
        <InfoCell label="实例 ID" :value="String(detail.id || '--')" copyable @copy="copy" />
        <InfoCell :label="hostnameLabel" :value="hostnameValue" copyable @copy="copy" />
        <InfoCell label="到期时间" :value="detail.expires_at || '--'" strong />
        <InfoCell label="计费周期" :value="String(detail.billing_cycle_label || '--')" strong />
      </div>
    </el-card>

    <!-- 面板入口：面板型产品没有开关机/重装，用户真正要的是「去哪登录、账号密码是多少」 -->
    <el-card v-if="panelVisible" shadow="never">
      <template #header>
        <div class="console-card__head">
          <span class="console-card__title">面板入口</span>
          <div class="console-card__actions">
            <el-button v-if="entrySecret" size="small" @click="revealed = !revealed">
              {{ revealed ? "隐藏密码" : "显示密码" }}
            </el-button>
            <el-button v-if="entryUrl" type="primary" size="small" @click="openPanel">
              <el-icon><TopRight /></el-icon>
              进入面板
            </el-button>
          </div>
        </div>
      </template>
      <p class="group-hint">{{ panelHint }}</p>
      <div class="console-grid">
        <InfoCell v-if="entryUrl" label="面板地址" :value="entryUrl" copyable @copy="copy" />
        <InfoCell v-if="entryAccount" label="面板账号" :value="entryAccount" copyable @copy="copy" />
        <InfoCell
          v-if="entrySecret"
          label="面板密码"
          :value="revealed ? entrySecret : maskPassword(entrySecret)"
          copyable
          @copy="copyEntrySecret"
        />
      </div>
    </el-card>

    <el-card v-if="capabilityItems.length" shadow="never">
      <template #header><span class="console-card__title">功能支持</span></template>
      <div class="capability-grid">
        <div v-for="item in capabilityItems" :key="item.key" class="capability-item">
          <span class="capability-label">{{ item.label }}</span>
          <el-tag :type="capabilityTheme(item.state)" effect="light" size="small">{{ item.value }}</el-tag>
        </div>
      </div>
    </el-card>

    <el-card v-for="group in groups" :key="group.title" shadow="never">
      <template #header><span class="console-card__title">{{ group.title }}</span></template>
      <p class="group-hint">{{ group.hint }}</p>
      <div class="console-grid">
        <InfoCell v-for="item in group.items" :key="item.key" :label="item.label" :value="item.value" strong />
      </div>
    </el-card>

    <el-alert
      v-if="!groups.length && !capabilityItems.length && !panelVisible"
      type="info"
      :closable="false"
      show-icon
      title="暂无配置数据"
      description="该实例的上游尚未回传配置项，配置详情以上游面板为准。"
    />
  </section>
</template>

<script setup lang="ts">
import { TopRight } from "@element-plus/icons-vue";
import { computed, ref } from "vue";
import InfoCell from "../InfoCell.vue";
import { copyText, maskPassword, normalizeConsoleDetail } from "../composables/useConsoleCore";
import type { PanelCapabilityState } from "./panelSpecs";
import { splitPanelSpecs } from "./panelSpecs";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();



const detail = computed(() => normalizeConsoleDetail(props.service || {}));
const panel = computed(() => detail.value.panel || {});

const entryUrl = computed(() => String(panel.value.panel_url || "").trim());
const entryAccount = computed(() => String(panel.value.panel_username || "").trim());
const entrySecret = computed(() => String(panel.value.panel_password || "").trim());
const panelVisible = computed(() => Boolean(entryUrl.value || entryAccount.value || entrySecret.value));

/** 密码默认打码，避免进屏时被旁人看到，也防止截图外泄 */
const revealed = ref(false);

const PANEL_TYPE_LABELS: Record<string, string> = {
  cdn: "CDN 节点调度面板",
  panel: "主机管理面板",
  cpanel: "cPanel 面板",
  directadmin: "DirectAdmin 面板",
  ftp: "FTP 服务",
};

const panelHint = computed(() => {
  const type = String(panel.value.panel_type || "").trim();
  return type && PANEL_TYPE_LABELS[type] ? PANEL_TYPE_LABELS[type] : "上游厂商提供的独立管理入口";
});

const instanceName = computed(
  () => detail.value.name || detail.value.custom_service_name || `实例 #${detail.value.id || props.serviceId}`,
);

/** 面板型产品没有操作系统概念，主机名位置改展示实例业务标识 */
const hostnameLabel = computed(() => {
  const type = String(detail.value.product?.type || "").toLowerCase();
  return type === "cdn" ? "实例标识" : "主机标识";
});

const hostnameValue = computed(() => {
  const connection = detail.value.connection;
  return String(connection?.hostname || "").trim() || String(connection?.dedicated_ip || "").trim() || "--";
});

const panelSpecs = computed(() => splitPanelSpecs(detail.value.specs || []));
const capabilityItems = computed(() => panelSpecs.value.capabilities);
const groups = computed(() => panelSpecs.value.groups);

const trafficPercent = computed(() => {
  const percent = detail.value.traffic?.usage_percent;
  return typeof percent === "number" && Number.isFinite(percent) ? percent : null;
});

const trafficPercentText = computed(() => (trafficPercent.value === null ? "--" : `${trafficPercent.value}%`));

/** 超过 80% 视为预警，与流量包购买阈值语义一致 */
const isTrafficOverWarning = computed(() => (trafficPercent.value ?? 0) >= 80);

const trafficOverviewVisible = computed(() => detail.value.traffic?.limited === true || trafficPercent.value !== null);

function capabilityTheme(state: PanelCapabilityState): "success" | "info" | "warning" {
  if (state === "supported") return "success";
  if (state === "unsupported") return "info";
  return "warning";
}

function copy(value: unknown) {
  void copyText(value);
}

/** InfoCell 传出的是打码后的显示值，这里始终复制真实密码 */
function copyEntrySecret() {
  void copyText(entrySecret.value);
}

function openPanel() {
  if (entryUrl.value) {
    window.open(entryUrl.value, "_blank", "noopener,noreferrer");
  }
}


</script>

<style lang="scss" scoped>
.console-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.console-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.console-card__title {
  font-size: 14px;
  font-weight: 600;
}

.console-card__actions {
  display: flex;
  gap: 8px;
}

.console-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 24px;
}

.group-hint {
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
  .console-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
