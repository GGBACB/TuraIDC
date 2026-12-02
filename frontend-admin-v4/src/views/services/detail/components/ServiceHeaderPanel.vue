<template>
  <div v-loading="loading" class="svc-header">
    <div class="svc-header__top">
      <div class="svc-header__actions">
        <slot name="actions" />
        <el-button
          v-if="canPowerOn"
          type="success"
          size="small"
          :loading="powerLoading === 'on'"
          @click="runPower('on')"
        >
          开机
        </el-button>
        <el-button
          v-if="canPowerOff"
          type="danger"
          plain
          size="small"
          :loading="powerLoading === 'off'"
          @click="runPower('off')"
        >
          关机
        </el-button>
        <el-button
          v-if="canReboot"
          type="warning"
          plain
          size="small"
          :loading="powerLoading === 'reboot'"
          @click="runPower('reboot')"
        >
          重启
        </el-button>
        <el-button size="small" :loading="syncing" :disabled="!canSyncStatus" @click="syncStatus">
          同步信息
        </el-button>
        <el-button v-if="canRenew" type="primary" plain size="small" @click="renewVisible = true">
          续费
        </el-button>
        <el-button v-if="canChangeHostConfig" size="small" @click="hostConfigVisible = true">
          改配
        </el-button>
      </div>
    </div>

    <div class="svc-header__facts">
      <!-- 一、身份与网络：最常被复制/核对的四项 -->
      <p class="svc-group">身份与网络</p>
      <div class="svc-header__grid">
        <div class="svc-cell">
          <span class="svc-cell__label">主机名</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text" :title="hostname">{{ hostname }}</strong>
            <el-button
              v-if="hostname !== '--'"
              link
              class="svc-cell__copy"
              aria-label="复制主机名"
              @click="copy(hostname)"
            >
              <el-icon><CopyDocument /></el-icon>
            </el-button>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">公网 IP</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text" :title="publicIp">{{ publicIp }}</strong>
            <el-button
              v-if="publicIp !== '--'"
              link
              class="svc-cell__copy"
              aria-label="复制公网 IP"
              @click="copy(publicIp)"
            >
              <el-icon><CopyDocument /></el-icon>
            </el-button>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">操作系统</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text" :title="osText">{{ osText }}</strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">实例 ID</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text">{{ serviceId || "--" }}</strong>
            <el-button
              v-if="serviceId"
              link
              class="svc-cell__copy"
              aria-label="复制实例 ID"
              @click="copy(String(serviceId))"
            >
              <el-icon><CopyDocument /></el-icon>
            </el-button>
          </div>
        </div>
      </div>

      <!-- 二、归属与商品 -->
      <p class="svc-group">归属与商品</p>
      <div class="svc-header__grid">
        <div class="svc-cell">
          <span class="svc-cell__label">所属用户</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text" :title="ownerName">{{ ownerName }}</strong>
            <el-button v-if="userId" link type="primary" size="small" @click="goUser">
              查看用户
            </el-button>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">商品</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text" :title="productText">{{ productText }}</strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">区域</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text" :title="regionText">{{ regionText }}</strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">创建时间</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text">{{ createdAtText }}</strong>
          </div>
        </div>
      </div>

      <!-- 三、商务：钱与到期靠在一起 -->
      <p class="svc-group">商务</p>
      <div class="svc-header__commerce">
        <div class="svc-cell">
          <span class="svc-cell__label">成交价</span>
          <div class="svc-cell__value">
            <template v-if="hasAgentDiscount">
              <strong class="svc-cell__original">{{ originalPriceText }}</strong>
              <el-tag type="primary" effect="light" size="small">{{ discountLabel }}</el-tag>
              <span v-if="agentGroupName" class="svc-cell__hint">{{ agentGroupName }}</span>
              <strong class="svc-cell__deal">{{ dealPriceText }}</strong>
            </template>
            <strong v-else class="svc-cell__text">{{ dealPriceText }}</strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">续费价</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text">{{ renewPriceText }}</strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">到期时间</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text" :class="{ 'is-expiring': expiringSoon }">
              {{ expireText }}
            </strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">计费周期</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text">{{ billingCycleText }}</strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">自动续费</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text">{{ autoRenewText }}</strong>
          </div>
        </div>
      </div>

      <!-- 四、上游与标记 -->
      <p class="svc-group">上游与标记</p>
      <div class="svc-header__grid">
        <div class="svc-cell">
          <span class="svc-cell__label">上游</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text">{{ upstreamProviderText }}</strong>
          </div>
        </div>
        <div class="svc-cell">
          <span class="svc-cell__label">上游实例 ID</span>
          <div class="svc-cell__value">
            <strong class="svc-cell__text">{{ upstreamHostText }}</strong>
          </div>
        </div>
        <div v-if="isRefunded || isNatConsoleMode || powerLabel" class="svc-cell">
          <span class="svc-cell__label">标记</span>
          <div class="svc-cell__value">
            <el-tag v-if="isRefunded" type="danger" effect="light" size="small">已退款</el-tag>
            <el-tag v-if="isNatConsoleMode" type="info" effect="plain" size="small">NAT</el-tag>
            <el-tag v-if="powerLabel" type="info" effect="plain" size="small">
              {{ powerLabel }}
            </el-tag>
          </div>
        </div>
      </div>
    </div>

    <div class="svc-header__secondary">
      <div v-if="specChips.length || upstreamAdminUrl" class="svc-header__specs">
        <div v-for="item in specChips" :key="item.label" class="svc-chip">
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
        </div>
        <el-link
          v-if="upstreamAdminUrl"
          class="svc-header__upstream-link"
          type="primary"
          :href="upstreamAdminUrl"
          target="_blank"
          rel="noopener"
        >
          打开上游管理
        </el-link>
      </div>
    </div>

    <RenewDialog
      v-model="renewVisible"
      :user-id="userId"
      :service-id="serviceId"
      @refresh="emit('refresh')"
    />

    <HostConfigDialog
      v-model="hostConfigVisible"
      :user-id="userId"
      :service-id="serviceId"
      @success="handleHostConfigSuccess"
    />
  </div>
