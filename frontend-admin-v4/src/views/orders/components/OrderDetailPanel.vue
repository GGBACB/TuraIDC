<template>
  <div class="order-detail-panel">
    <el-row v-if="order.id" :gutter="16">
      <el-col v-for="metric in metrics" :key="metric.label" :xs="12" :sm="8" :md="4">
        <el-card shadow="never" class="mb-16">
          <el-text size="small">{{ metric.label }}</el-text>
          <div class="mt-6">
            <el-text tag="b" size="large">{{ metric.value }}</el-text>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card v-loading="loading" shadow="never" class="detail-card">
      <el-tabs v-if="order.id" v-model="activeTab">
        <el-tab-pane label="基本信息" name="basic">
          <div class="flex flex-col gap-16px">
            <el-descriptions class="w-full" title="订单信息" :column="2" border>
              <el-descriptions-item label="订单号">
                {{ fieldValue(order.order_no) }}
              </el-descriptions-item>
              <el-descriptions-item label="订单类型">
                {{ fieldValue(order.type_label || ORDER_TYPE_MAP[String(order.type)]) }}
              </el-descriptions-item>
              <el-descriptions-item label="状态">
                <el-tag :type="statusTagType" effect="light">{{ statusLabel }}</el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="数量">{{ order.quantity || 1 }}</el-descriptions-item>
              <el-descriptions-item label="计费周期">
                {{ fieldValue(order.billing_cycle) }}
              </el-descriptions-item>
              <el-descriptions-item label="订单金额">
                {{ formatMoney(order.amount) }}
              </el-descriptions-item>
              <el-descriptions-item label="优惠金额">
                {{ formatMoney(order.discount) }}
              </el-descriptions-item>
              <el-descriptions-item label="实付金额">
                {{ formatMoney(order.paid_amount) }}
              </el-descriptions-item>
              <el-descriptions-item label="支付时间">
                {{ formatDateTime(order.paid_at) }}
              </el-descriptions-item>
              <el-descriptions-item label="下单时间">
                {{ formatDateTime(order.created_at) }}
              </el-descriptions-item>
              <el-descriptions-item label="更新时间">
                {{ formatDateTime(order.updated_at) }}
              </el-descriptions-item>
              <el-descriptions-item label="追踪号">
                {{ fieldValue(order.trace_id) }}
              </el-descriptions-item>
              <el-descriptions-item v-if="order.remark" label="备注" :span="2">
                {{ order.remark }}
              </el-descriptions-item>
            </el-descriptions>

            <el-descriptions class="w-full" title="关联信息" :column="2" border>
              <el-descriptions-item label="用户 ID">
                <el-button
                  v-if="order.user_id && order.user_id !== '-'"
                  link
                  type="primary"
                  @click="goUser"
                >
                  {{ fieldValue(order.user_id) }}
                </el-button>
                <span v-else>-</span>
              </el-descriptions-item>
              <el-descriptions-item label="用户账号">
                <el-button
                  v-if="order.user_id && order.user_id !== '-'"
                  link
                  type="primary"
                  @click="goUser"
                >
                  {{ userName }}
                </el-button>
                <span v-else>-</span>
              </el-descriptions-item>
              <el-descriptions-item label="账单号">{{ invoiceNo }}</el-descriptions-item>
              <el-descriptions-item label="账单金额">
                {{ formatMoney(invoice.amount) }}
              </el-descriptions-item>
              <el-descriptions-item label="账单支付时间">
                {{ formatDateTime(invoice.paid_at) }}
              </el-descriptions-item>
              <el-descriptions-item label="账单追踪号">
                {{ fieldValue(invoice.trace_id) }}
              </el-descriptions-item>
              <el-descriptions-item label="实例 ID">
                {{ fieldValue(serviceId) }}
              </el-descriptions-item>
              <el-descriptions-item label="实例到期时间">
                {{ formatDateTime(service.expires_at) }}
              </el-descriptions-item>
            </el-descriptions>

            <el-descriptions
              v-if="couponItems.length"
              class="w-full"
              title="优惠券信息"
              :column="2"
              border
            >
              <el-descriptions-item
                v-for="item in couponItems"
                :key="item.label"
                :label="item.label"
              >
                {{ item.value }}
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </el-tab-pane>

        <el-tab-pane label="商品与配置" name="product">
          <div class="flex flex-col gap-16px">
            <el-descriptions class="w-full" title="商品信息" :column="2" border>
              <el-descriptions-item label="商品路径" :span="2">
                {{ fieldValue(order.product_full_path || order.product_name) }}
              </el-descriptions-item>
              <el-descriptions-item label="商品类型">
                {{ fieldValue(product.type) }}
              </el-descriptions-item>
              <el-descriptions-item label="商品 ID">
                {{ fieldValue(order.product_id) }}
              </el-descriptions-item>
            </el-descriptions>

            <el-descriptions
              v-if="configItems.length"
              class="w-full"
              title="配置快照"
              :column="2"
              border
            >
              <el-descriptions-item
                v-for="item in configItems"
                :key="item.label"
                :label="item.label"
              >
                {{ item.value }}
              </el-descriptions-item>
            </el-descriptions>

            <el-descriptions
              v-if="pricingItems.length"
              class="w-full"
              title="配置计价"
              :column="2"
              border
            >
              <el-descriptions-item
                v-for="item in pricingItems"
                :key="item.label"
                :label="item.label"
              >
                {{ item.value }}
              </el-descriptions-item>
            </el-descriptions>

            <el-descriptions
              v-if="serviceSnapshotItems.length"
              class="w-full"
              title="实例快照"
              :column="2"
              border
            >
              <el-descriptions-item
                v-for="item in serviceSnapshotItems"
                :key="item.label"
                :label="item.label"
              >
                {{ item.value }}
              </el-descriptions-item>
            </el-descriptions>

            <el-empty
              v-if="!configItems.length && !pricingItems.length && !serviceSnapshotItems.length"
              description="该订单没有配置快照"
              :image-size="80"
            />
          </div>
        </el-tab-pane>

        <el-tab-pane label="支付与账单" name="payments">
          <div class="flex flex-col gap-16px">
            <el-descriptions class="w-full" title="账单" :column="2" border>
              <el-descriptions-item label="账单号">{{ invoiceNo }}</el-descriptions-item>
              <el-descriptions-item label="账单状态">
                <el-tag
                  v-if="invoiceStatusLabel !== '-'"
                  :type="invoiceStatusType"
                  effect="light"
                  size="small"
                >
                  {{ invoiceStatusLabel }}
                </el-tag>
                <span v-else>-</span>
              </el-descriptions-item>
              <el-descriptions-item label="账单金额">
                {{ formatMoney(invoice.amount) }}
              </el-descriptions-item>
              <el-descriptions-item label="支付时间">
                {{ formatDateTime(invoice.paid_at) }}
              </el-descriptions-item>
            </el-descriptions>

            <div>
              <el-text tag="b" size="default">支付记录</el-text>
              <el-table v-if="payments.length" :data="payments" size="small" border class="mt-12">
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
                <el-table-column label="金额" width="120" align="right">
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
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="操作记录" name="logs">
          <el-timeline v-if="logs.length">
            <el-timeline-item
              v-for="(log, index) in logs"
              :key="index"
              :timestamp="formatDateTime(log.created_at || log.at)"
              placement="top"
            >
              <el-text>{{ fieldValue(log.action || log.event || log.title) }}</el-text>
              <el-text v-if="log.operator || log.user" type="info" class="ml-8">
                {{ fieldValue(log.operator || log.user) }}
              </el-text>
              <div v-if="log.remark || log.message">
                <el-text type="info" size="small">{{ log.remark || log.message }}</el-text>
              </div>
            </el-timeline-item>
          </el-timeline>
          <el-empty v-else description="该订单暂无操作记录" :image-size="80" />
        </el-tab-pane>
      </el-tabs>

      <el-empty
        v-if="!loading && !order.id && !loadFailed"
        description="订单不存在或已被删除"
        :image-size="90"
      />
      <el-result
        v-else-if="loadFailed"
        icon="warning"
        title="订单加载失败"
        sub-title="订单可能存在，但本次请求失败（网络或服务异常），请重试"
      >
        <template #extra>
          <el-button type="primary" @click="loadDetail">重试</el-button>
        </template>
      </el-result>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { orderApi } from "@/api/finance";
