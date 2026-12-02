<template>
  <div class="invoice-detail-panel">
    <el-result
      v-if="loadFailed"
      icon="warning"
      title="账单加载失败"
      sub-title="可能是账单已不存在或网络异常，请重试"
    >
      <template #extra>
        <el-button type="primary" @click="loadDetail">重试</el-button>
      </template>
    </el-result>
    <template v-else>
    <el-row :gutter="16">
      <el-col v-for="metric in metrics" :key="metric.label" :xs="12" :sm="6">
        <el-card shadow="never" class="mb-16">
          <el-text size="small">{{ metric.label }}</el-text>
          <div class="mt-6">
            <el-text tag="b" size="large">{{ metric.value }}</el-text>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card v-loading="loading" shadow="never" class="detail-card">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="基本信息" name="basic">
          <div class="flex flex-col gap-16px">
            <el-descriptions class="w-full" title="账单信息" :column="2" border>
              <el-descriptions-item label="账单类型">
                {{ fieldValue(invoice.type_label || INVOICE_TYPE_MAP[String(invoice.type)]) }}
              </el-descriptions-item>
              <el-descriptions-item label="用户">
                <el-button v-if="userId !== '-'" link type="primary" @click="emit('view-user', userId)">
                  {{ userName }}
                </el-button>
                <span v-else>-</span>
              </el-descriptions-item>
              <el-descriptions-item label="订单号">
                <el-button v-if="orderId && orderId !== '-'" link type="primary" @click="emit('view-order', orderId)">
                  {{ fieldValue(invoice.order_no) }}
                </el-button>
                <span v-else>-</span>
              </el-descriptions-item>
              <el-descriptions-item label="到期日">{{ fieldValue(invoice.due_date) }}</el-descriptions-item>
              <el-descriptions-item label="创建时间">
                {{ formatDateTime(invoice.created_at) }}
              </el-descriptions-item>
              <el-descriptions-item label="支付时间">
                {{ formatDateTime(invoice.paid_at) }}
              </el-descriptions-item>
              <el-descriptions-item label="追踪号">{{ fieldValue(invoice.trace_id) }}</el-descriptions-item>
              <el-descriptions-item v-if="invoice.refund_trace_id" label="退款追踪号">
                {{ fieldValue(invoice.refund_trace_id) }}
              </el-descriptions-item>
            </el-descriptions>

            <el-descriptions v-if="productItems.length" class="w-full" title="商品与服务" :column="2" border>
              <el-descriptions-item v-for="item in productItems" :key="item.label" :label="item.label">
                {{ item.value }}
              </el-descriptions-item>
            </el-descriptions>

            <div v-if="items.length">
              <el-text tag="b">账单条目</el-text>
              <el-table :data="items" size="small" border class="mt-12">
                <el-table-column label="条目" min-width="300">
                  <template #default="scope">
                    {{ fieldValue(scope.row.description || scope.row.name || scope.row.title) }}
                  </template>
                </el-table-column>
                <el-table-column label="金额" width="140">
                  <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
                </el-table-column>
              </el-table>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane v-if="payments.length" label="支付记录" name="payments">
          <el-table v-if="payments.length" :data="payments" size="small" border>
            <el-table-column label="支付单号" min-width="180">
              <template #default="scope">{{ fieldValue(scope.row.payment_no) }}</template>
            </el-table-column>
