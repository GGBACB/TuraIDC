<template>
  <section class="console-tab">
    <el-row :gutter="16">
      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="console-card">
          <template #header><span class="console-card__title">基本信息</span></template>
          <div class="console-grid">
            <InfoCell label="实例名称" :value="instanceName" strong />
            <InfoCell label="实例规格" :value="instanceSpec" strong />
            <InfoCell label="实例 ID" :value="String(detail.id || '--')" copyable @copy="copy" />
            <InfoCell label="操作系统" :value="serviceOs" strong />
            <InfoCell label="创建时间" :value="String(detail.created_at || '--')" strong />
            <div class="console-cell">
              <span class="console-cell__label">实例状态</span>
              <div class="console-cell__value">
                <el-tag :type="statusTagType" effect="light" size="small">{{ instanceStatusText }}</el-tag>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="console-card">
          <template #header><span class="console-card__title">网络信息</span></template>
          <div class="console-grid">
            <div class="console-cell">
              <span class="console-cell__label">{{ primaryConnectionLabel }}</span>
              <div class="console-cell__value">
                <template v-if="primaryConnectionValues.length">
                  <strong class="console-ellipsis">{{ primaryConnectionValues[0] }}</strong>
                  <el-button link class="console-copy" @click="copy(primaryConnectionValues[0])">
                    <el-icon><CopyDocument /></el-icon>
                  </el-button>
                  <el-button v-if="primaryConnectionValues.length > 1" link type="primary" @click="ipDialogVisible = true">
                    全部 {{ primaryConnectionValues.length }} 个
                  </el-button>
                </template>
                <strong v-else>--</strong>
              </div>
            </div>
            <div class="console-cell">
              <span class="console-cell__label">内网 IP</span>
              <div class="console-cell__value">
                <template v-if="detail.connection?.internal_ip">
                  <strong class="console-ellipsis">{{ detail.connection.internal_ip }}</strong>
                  <el-button link class="console-copy" @click="copy(detail.connection.internal_ip)">
                    <el-icon><CopyDocument /></el-icon>
                  </el-button>
                </template>
                <strong v-else>--</strong>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="console-card">
          <template #header><span class="console-card__title">登录凭据</span></template>
          <div class="console-grid">
            <InfoCell label="用户名" :value="String(detail.connection?.username || '--')" copyable @copy="copy" />
            <div class="console-cell">
              <span class="console-cell__label">密码</span>
              <div class="console-cell__value">
                <strong class="console-ellipsis">{{ credentialText }}</strong>
                <el-tooltip v-if="hasCred" :content="revealLabel" placement="top">
                  <el-button link class="console-copy" @click="toggleReveal">
                    <el-icon><View v-if="!revealed" /><Hide v-else /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-tooltip v-if="hasCred" content="复制密码" placement="top">
                  <el-button link class="console-copy" @click="copyCredential">
                    <el-icon><CopyDocument /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-button v-if="detail.actions?.password_reset" link type="primary" @click="resetVisible = true">
                  重置
                </el-button>
              </div>
            </div>
            <InfoCell label="端口" :value="connectionPortText" strong copyable @copy="copy" />
            <InfoCell label="主机名" :value="connectionEndpointText" copyable @copy="copy" />
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="12">
        <el-card shadow="never" class="console-card">
          <template #header><span class="console-card__title">付费信息</span></template>
          <div class="console-grid">
            <InfoCell label="计费方式" :value="String(detail.billing_cycle_label || '--')" strong />
            <InfoCell label="续费价格" :value="renewPriceText" strong />
            <InfoCell label="到期时间" :value="detail.expires_at || '长期有效'" strong :warning="isExpiringSoon" />
            <InfoCell label="订单号" :value="String(detail.invoice?.order_no || '--')" copyable @copy="copy" />
          </div>
        </el-card>
      </el-col>

      <el-col :span="24">
        <el-card shadow="never" class="console-card">
          <template #header>
            <div class="console-card__head">
              <span class="console-card__title">配置信息</span>
              <div class="console-card__actions">
                <el-button
                  v-if="canBuyTrafficPackage"
                  link
                  type="primary"
                  :loading="trafficVisible"
                  @click="trafficDialogVisible = true"
                >
                  {{ detail.traffic?.button_text || '购买流量包' }}
                </el-button>
                <el-button link type="primary" @click="renewDialogVisible = true">续费管理</el-button>
              </div>
            </div>
          </template>
          <div class="console-grid console-grid--wide">
            <InfoCell label="流量" :value="trafficText" strong />
            <InfoCell label="区域" :value="serviceRegion" strong />
            <InfoCell label="CPU" :value="specValue(['CPU', '核心'])" strong />
            <InfoCell label="内存" :value="specValue(['内存', 'RAM'])" strong />
            <InfoCell label="系统盘" :value="specValue(['系统盘'])" strong />
            <InfoCell label="带宽" :value="bandwidthText" strong />
            <InfoCell label="IP数量" :value="serviceIpCount" strong />
            <InfoCell label="数据盘" :value="specValue(['数据盘'])" strong />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog
      v-model="ipDialogVisible"
      :title="primaryConnectionLabel"
      width="min(24rem, calc(100vw - 2rem))"
      append-to-body
    >
      <div class="ip-list">
        <div v-for="ip in primaryConnectionValues" :key="ip" class="ip-list__item">
          <strong>{{ ip }}</strong>
          <el-button link class="console-copy" @click="copy(ip)">
            <el-icon><CopyDocument /></el-icon>
          </el-button>
        </div>
      </div>
      <template #footer>
        <el-button v-if="primaryConnectionValues.length > 1" @click="copy(primaryConnectionText)">复制全部</el-button>
        <el-button type="primary" @click="ipDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <RenewDialog v-model="renewDialogVisible" :user-id="userId" :service-id="serviceId" @refresh="emit('refresh')" />
    <PasswordResetDialog
      v-model="resetVisible"
      :user-id="userId"
      :service-id="serviceId"
      :detail="detail"
      @refresh="emit('refresh')"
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
import { CopyDocument, Hide, View } from "@element-plus/icons-vue";
import { computed, ref, watch } from "vue";
import { SERVICE_STATUS_MAP, getStatusLabel, getStatusTagType } from "@/shared/statusConfig";
import { formatMoney } from "@/utils/format";
import InfoCell from "../InfoCell.vue";
import PasswordResetDialog from "../dialogs/PasswordResetDialog.vue";
import RenewDialog from "../dialogs/RenewDialog.vue";
import TrafficPackageDialog from "../dialogs/TrafficPackageDialog.vue";
import {
  copyText,
  findSpecValue,
  isNatConsole,
  normalizeConsoleDetail,
  normalizeConnectionValues,
} from "../composables/useConsoleCore";
import { useConsoleTrafficPackages } from "../composables/useConsoleTrafficPackages";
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