</template>

<script setup lang="ts">
import { CopyDocument } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { serviceApi } from "@/api/services";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import HostConfigDialog from "@/views/services/detail/components/HostConfigDialog.vue";
import RenewDialog from "@/views/services/detail/console/dialogs/RenewDialog.vue";
import {
  copyText,
  findSpecValue,
} from "@/views/services/detail/console/composables/useConsoleCore";

/**
 * 实例详情头部：识别信息 → 商务信息 → 次级规格，逐项对齐 v3 的 ServiceHeaderPanel。
 *
 * 数据由详情壳一次性取好传进来（service 是「列表行 + 详情」合并后的记录），
 * 这里只补两处本组件专属的取数：续费预览（成交价 / 代理折扣）与快捷操作。
 */
type Row = Record<string, unknown>;

const props = defineProps<{
  userId: string;
  serviceId: number | string;
  service: Row;
  loading?: boolean;
}>();

const emit = defineEmits<{
  (event: "refresh"): void;
}>();

const router = useRouter();

const powerLoading = ref("");
const syncing = ref(false);
const renewVisible = ref(false);
const hostConfigVisible = ref(false);
const renewPreview = ref<Row | null>(null);

const serviceId = computed(() => Number(props.serviceId || 0));

function toRecord(value: unknown): Row {
  return value && typeof value === "object" ? (value as Row) : {};
}

const upstream = computed(() => toRecord(props.service.upstream));
const runtime = computed(() => toRecord(props.service.runtime));
const connection = computed(() => toRecord(props.service.connection));
const product = computed(() => toRecord(props.service.product));
const user = computed(() => toRecord(props.service.user));
const actions = computed(() => toRecord(props.service.actions));