<el-table-column label="支付状态" width="110" align="center">
              <template #default="scope">
                <el-tag :type="paymentStatusType(scope.row.status)" effect="light" size="small">
                  {{ paymentStatusLabel(scope.row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="支付方式" width="140">
              <template #default="scope">{{ fieldValue(scope.row.gateway) }}</template>
            </el-table-column>
            <el-table-column label="第三方单号" min-width="180">
              <template #default="scope">{{ fieldValue(scope.row.trade_no) }}</template>
            </el-table-column>
            <el-table-column label="金额" width="120">
              <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
            </el-table-column>
            <el-table-column label="支付时间" width="170">
              <template #default="scope">
                {{ formatDateTime(scope.row.paid_at || scope.row.created_at) }}
              </template>
            </el-table-column>
            <el-table-column label="追踪号" min-width="180">
              <template #default="scope">{{ fieldValue(scope.row.trace_id) }}</template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="没有支付记录" :image-size="80" />
        </el-tab-pane>

        <el-tab-pane v-if="logs.length" label="操作记录" name="logs">
          <el-timeline v-if="logs.length">
            <el-timeline-item
              v-for="(log, index) in logs"
              :key="index"
              :timestamp="formatDateTime(log.created_at || log.at)"
              placement="top"
            >
              <el-text>{{ fieldValue(log.summary || log.action || log.message) }}</el-text>
            </el-timeline-item>
          </el-timeline>
          <el-empty v-else description="该账单暂无操作记录" :image-size="80" />
        </el-tab-pane>
      </el-tabs>
    </el-card>
    </template>
  </div>
</template>

<script setup lang="ts">
import { invoiceApi, type InvoiceRecord } from "@/api/finance";
import { INVOICE_STATUS, INVOICE_STATUS_MAP, INVOICE_TYPE_MAP, PAYMENT_STATUS_MAP } from "@/shared/statusConfig";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";

type Record$ = Record<string, unknown>;

const props = defineProps<{ invoiceId: string | number }>();
const emit = defineEmits<{
  (e: "loaded", payload: {
    invoiceNo: string;
    statusLabel: string;
    statusType: "primary" | "success" | "warning" | "danger" | "info";
    canCancel: boolean;
    orderId: string;
    serviceId: string;
  }): void;
  (e: "view-order", orderId: string): void;
  (e: "view-user", userId: string): void;
}>();

const loading = ref(false);
const loadFailed = ref(false);
const activeTab = ref("basic");
const invoice = ref<InvoiceRecord>({ id: props.invoiceId });
const items = ref<Record$[]>([]);
const payments = ref<Record$[]>([]);
const logs = ref<Record$[]>([]);

const statusConfig = computed(() => {
  const map = INVOICE_STATUS_MAP as Record<string, { label?: string; tagType?: string }>;
  return map[String(invoice.value.status ?? "")] || {};
});

const statusLabel = computed(() => statusConfig.value.label || invoice.value.status_label || "-");

const statusTagType = computed<"primary" | "success" | "warning" | "danger" | "info">(() => {
  const tagType = statusConfig.value.tagType;
  if (tagType === "success" || tagType === "warning" || tagType === "danger") return tagType;
  if (tagType === "info") return "info";
  return "primary";
});

const userName = computed(() => {
  const user = (invoice.value.user || {}) as Record$;
  return fieldValue(user.nickname || user.display_name || user.email || user.username);
});

const orderId = computed(() =>
  fieldValue((invoice.value.order as Record$ | null)?.id ?? invoice.value.order_id),
);

const userId = computed(() =>
  fieldValue((invoice.value.user as Record$ | null)?.id ?? invoice.value.user_id),
);

const discount = computed(() => Number(invoice.value.discount ?? 0));

/** 摘要头四项（与 v3 一致，优惠金额仅在大于 0 时出现） */
const metrics = computed(() => {
  const rows = [
    { label: "账单金额", value: formatMoney(invoice.value.amount) },
    { label: "已付金额", value: formatMoney(invoice.value.paid_amount) },
    { label: "创建时间", value: formatDateTime(invoice.value.created_at) },
  ];
  if (discount.value > 0) {
    rows.splice(1, 0, { label: "优惠金额", value: formatMoney(invoice.value.discount) });
  }
  return rows;
});

const productItems = computed(() => {
  const rows: { label: string; value: string }[] = [];
  const display = String(
    invoice.value.product_full_path ||
      invoice.value.combined_display_name ||
      invoice.value.product_display_name ||
      "",
  ).trim();
  if (display) rows.push({ label: "商品", value: display });
  const spec = String(invoice.value.product_spec_display || "").trim();
  if (spec) rows.push({ label: "规格", value: spec });
  return rows;
});

/** 详情可能按 basic/financial/display/audit 分组下发，也可能直接铺平，两种都兜住 */
function pick(...values: unknown[]): unknown {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

function paymentStatusConfig(status: unknown): { label?: string; tagType?: string } {
  return (PAYMENT_STATUS_MAP as Record<string, { label?: string; tagType?: string }>)[String(status ?? "")] || {};
}

function paymentStatusLabel(status: unknown): string {
  return paymentStatusConfig(status).label || fieldValue(status);
}

function paymentStatusType(status: unknown): "primary" | "success" | "warning" | "danger" | "info" {
  const tagType = paymentStatusConfig(status).tagType;
  if (tagType === "primary" || tagType === "success" || tagType === "warning" || tagType === "danger")
    return tagType;
  return "info";
}
async function loadDetail() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const result = await invoiceApi.detail(String(props.invoiceId));
    const raw = (result?.invoice || {}) as Record$;
    const basic = (raw.basic || {}) as Record$;
    const financial = (raw.financial || {}) as Record$;
    const display = (raw.display || {}) as Record$;
    const audit = (raw.audit || {}) as Record$;
    const timestamps = (raw.timestamps || {}) as Record$;
    const actions = (raw.actions || {}) as Record$;
    const paymentChain = (raw.payment_chain || {}) as Record$;
    const order = (raw.order || {}) as Record$;

    invoice.value = {
      id: (raw.id ?? props.invoiceId) as number | string,
      invoice_no: pick(basic.invoice_no, raw.invoice_no) as string,
      type: pick(basic.type, raw.type) as string,
      type_label: pick(basic.type_label, raw.type_label) as string,
      status: pick(basic.status, raw.status) as number | string,
      status_label: pick(basic.status_label, raw.status_label) as string,
      amount: pick(financial.amount, raw.amount) as number | string,
      paid_amount: pick(financial.paid_amount, raw.paid_amount) as number | string,
      paid_at: pick(financial.paid_at, raw.paid_at) as string,
      due_date: pick(basic.due_date, raw.due_date) as string,
      created_at: pick(timestamps.created_at, raw.created_at) as string,
      trace_id: pick(audit.trace_id, raw.trace_id) as string,
      refund_trace_id: pick(audit.refund_trace_id, raw.refund_trace_id) as string,
      user: (raw.user || {}) as Record$,
      user_id: ((raw.user as Record$ | undefined)?.id ?? raw.user_id) as number | string,
      order,
      order_id: order.id as number | string,
      order_no: pick(order.order_no, raw.order_no) as string,
      product_full_path: pick(display.product_full_path, raw.product_full_path) as string,
      product_display_name: pick(display.product_display_name, raw.product_display_name) as string,
      combined_display_name: pick(display.combined_display_name, raw.combined_display_name) as string,
      product_spec_display: pick(display.product_spec_display, raw.product_spec_display) as string,
      discount: pick(financial.discount, raw.discount) as number | string,
      can_cancel: Boolean(pick(actions.can_cancel, raw.can_cancel)),
    };

    // 与 v3 一致：场景明细（scene.items）优先，其次才是顶层 items
    items.value = Array.isArray((raw.scene as Record$ | undefined)?.items)
      ? ((raw.scene as Record$).items as Record$[])
      : Array.isArray(raw.items)
        ? (raw.items as Record$[])
        : [];
    payments.value = Array.isArray(paymentChain.payments)
      ? (paymentChain.payments as Record$[])
      : Array.isArray(raw.payments)
        ? (raw.payments as Record$[])
        : [];
    logs.value = Array.isArray(raw.logs) ? (raw.logs as Record$[]) : [];

    const status = Number(invoice.value.status ?? -1);
    // 与 v3 一致：仅「待支付 / 已逾期」可取消
    const cancelable = [INVOICE_STATUS.UNPAID, INVOICE_STATUS.OVERDUE].includes(status);

    emit("loaded", {
      invoiceNo: String(invoice.value.invoice_no || ""),
      statusLabel: statusLabel.value,
      statusType: statusTagType.value,
      canCancel: invoice.value.can_cancel !== false && cancelable,
      orderId: orderId.value,
      // 「查看实例」入口需要：账单关联的实例可能在 service 对象里，也可能只给了 service_id
      serviceId: fieldValue(
        (invoice.value.service as Record$ | null)?.id ??
          (invoice.value.service as Record$ | null)?.service_id ??
          invoice.value.service_id,
      ),
    });
  } catch {
    // 区分「加载失败」与「没有数据」，避免把 500 当成账单不存在
    loadFailed.value = true;
    invoice.value = { id: props.invoiceId };
  } finally {
    loading.value = false;
  }
}

onMounted(loadDetail);

defineExpose({ reload: () => loadDetail() });
</script>

<style lang="scss" scoped>
.invoice-detail-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.detail-card {
  flex: 1 1 auto;
  min-height: 0;

  :deep(.el-card__body) {
    max-height: 100%;
    overflow: auto;
  }
}

:deep(.el-descriptions__table) {
  width: 100%;
}
</style>