import {
  INVOICE_STATUS_MAP,
  ORDER_STATUS_MAP,
  ORDER_TYPE_MAP,
  PAYMENT_STATUS_MAP,
} from "@/shared/statusConfig";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";

type Record$ = Record<string, unknown>;

interface OrderDetail {
  id?: number | string;
  order_no?: string;
  type?: string;
  type_label?: string;
  status?: number | string;
  status_label?: string;
  quantity?: number | string;
  billing_cycle?: string;
  amount?: number | string;
  discount?: number | string;
  paid_amount?: number | string;
  paid_at?: string;
  created_at?: string;
  updated_at?: string;
  trace_id?: string;
  remark?: string;
  user_id?: number | string;
  user?: Record$;
  product_id?: number | string;
  product_name?: string;
  product_full_path?: string;
  service?: Record$;
  invoice?: Record$;
}

const props = defineProps<{ orderId: string | number }>();
const emit = defineEmits<{
  (
    e: "loaded",
    payload: {
      orderNo: string;
      statusLabel: string;
      statusType: "primary" | "success" | "warning" | "danger" | "info";
      serviceId: string;
    },
  ): void;
}>();

const loading = ref(false);
const loadFailed = ref(false);
/** 刷新/切页时旧响应可能后到，用序号把它丢掉 */
let loadSeq = 0;
const router = useRouter();
const activeTab = ref("basic");
const order = ref<OrderDetail>({});
const product = ref<Record$>({});
const service = ref<Record$>({});
const invoice = ref<Record$>({});
const coupon = ref<Record$>({});
const payments = ref<Record$[]>([]);
const logs = ref<Record$[]>([]);
const configSnapshot = ref<Record$>({});
const pricingSnapshot = ref<Record$>({});
const serviceSnapshotRaw = ref<Record$>({});