const displayName = computed(() =>
  fieldValue(
    props.service.custom_service_name ||
      props.service.name ||
      props.service.product_display_name ||
      props.service.product_full_path ||
      product.value.display_name ||
      props.service.domain ||
      `实例 #${serviceId.value}`,
  ),
);

const isRefunded = computed(() => [5, 6].includes(Number(props.service.status ?? 0)));
const isNatConsoleMode = computed(
  () => props.service.console_mode === "nat" || Boolean(props.service.is_nat_console),
);
const powerLabel = computed(() => String(runtime.value.power_label || "").trim());

const ownerName = computed(() =>
  fieldValue(
    user.value.username ||
      user.value.nickname ||
      user.value.email ||
      (props.userId ? `用户 #${props.userId}` : ""),
  ),
);

const productText = computed(() =>
  fieldValue(
    props.service.product_full_path ||
      props.service.product_display_name ||
      product.value.display_name ||
      product.value.name,
  ),
);

const hostname = computed(
  () => String(connection.value.hostname || props.service.domain || "").trim() || "--",
);

/** 公网 IP：NAT 型实例展示远端接入地址，云主机展示独占 IP / 已分配 IP，取不到再看列表行的 IP 组 */
const publicIp = computed(() => {
  if (isNatConsoleMode.value) {
    const nat = String(
      connection.value.nat_remote_address || connection.value.nat_remote_host || "",
    ).trim();
    if (nat) return nat;
  }
  const candidates: string[] = [];
  const push = (value: unknown) => {
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      const text = String(item ?? "").trim();
      if (text && text !== "--" && !candidates.includes(text)) candidates.push(text);
    }
  };
  push(connection.value.dedicated_ip);
  push(connection.value.assigned_ips);
  push(upstream.value.dedicated_ip);
  push(props.service.dedicated_ip);
  push(props.service.host_ips);
  return candidates.length ? candidates.join(" / ") : "--";
});

const regionText = computed(
  () =>
    String(toRecord(props.service.machine_category).label || "").trim() ||
    findSpecValue(toSpecs(), ["区域", "地区", "机房", "region"], "--"),
);

const osText = computed(
  () =>
    String(upstream.value.os || "").trim() || findSpecValue(toSpecs(), ["操作系统", "os"], "--"),
);

const expireText = computed(() =>
  props.service.expires_at ? formatDateTime(props.service.expires_at) : "长期有效",
);

const expiringSoon = computed(() => {
  const value = props.service.expires_at;
  if (!value) return false;
  const time = new Date(String(value).replace(/-/g, "/")).getTime();
  if (Number.isNaN(time)) return false;
  const diff = time - Date.now();
  return diff > 0 && diff < 7 * 24 * 3600 * 1000;
});

const autoRenewText = computed(() =>
  Number(props.service.auto_renew ?? 0) === 1 ? "已开启" : "已关闭",
);

const upstreamHostId = computed(() => Number(upstream.value.host_id || 0));

const createdAtText = computed(() =>
  props.service.created_at ? formatDateTime(props.service.created_at) : "--",
);

const billingCycleText = computed(() =>
  fieldValue(props.service.billing_cycle_label || props.service.billing_cycle),
);

const upstreamProviderText = computed(() => fieldValue(upstream.value.provider_key));

const upstreamHostText = computed(() =>
  upstreamHostId.value > 0 ? String(upstreamHostId.value) : "未绑定",
);

function toSpecs() {
  return Array.isArray(props.service.specs)
    ? (props.service.specs as Array<Record<string, unknown>>)
    : [];
}

const specChips = computed(() =>
  toSpecs().map((item) => ({
    label: String(item.label || item.name || "-"),
    value: String(item.value ?? "-"),
  })),
);

// ── 商务信息：续费预览里的代理折扣就是成交价口径（与订单快照同源） ──
const currentCycle = computed(() => {
  const preview = toRecord(renewPreview.value);
  const cycles = Array.isArray(preview.cycles) ? (preview.cycles as Row[]) : [];
  const billingCycle = String(props.service.billing_cycle || preview.billing_cycle || "");
  return (
    cycles.find((item) => String(item.billing_cycle || "") === billingCycle) || cycles[0] || {}
  );
});

