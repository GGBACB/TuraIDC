<template>
  <el-drawer v-model="visibleModel" :size="drawerSize" class="refund-detail-drawer" @closed="emit('close')">
    <template #header>
      <div class="drawer-head">
        <span class="drawer-head__title">
          退款申请 {{ fieldValue(application?.application_no) }}
        </span>
        <el-tag v-if="application?.id" :type="statusTagType" effect="light">
          {{ refundStatusLabel(application?.status) }}
        </el-tag>
      </div>
    </template>

    <div v-loading="loading" class="detail-body">
      <div class="detail-summary">
        <div class="detail-summary__head">
          <div>
            <div class="detail-summary__name">{{ fieldValue(application?.product_name) }}</div>
            <div class="detail-summary__desc">{{ descriptionText }}</div>
          </div>
          <div class="detail-summary__actions">
            <el-button
              v-if="canManage && canSettleStatus(application?.status)"
              type="primary"
              @click="emit('settle')"
            >
              结算
            </el-button>
            <el-button
              v-if="canManage && canRejectStatus(application?.status)"
              type="warning"
              plain
              @click="emit('reject')"
            >
              驳回
            </el-button>
            <el-button
              v-if="canManage && canCloseStatus(application?.status)"
              type="danger"
              plain
              @click="emit('close-application')"
            >
              作废
            </el-button>
            <el-button :loading="loading" @click="emit('refresh')">刷新</el-button>
          </div>
        </div>

        <div class="detail-metrics">
          <div v-for="metric in metrics" :key="metric.label" class="detail-metric">
            <span class="detail-metric__label">{{ metric.label }}</span>
            <strong class="detail-metric__value" :class="{ 'is-primary': metric.primary }">
              {{ metric.value }}
            </strong>
          </div>
        </div>

        <div class="detail-relations">
          <el-button size="small" :disabled="!isEntityId(application?.user_id)" @click="emit('view-user')">
            查看用户
          </el-button>
          <el-button
            size="small"
            :disabled="!isEntityId(application?.service_id)"
            @click="emit('view-service')"
          >
            查看实例
          </el-button>
          <el-button size="small" :disabled="!isEntityId(application?.order_id)" @click="emit('view-order')">
            查看订单
          </el-button>
        </div>
      </div>

      <el-empty v-if="!application?.id && !loading" description="退款申请不存在" :image-size="90" />

      <el-tabs v-else v-model="activeTab">
        <el-tab-pane label="申请信息" name="basic">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="申请单号">
              {{ fieldValue(application?.application_no) }}
            </el-descriptions-item>
            <el-descriptions-item label="状态">
              {{ refundStatusLabel(application?.status) }}
            </el-descriptions-item>
            <el-descriptions-item label="退款类型">
              {{ refundTypeLabel(application?.refund_type, application?.refund_type_label) }}
            </el-descriptions-item>
            <el-descriptions-item label="通道">
              {{ channelLabel(application?.channel, application?.channel_label) }}
            </el-descriptions-item>
            <el-descriptions-item label="用户">{{ userName }}</el-descriptions-item>
            <el-descriptions-item label="用户 ID">{{ fieldValue(application?.user_id) }}</el-descriptions-item>
            <el-descriptions-item label="实例">{{ fieldValue(application?.service_name) }}</el-descriptions-item>
            <el-descriptions-item label="实例 ID">{{ fieldValue(application?.service_id) }}</el-descriptions-item>
            <el-descriptions-item label="产品">{{ fieldValue(application?.product_name) }}</el-descriptions-item>
            <el-descriptions-item label="上游 hostid">
              <span class="detail-mono">{{ fieldValue(application?.upstream_product_id) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="本站工单 ID">{{ fieldValue(application?.ticket_id) }}</el-descriptions-item>
            <el-descriptions-item label="上游工单号">
              <span class="detail-mono">{{ upstreamTicketText }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="幂等闸门实例 ID">
              {{ fieldValue(application?.active_service_id) }}
            </el-descriptions-item>
            <el-descriptions-item label="订单 ID">{{ fieldValue(application?.order_id) }}</el-descriptions-item>
            <el-descriptions-item label="账单 ID">{{ fieldValue(application?.invoice_id) }}</el-descriptions-item>
            <el-descriptions-item label="预估金额">
              {{ formatMoney(application?.estimated_amount) }}
            </el-descriptions-item>
            <el-descriptions-item label="实际结算金额">{{ settledAmountText }}</el-descriptions-item>
            <el-descriptions-item label="操作管理员">{{ operatorText }}</el-descriptions-item>
            <el-descriptions-item label="提交时间">
              {{ formatDateTime(application?.submitted_at) }}
            </el-descriptions-item>
            <el-descriptions-item label="用户取消时间">
              {{ formatDateTime(application?.cancelled_at) }}
            </el-descriptions-item>
            <el-descriptions-item label="结算时间">
              {{ formatDateTime(application?.settled_at) }}
            </el-descriptions-item>
            <el-descriptions-item label="创建时间">
              {{ formatDateTime(application?.created_at) }}
            </el-descriptions-item>
            <el-descriptions-item label="更新时间">
              {{ formatDateTime(application?.updated_at) }}
            </el-descriptions-item>
            <el-descriptions-item label="退款原因" :span="2">
              <span class="detail-pre">{{ fieldValue(application?.reason) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="结算备注" :span="2">
              <span class="detail-pre">{{ fieldValue(application?.settle_remark) }}</span>
            </el-descriptions-item>
            <!-- 工单通道的申请，沟通记录在本站工单里；上游工单号可能拿不到，口径写清楚 -->
            <el-descriptions-item v-if="isApiTicketChannel" label="上游工单在工单模块查看" :span="2">
              <el-button
                v-if="isEntityId(application?.ticket_id)"
                link
                type="primary"
                @click="emit('view-ticket')"
              >
                查看工单
              </el-button>
              <span v-else class="cell-sub">本站工单未关联</span>
            </el-descriptions-item>
            <!-- 策略是可变配置：不存快照就没人能解释「当时为什么能退」，所以原样 pretty 出来 -->
            <el-descriptions-item label="策略快照" :span="2">
              <pre class="detail-json">{{ policySnapshotText }}</pre>
            </el-descriptions-item>
          </el-descriptions>
        </el-tab-pane>

        <el-tab-pane label="上游返回" name="upstream">
          <!-- 上游没有进度查询接口：这句话必须出现在看上游回包的地方 -->
          <el-alert
            type="warning"
            :closable="false"
            show-icon
            title="上游不提供进度查询，结算前请到上游后台核对这笔退款是否已到账。"
          />
          <el-descriptions class="mt-12" :column="2" border>
            <el-descriptions-item label="上游 code">
              <span class="detail-mono">{{ fieldValue(application?.upstream_code) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="上游 trace_id">
              <span class="detail-mono">{{ fieldValue(application?.trace_id) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="上游 msg 原文" :span="2">
              <span class="detail-pre">{{ fieldValue(application?.upstream_msg) }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="响应摘要" :span="2">
              <pre class="detail-json">{{ responseMetaText }}</pre>
            </el-descriptions-item>
          </el-descriptions>
        </el-tab-pane>
      </el-tabs>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { useMediaQuery } from "@vueuse/core";
import { channelLabel, refundTypeLabel, type AutoRefundApplication } from "@/api/autoRefund";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import { canCloseStatus, canRejectStatus, canSettleStatus, refundStatusLabel, refundStatusTagType } from "../status";

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    loading?: boolean;
    application?: AutoRefundApplication | null;
    /** 结算/驳回/作废需要操作权限；只读角色看不到这几个按钮 */
    canManage?: boolean;
  }>(),
  { visible: false, loading: false, application: null, canManage: false },
);

const emit = defineEmits<{
  (event: "update:visible", value: boolean): void;
  (event: "close"): void;
  (event: "refresh"): void;
  (event: "settle"): void;
  (event: "reject"): void;
  (event: "close-application"): void;
  (event: "view-user"): void;
  (event: "view-service"): void;
  (event: "view-order"): void;
  (event: "view-ticket"): void;
}>();

const isMobile = useMediaQuery("(max-width: 768px)");
const drawerSize = computed(() => (isMobile.value ? "100%" : "720px"));

const visibleModel = computed({
  get: () => props.visible,
  set: (value: boolean) => emit("update:visible", value),
});

const activeTab = ref("basic");

// 换一笔申请就回到「申请信息」；同一笔刷新详情不打断管理员当前看的页签
watch(
  () => props.application?.id,
  () => {
    activeTab.value = "basic";
  },
);

type TagType = "primary" | "success" | "warning" | "danger" | "info";

const statusTagType = computed<TagType>(() => {
  const type = refundStatusTagType(props.application?.status);
  if (type === "success" || type === "warning" || type === "danger" || type === "info") return type;
  return "primary";
});

const settledAmountText = computed(() => {
  const value = props.application?.settled_amount;
  return value ? formatMoney(value) : "-";
});

const metrics = computed(() => [
  { label: "预估金额", value: formatMoney(props.application?.estimated_amount), primary: true },
  { label: "实际结算金额", value: settledAmountText.value, primary: false },
  { label: "上游 code", value: fieldValue(props.application?.upstream_code), primary: false },
]);

const descriptionText = computed(() => {
  const parts = [
    fieldValue(props.application?.service_name),
    fieldValue(props.application?.upstream_product_id),
  ].filter((item) => item !== "-");

  return parts.join(" · ") || "-";
});

const userName = computed(() => {
  const user = props.application?.user;
  return fieldValue(user?.display_name || user?.nickname || user?.email || user?.phone);
});

const operatorText = computed(() => {
  const operator = props.application?.operator;
  const name = fieldValue(operator?.display_name || operator?.nickname || operator?.email);
  return name === "-" ? fieldValue(props.application?.operator_id) : name;
});

/** 工单通道：只有 api_ticket 才有「到工单模块看上游沟通」这条路径 */
const isApiTicketChannel = computed(() => String(props.application?.channel ?? "") === "api_ticket");

/** 上游工单号：zjfm 协议只回 302 列表页，拿不到号，此时说清楚而不是显示 '-' */
const upstreamTicketText = computed(() => {
  const upstreamTicketId = props.application?.upstream_ticket_id;
  if (upstreamTicketId) return upstreamTicketId;

  return isApiTicketChannel.value ? "上游未返回工单号" : "-";
});

/** response_meta 是脱敏摘要，键名不固定：原样 pretty 出来，不做二次裁剪 */
const responseMetaText = computed(() => stringifyJson(props.application?.response_meta));

/** policy_snapshot 契约里是 JSON 字符串：先解析再 pretty，解析不了就原样展示 */
const policySnapshotText = computed(() => stringifyJson(props.application?.policy_snapshot));

function stringifyJson(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function isEntityId(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  const text = String(value);
  return text !== "0" && text !== "-";
}
</script>

<style lang="scss" scoped>
.drawer-head {
  display: flex;
  gap: 8px;
  align-items: center;
}

.drawer-head__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 200px;
}

.detail-summary {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
}

.detail-summary__head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
}

.detail-summary__name {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.detail-summary__desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.detail-summary__actions {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.detail-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.detail-metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-metric__label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.detail-metric__value {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.detail-metric__value.is-primary {
  color: var(--el-color-primary);
}

.detail-relations {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

// 上游 msg / 退款原因 / 备注都是原文，保留换行，不做截断
.detail-pre {
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.detail-json {
  padding: 10px;
  margin: 0;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.6;
  word-break: break-all;
  white-space: pre-wrap;
  background: var(--el-fill-color-light);
  border-radius: 4px;
}

.mt-12 {
  margin-top: 12px;
}
</style>