const statusConfig = computed(() => {
  const map = ORDER_STATUS_MAP as Record<string, { label?: string; tagType?: string }>;
  return map[String(order.value.status ?? "")] || {};
});

const statusLabel = computed(() => order.value.status_label || statusConfig.value.label || "-");

const statusTagType = computed<"primary" | "success" | "warning" | "danger" | "info">(() => {
  const tagType = statusConfig.value.tagType;
  if (tagType === "success" || tagType === "warning" || tagType === "danger") return tagType;
  if (tagType === "info") return "info";
  return "primary";
});

const serviceId = computed(() => fieldValue(service.value.service_id || service.value.id));

const userName = computed(() => {
  const user = order.value.user || {};
  return fieldValue(user.nickname || user.display_name || user.email || user.username);
});

const invoiceNo = computed(() => fieldValue(invoice.value.invoice_no));

// 与 v3 对齐保留「下单时间」，另加优惠金额与数量（v3 只在基本信息里出现）
const invoiceStatusLabel = computed<string>(() => {
  const raw = invoice.value as Record$;
  // 后端少下发 status_label 时用共享字典兜底，避免账单状态显示成「-」
  const map = INVOICE_STATUS_MAP as Record<string, { label?: string }>;
  return String(map[String(raw.status ?? "")]?.label || raw.status_label || "-");
});

const invoiceStatusType = computed<"primary" | "success" | "warning" | "danger" | "info">(() => {
  const raw = invoice.value as Record$;
  const map = INVOICE_STATUS_MAP as Record<string, { tagType?: string }>;
  const tagType = map[String(raw.status ?? "")]?.tagType;
  if (
    tagType === "primary" ||
    tagType === "success" ||
    tagType === "warning" ||
    tagType === "danger"
  )
    return tagType;
  return "info";
});
const metrics = computed(() => [
  { label: "订单金额", value: formatMoney(order.value.amount) },
  { label: "优惠金额", value: formatMoney(order.value.discount) },
  { label: "实付金额", value: formatMoney(order.value.paid_amount) },
  { label: "数量", value: String(order.value.quantity || 1) },
  { label: "下单时间", value: formatDateTime(order.value.created_at) },
]);