const agentRate = computed(() => {
  const rate = Number(currentCycle.value.agent_discount_rate);
  return Number.isFinite(rate) && rate > 0 ? rate : 100;
});

const hasAgentDiscount = computed(() => agentRate.value > 0 && agentRate.value < 100);

const agentGroupName = computed(() => String(currentCycle.value.agent_group_name || "").trim());

/** 87.5 → 8.75折、90 → 9折，去掉多余的 0（与后端 siteAgentDiscountPercent 同口径） */
const discountLabel = computed(() => {
  const value = agentRate.value / 10;
  return `${value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}折`;
});

const renewPriceText = computed(() => formatMoney(props.service.amount));

const dealPriceText = computed(() => {
  if (!hasAgentDiscount.value) return renewPriceText.value;
  const amount = currentCycle.value.amount;
  return amount === undefined || amount === null ? renewPriceText.value : formatMoney(amount);
});

const originalPriceText = computed(() => {
  if (!hasAgentDiscount.value) return renewPriceText.value;
  const original = currentCycle.value.original_amount;
  return formatMoney(original === undefined || original === null ? props.service.amount : original);
});

async function loadPriceFacts(): Promise<void> {
  const id = serviceId.value;
  if (!id || !props.userId) return;
  try {
    const payload = toRecord(await serviceApi.renewPreview(props.userId, id));
    const preview = toRecord(payload.preview ?? payload);
    if (serviceId.value !== id) return;
    renewPreview.value = preview;
  } catch {
    // 取不到预览只影响折扣展示，价格回落到实例金额，不打断首屏
    renewPreview.value = null;
  }
}

// ── 电源与同步 ──
const availableActions = computed(() => {
  const list = actions.value.available;
  return Array.isArray(list) ? list.map((item) => String(item)) : [];
});

const powerState = computed(() => String(runtime.value.power_state || ""));

const canPowerOn = computed(
  () => availableActions.value.includes("power:on") && powerState.value !== "running",
);
const canPowerOff = computed(
  () => availableActions.value.includes("power:off") && powerState.value === "running",
);
const canReboot = computed(
  () => availableActions.value.includes("power:reboot") && powerState.value === "running",
);

// 状态 0/4/5/6（开通中/已取消/已退款）没有可续费的周期
const canRenew = computed(() => ![0, 4, 5, 6].includes(Number(props.service.status ?? -1)));

/** 改配入口沿用 v3：只在「能对上游下控制指令」时出现（actions.reinstall = canExecuteConsoleActions） */
const canChangeHostConfig = computed(() => Boolean(actions.value.reinstall));

// 与 v3 一致：能回源上游或具备控制能力时才允许同步，否则点了也只会失败
const canSyncStatus = computed(
  () =>
    Boolean(actions.value.refresh) ||
    Boolean(actions.value.module_status) ||
    Number(upstream.value.host_id || 0) > 0,
);