// 密码默认明文展示（v3 口径：运维要能一眼复制），revealed=false 时打码
const revealed = ref(true);
const ipDialogVisible = ref(false);
const renewDialogVisible = ref(false);
const resetVisible = ref(false);
const trafficDialogVisible = ref(false);

// 按钮的 loading 态跟着弹窗里的拉取走，真正的档位/报价在弹窗内部请求
const { trafficVisible } = useConsoleTrafficPackages({ userId: props.userId, serviceId });

const hasCred = computed(() => String(detail.value.connection?.password || "").trim() !== "");

const credentialText = computed(() => {
  const secret = String(detail.value.connection?.password || "").trim();
  if (secret !== "") return revealed.value ? secret : "********";
  return detail.value.connection?.has_password ? "已设置" : "--";
});

const revealLabel = computed(() => (revealed.value ? "隐藏密码" : "显示密码"));

function toggleReveal() {
  revealed.value = !revealed.value;
}

function copyCredential() {
  void copyText(detail.value.connection?.password || "");
}

function copy(value: unknown) {
  void copyText(value);
}

const instanceName = computed(
  () => detail.value.name || detail.value.custom_service_name || `实例 #${detail.value.id || props.serviceId}`,
);

const instanceSpec = computed(() =>
  String(
    detail.value.product_full_path ||
      detail.value.combined_display_name ||
      detail.value.product_display_name ||
      detail.value.product?.display_name ||
      detail.value.product?.type_label ||
      "--",
  ),
);

const serviceOs = computed(
  () => String(detail.value.upstream?.os || "").trim() || findSpecValue(detail.value.specs, ["操作系统", "os"], "--"),
);

const serviceRegion = computed(
  () =>
    String(detail.value.machine_category?.label || "").trim() ||
    findSpecValue(detail.value.specs, ["区域", "地区", "机房", "region"], "--"),
);