const couponItems = computed(() =>
  Object.entries(coupon.value)
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => ({ label: couponLabel(key), value: String(value) })),
);

function couponLabel(key: string): string {
  const map: Record<string, string> = { code: "券码", name: "名称", type: "类型", value: "面值" };
  return map[key] || key;
}

/** 快照字段的展示名：后端下发的是 `bw`/`os`/`area` 这类编码，不映射就会在图面上裸着 */
const SNAPSHOT_LABELS: Record<string, string> = {
  bw: "带宽",
  in_bw: "下行带宽",
  out_bw: "上行带宽",
  os: "操作系统",
  area: "区域",
  region: "区域",
  node: "节点",
  node_group: "节点分组",
  ip: "IP 数量",
  ip_num: "IP 数量",
  ipv6_num: "IPv6 数量",
  memory: "内存",
  hostname: "主机名",
  quantity: "数量",
  instance_id: "实例 ID",
  setup_fee: "初装费",
  base_amount: "基础金额",
  total_amount: "合计金额",
  config_amount: "配置金额",
  subtotal_amount: "小计金额",
  discount_amount: "优惠金额",
  amount: "金额",
  price: "价格",
  pricing: "价格",
  items: "配置项",
  meta: "扩展信息",
  configoption: "配置参数",
  kind: "类型",
  mode: "模式",
  source_type: "来源类型",
  source: "来源",
  remark: "备注",
  target_label: "目标实例",
  target_service_id: "目标实例 ID",
  product_id: "商品 ID",
  product_name: "商品名称",
  product_full_path: "商品路径",
  product_path_segments: "商品路径段",
  first_product_group_name: "一级分组",
  second_product_group_name: "二级分组",
  third_product_group_name: "三级分组",
  billing_cycle: "周期",
  billingcycle: "周期",
  period: "周期",
  renew_service_id: "续费实例 ID",
  renew_service_name: "续费实例名称",
  auto_renew: "自动续费",
  upstream_host_id: "上游主机 ID",
  upstream_host_ids: "上游主机列表",
  upstream_invoice_id: "上游账单 ID",
  upstream_product_id: "上游商品 ID",
  upstream_product_name: "上游商品名称",
  upstream_amount: "上游金额",
  upstream_status: "上游状态",
  supports_upstream: "支持上游开通",
  network_type: "网络类型",
  system_disk_size: "系统盘大小",
  stock_reserved: "库存预留",
};

function snapshotLabel(key: string): string {
  if (key === "cpu") return "CPU";
  return SNAPSHOT_LABELS[key] || key;
}

function formatSnapshotItem(record: Record$): string {
  const value = fieldValue(
    record.value_label ||
      record.option_value_label ||
      record.suboption_label ||
      record.value ||
      record.option_value ||
      record.suboption_name ||
      record.option_name ||
      record.version ||
      record.label ||
      record.name,
  );
  const amount =
    record.amount ?? record.total_amount ?? record.price ?? record.pricing ?? record.fee;
  const setupFee = record.setup_fee;
  const parts = [value];
  if (amount !== null && amount !== undefined && amount !== "") {
    parts.push(`金额 ${formatMoney(amount)}`);
  }
  if (setupFee !== null && setupFee !== undefined && setupFee !== "") {
    parts.push(`初装费 ${formatMoney(setupFee)}`);
  }
  return parts.join(" / ");
}