/** 魔方上游：provider_key 以 zjmf 开头，且已配置上游地址与实例 ID，才拼 /servicedetail 链接 */
const isZjmfUpstream = computed(() => {
  const key = String(upstream.value.provider_key || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
  return key.startsWith("zjmf");
});

/** 上游管理外链：魔方才有，地址与 host_id 缺一不可，否则宁可不显示也不拼坏链接 */
const upstreamAdminUrl = computed(() => {
  const supplier = toRecord(props.service.supplier);
  const baseUrl = String(upstream.value.api_url || supplier.api_url || "").trim();
  const hostId = Number(upstream.value.host_id || 0);
  if (!isZjmfUpstream.value || !baseUrl || hostId <= 0) return "";
  try {
    return `${new URL(baseUrl).origin}/servicedetail?id=${hostId}`;
  } catch {
    return "";
  }
});

async function runPower(action: "on" | "off" | "reboot"): Promise<void> {
  if (action !== "on") {
    const label = action === "off" ? "关机" : "重启";
    try {
      await ElMessageBox.confirm(`确认对「${displayName.value}」执行${label}吗？`, `${label}确认`, {
        type: "warning",
        confirmButtonText: `确认${label}`,
        cancelButtonText: "取消",
      });
    } catch {
      return;
    }
  }

  powerLoading.value = action;
  try {
    const result = await serviceApi.power(props.userId, serviceId.value, action);
    const message = String(toRecord(result).message || "").trim();
    ElMessage.success(message || "指令已下发");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    powerLoading.value = "";
  }
}

/** 同步信息：先让后端强制回源上游刷新状态，再请详情壳重拉详情（v3 refreshHostStatus 的口径） */
async function syncStatus(): Promise<void> {
  syncing.value = true;
  try {
    if (actions.value.module_status) {
      // 电源状态读不到不影响详情同步，失败静默
      await serviceApi.moduleStatus(props.userId, serviceId.value).catch(() => null);
    }
    await serviceApi.remoteStatus(props.userId, serviceId.value);
    ElMessage.success("实例信息已同步");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    syncing.value = false;
  }
}

function handleHostConfigSuccess(): void {
  emit("refresh");
}

function goUser(): void {
  if (!props.userId) return;
  void router.push(`/admin/users/list/${props.userId}`);
}

async function copy(value: string): Promise<void> {
  await copyText(value);
}

watch(
  () => [props.userId, serviceId.value, props.service.billing_cycle].join("|"),
  () => {
    void loadPriceFacts();
  },
  { immediate: true },
);
</script>

<style lang="scss" scoped>
.svc-header {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
}

.svc-header__top {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: flex-end;
  margin-bottom: 16px;
}

.svc-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.svc-header__actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

/* 组名：只在右栏（父级 ≥1600）出现，竖排的 4 列模式隐藏，避免看起来像多了一排标题 */
.svc-group {
  display: none;
  grid-column: 1 / -1;
  margin: 4px 0 -4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  letter-spacing: 0.02em;
}

.svc-group:first-child {
  margin-top: 0;
}

/* 身份 + 商务 + 规格 三层共用一张栅格：外层 4 列，内层容器用 display:contents 只做语义分组 */
.svc-header__facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 24px;
  margin-top: 16px;
}

.svc-header__facts .svc-header__grid,
.svc-header__facts .svc-header__commerce {
  display: contents;
}

.svc-header__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 24px;
}

.svc-header__secondary {
  padding-top: 16px;
  margin-top: 16px;
  border-top: 1px solid var(--border-color);
}

.svc-header__upstream-link {
  align-self: center;
  margin-left: auto;
  font-weight: 400;
}

.svc-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.svc-cell__label {
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.svc-cell__value {
  display: flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  font-size: 14px;
  line-height: 22px;
  color: var(--el-text-color-primary);
}

.svc-cell__text {
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 400;
  white-space: nowrap;
}

.svc-cell__copy {
  flex: none;
  padding: 0;
  color: var(--el-color-primary);
}

.svc-cell__original {
  color: var(--el-text-color-placeholder);
  text-decoration: line-through;
}

.svc-cell__deal {
  font-size: 16px;
  color: var(--el-color-danger);
}

.svc-cell__hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.is-expiring {
  color: var(--el-color-warning);
}

.svc-header__specs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.svc-chip {
  display: flex;
  gap: 6px;
  align-items: baseline;
  padding: 4px 10px;
  font-size: 12px;
  background: var(--el-fill-color-light);
  border-radius: var(--el-border-radius-base);

  span {
    color: var(--el-text-color-secondary);
  }

  strong {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
}

@media (width <= 64rem) {
  .svc-header__facts,
  .svc-header__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 40rem) {
  .svc-header__facts,
  .svc-header__grid {
    grid-template-columns: 1fr;
  }
}
</style>