const bandwidthText = computed(() => findSpecValue(detail.value.specs, ["带宽", "宽带", "bandwidth"], "--"));

const renewPriceText = computed(() => formatMoney(detail.value.amount));

function specValue(aliases: string[]) {
  return findSpecValue(detail.value.specs, aliases, "--");
}

const primaryConnectionLabel = computed(() => (isNatConsole(detail.value) ? "远程地址" : "公网 IP"));

const publicIpValues = computed(() => {
  const connection = detail.value.connection || {};
  return normalizeConnectionValues([
    connection.dedicated_ip,
    detail.value.upstream?.dedicated_ip,
    connection.assigned_ips,
  ]);
});

const primaryConnectionValues = computed(() => {
  const connection = detail.value.connection || {};
  if (isNatConsole(detail.value)) {
    return normalizeConnectionValues([connection.nat_remote_address || connection.nat_remote_host]);
  }
  return publicIpValues.value;
});

const primaryConnectionText = computed(() =>
  primaryConnectionValues.value.length ? primaryConnectionValues.value.join(" / ") : "--",
);

const connectionEndpointText = computed(
  () => String(detail.value.connection?.hostname || detail.value.domain || "").trim() || "--",
);

const connectionPortText = computed(() => {
  const port = Number(detail.value.connection?.nat_remote_port || detail.value.connection?.port || 0);
  return Number.isFinite(port) && port > 0 ? String(port) : "--";
});

const instanceStatusText = computed(() => {
  const runtimeLabel = String(detail.value.runtime?.power_label || "").trim();
  if (runtimeLabel) return runtimeLabel;
  const runtimeDescription = String(detail.value.runtime?.description || "").trim();
  if (runtimeDescription) return runtimeDescription;
  return getStatusLabel(SERVICE_STATUS_MAP, String(detail.value.status ?? "")) || "--";
});

const statusTagType = computed<"success" | "warning" | "danger" | "info" | "primary">(() => {
  const text = instanceStatusText.value;
  if (/运行中|运行|正常|已开通|开机|成功|完成/.test(text)) return "success";
  if (/创建中|开机中|关机中|重启中|启动中|重置密码中|重装系统中|处理中|同步中|执行中/.test(text)) return "warning";
  if (/失败|错误|异常|超时|欠费|锁定/.test(text)) return "danger";
  const fallback = getStatusTagType(SERVICE_STATUS_MAP, String(detail.value.status ?? ""));
  if (fallback === "success" || fallback === "warning" || fallback === "danger" || fallback === "primary") {
    return fallback;
  }
  return "info";
});

const serviceIpCount = computed(() => {
  if (publicIpValues.value.length) return `${publicIpValues.value.length} 个`;
  return findSpecValue(
    detail.value.specs,
    ["IP数量", "IP 数量", "ip"],
    primaryConnectionText.value !== "--" ? "1 个" : "--",
  );
});

const trafficText = computed(() =>
  detail.value.traffic?.limited
    ? `${detail.value.traffic.usage_label || "0G"} / ${detail.value.traffic.limit_label || "不限"}`
    : "不限",
);

const canBuyTrafficPackage = computed(
  () => Boolean(detail.value.actions?.traffic_package) && detail.value.traffic?.purchase_enabled !== false,
);

const isExpiringSoon = computed(() => {
  if (!detail.value.expires_at) return false;
  const expiresAt = new Date(String(detail.value.expires_at).replace(/-/g, "/")).getTime();
  if (!Number.isFinite(expiresAt)) return false;
  const remaining = expiresAt - Date.now();
  return remaining > 0 && remaining <= 7 * 24 * 60 * 60 * 1000;
});

// 实例换了（父级刷新或切实例）时收掉弹窗，避免残留上一个实例的报价/凭据
watch(
  () => props.serviceId,
  () => {
    ipDialogVisible.value = false;
    trafficDialogVisible.value = false;
  },
);
</script>

<style lang="scss" scoped>
.console-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.console-card {
  height: 100%;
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
  gap: 12px;
  align-items: center;
}

.console-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
}

.console-grid--wide {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.console-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.console-cell__label {
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.console-cell__value {
  display: flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  font-size: 14px;
  line-height: 22px;
}

.console-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.console-copy {
  flex: none;
  padding: 0;
}

.ip-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ip-list__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
}

@media (width <= 1200px) {
  .console-grid--wide {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