function formatSnapshotValue(value: unknown, key = ""): string {
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) {
    return value
      .map((item, index) =>
        item && typeof item === "object"
          ? `${index + 1}. ${formatSnapshotItem(item as Record$)}`
          : fieldValue(item),
      )
      .join("；");
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record$)
      .filter(([, child]) => child !== null && child !== undefined && child !== "")
      .map(
        ([childKey, child]) =>
          `${snapshotLabel(childKey)}：${formatSnapshotValue(child, childKey)}`,
      )
      .join("；");
  }
  const raw = String(value);
  // 带宽 / 内存 / 数量这类纯数字带上单位，否则「50」看不出是什么
  if (["bw", "in_bw", "out_bw"].includes(key) && /^\d+(?:\.\d+)?$/.test(raw)) return `${raw} Mbps`;
  if (key === "memory" && /^\d+(?:\.\d+)?$/.test(raw)) return `${raw} MB`;
  if (["ip_num", "ipv6_num", "quantity"].includes(key) && /^\d+(?:\.\d+)?$/.test(raw)) {
    return `${raw} 个`;
  }
  return raw;
}

/**
 * 快照拍平成「标签/值」列表：跳过内部字段与空值，`items` 展开成逐项，嵌套对象用「父 / 子」拼标签
 */
function flattenSnapshot(
  snapshot: Record$,
  valueLabelMap: Record<string, string> = {},
): { label: string; value: string }[] {
  const skipKeys = [
    "unit_setup_fee",
    "unit_base_amount",
    "unit_total_amount",
    "unit_config_amount",
    "connection_secret",
  ];
  const items: { label: string; value: string }[] = [];

  for (const [key, value] of Object.entries(snapshot)) {
    if (skipKeys.includes(key) || key.startsWith("_")) continue;
    if (value === null || value === undefined || value === "") continue;

    if (key === "items" && Array.isArray(value)) {
      value.forEach((item, index) => {
        const record = (item || {}) as Record$;
        items.push({
          label: snapshotLabel(
            String(
              record.label ||
                record.name ||
                record.option_name ||
                record.spec_key ||
                `配置项 ${index + 1}`,
            ),
          ),
          value: formatSnapshotItem(record),
        });
      });
      continue;
    }

    if (value && typeof value === "object" && !Array.isArray(value)) {
      flattenSnapshot(value as Record$, valueLabelMap).forEach((child) => {
        items.push({ label: `${snapshotLabel(key)} / ${child.label}`, value: child.value });
      });
      continue;
    }

    items.push({
      label: snapshotLabel(key),
      value: formatSnapshotValue(valueLabelMap[key] || value, key),
    });
  }

  return items;
}

/** 配置项里的 `field → value_label` 映射：把 `os=9590602` 这类编码翻成可读值 */
const configValueLabelMap = computed<Record<string, string>>(() => {
  const items = Array.isArray(pricingSnapshot.value.items)
    ? (pricingSnapshot.value.items as Record$[])
    : [];
  const result: Record<string, string> = {};
  items.forEach((item) => {
    const field = String(item.field || "").trim();
    const label = String(
      item.value_label || item.suboption_name || item.option_name || item.value || "",
    ).trim();
    if (field && label) result[field] = label;
  });
  return result;
});

const configItems = computed(() =>
  flattenSnapshot(configSnapshot.value, configValueLabelMap.value),
);
const pricingItems = computed(() => flattenSnapshot(pricingSnapshot.value));
// 实例快照仅新购订单写入（与 v3 一致）
const serviceSnapshotItems = computed(() =>
  order.value.type === "new" ? flattenSnapshot(serviceSnapshotRaw.value) : [],
);

async function loadDetail() {
  const current = ++loadSeq;
  loading.value = true;
  loadFailed.value = false;
  try {
    const result = await orderApi.detail(String(props.orderId));
    if (current !== loadSeq) return;
    // 后端按 basic / financial / product / configuration / payment_chain 分组下发
    const raw = (result?.order || {}) as Record$;
    const basic = (raw.basic || {}) as Record$;
    const financial = (raw.financial || {}) as Record$;
    const timestamps = (raw.timestamps || {}) as Record$;
    const audit = (raw.audit || {}) as Record$;
    const configuration = (raw.configuration || {}) as Record$;
    const paymentChain = (raw.payment_chain || {}) as Record$;

    product.value = (raw.product || {}) as Record$;
    service.value = (raw.service || {}) as Record$;
    invoice.value = (raw.invoice || {}) as Record$;
    // 后端有时只给券码（coupon_code），没有 coupon 对象；补一个最小对象免得整块消失
    coupon.value = (raw.coupon as Record$ | undefined)?.code
      ? (raw.coupon as Record$)
      : raw.coupon_code
        ? { code: raw.coupon_code }
        : {};
    payments.value = Array.isArray(paymentChain.payments)
      ? (paymentChain.payments as Record$[])
      : [];
    logs.value = Array.isArray(raw.logs) ? (raw.logs as Record$[]) : [];

    order.value = {
      // 不回落到 props.orderId：否则「订单不存在」的空态永远不成立，页面会显示一排 "-"
      id: (raw.id ?? undefined) as number | string | undefined,
      order_no: basic.order_no as string,
      type: basic.type as string,
      type_label: basic.type_label as string,
      status: basic.status as number | string,
      status_label: basic.status_label as string,
      quantity: basic.quantity as number | string,
      billing_cycle: basic.billing_cycle as string,
      remark: basic.remark as string,
      amount: financial.amount as number | string,
      discount: financial.discount as number | string,
      paid_amount: financial.paid_amount as number | string,
      paid_at: financial.paid_at as string,
      created_at: timestamps.created_at as string,
      updated_at: timestamps.updated_at as string,
      trace_id: audit.trace_id as string,
      user_id: (raw.user as Record$ | undefined)?.id as number | string,
      user: raw.user as Record$,
      product_id: (raw.product as Record$ | undefined)?.id as number | string,
      product_name: product.value.name as string,
      product_full_path: product.value.full_path as string,
      service: service.value,
      invoice: invoice.value,
    };

    configSnapshot.value = (configuration.config_snapshot || {}) as Record$;
    pricingSnapshot.value = (configuration.config_pricing_snapshot || {}) as Record$;
    serviceSnapshotRaw.value = (configuration.service_snapshot || {}) as Record$;

    emit("loaded", {
      orderNo: String(order.value.order_no || ""),
      statusLabel: statusLabel.value,
      statusType: statusTagType.value,
      serviceId: serviceId.value,
    });
  } catch {
    // 不能把 500 当成「订单已删除」，区分出来才能让人判断是抖动还是真没了
    if (current !== loadSeq) return;
    loadFailed.value = true;
    order.value = {};
    // 失败时把子表也清干净，否则「加载失败」旁边还挂着上一单的商品/账单明细
    product.value = {};
    service.value = {};
    invoice.value = {};
    coupon.value = {};
    payments.value = [];
    logs.value = [];
  } finally {
    if (current === loadSeq) loading.value = false;
  }
}

function paymentStatusConfig(status: unknown): { label?: string; tagType?: string } {
  return (
    (PAYMENT_STATUS_MAP as Record<string, { label?: string; tagType?: string }>)[
      String(status ?? "")
    ] || {}
  );
}

function paymentStatusLabel(status: unknown): string {
  return paymentStatusConfig(status).label || fieldValue(status);
}

function paymentStatusType(status: unknown): "primary" | "success" | "warning" | "danger" | "info" {
  const tagType = paymentStatusConfig(status).tagType;
  if (
    tagType === "primary" ||
    tagType === "success" ||
    tagType === "warning" ||
    tagType === "danger"
  )
    return tagType;
  return "info";
}
onMounted(loadDetail);

defineExpose({ reload: () => loadDetail() });

/** 跳用户详情：订单只带 user_id，用户页自己拉全量资料 */
function goUser() {
  const id = order.value.user_id;
  if (!id || id === "-") return;
  router.push(`/admin/users/list/${id}`);
}
</script>

<style lang="scss" scoped>
// 面板既做整页也用弹窗：高度由外部给，指标条不参与收缩（否则切页签会被压扁）
.order-detail-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

:deep(.el-descriptions__table) {
  width: 100%;
}

.detail-card {
  flex: 1 1 auto;
  min-height: 0;

  :deep(.el-card__body) {
    max-height: 100%;
    overflow: auto;
  }
}
</style>
