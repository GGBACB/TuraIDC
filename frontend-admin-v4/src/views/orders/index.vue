<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <div class="page-filter__row">
          <el-tabs :model-value="activeTab" class="order-tabs" @tab-change="handleTabChange">
            <el-tab-pane
              v-for="tab in ORDER_TABS"
              :key="tab.value"
              :label="tab.label"
              :name="tab.value"
            />
          </el-tabs>
          <el-radio-group v-model="mode" size="small" class="page-view-switch">
            <el-radio-button value="table">列表</el-radio-button>
            <el-radio-button value="card">卡片</el-radio-button>
          </el-radio-group>
        </div>

        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="搜索订单号 / 账单号 / 用户 / 实例"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <!-- 类型只在普通/全部页签有意义：续费、附加配置的 type 是固定的 -->
          <el-form-item v-if="showTypeFilter" label="类型">
            <el-select
              v-model="filters.type"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option
                v-for="(label, value) in ORDER_TYPE_MAP"
                :key="value"
                :label="label"
                :value="value"
              />
            </el-select>
          </el-form-item>
          <el-form-item v-if="activeTab === 'upgrade'" label="配置类型">
            <el-select
              v-model="filters.upgrade_kind"
              placeholder="全部"
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option label="全部" value="all" />
              <el-option label="流量包" value="traffic_package" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option
                v-for="option in statusOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="下单时间">
            <el-date-picker
              v-model="dateRange"
              type="daterange"
              range-separator="~"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              unlink-panels
              style="width: 228px"
              @change="handleSearch"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <div v-if="mode !== 'card'" class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="rows"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="订单号" min-width="200" fixed="left" show-overflow-tooltip>
            <template #default="scope">
              <el-button link type="primary" @click="goDetail(scope.row)">
                {{ fieldValue(scope.row.order_no) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="用户" min-width="180">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button
                    link
                    type="primary"
                    @click="goUser(toRecord(scope.row.user).id ?? scope.row.user_id)"
                  >
                    {{ userName(scope.row) }}
                  </el-button>
                  <span class="cell-main__sub">
                    {{ fieldValue(toRecord(scope.row.user).email) }}
                  </span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="商品/实例" min-width="230" show-overflow-tooltip>
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">
                    {{ fieldValue(scope.row.product_full_path || scope.row.product_name) }}
                  </span>
                  <span class="cell-main__sub">
                    <el-button
                      v-if="serviceId(scope.row.service)"
                      link
                      type="primary"
                      @click="goService(scope.row.service)"
                    >
                      {{ serviceLabel(scope.row.service) }}
                    </el-button>
                    <template v-else>{{ serviceLabel(scope.row.service) }}</template>
                  </span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="类型" min-width="100">
            <template #default="scope">
              {{ scope.row.type_label || ORDER_TYPE_MAP[String(scope.row.type)] || "-" }}
            </template>
          </el-table-column>
          <!-- v3 只在附加配置页签插入这一列 -->
          <el-table-column v-if="activeTab === 'upgrade'" label="配置" min-width="140">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">
                    {{ fieldValue(scope.row.upgrade_kind_label || "附加配置") }}
                  </span>
                  <span class="cell-main__sub">
                    {{ fieldValue(scope.row.upgrade_target_label || scope.row.upgrade_mode) }}
                  </span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="金额" min-width="120">
            <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
          </el-table-column>
          <el-table-column label="数量" min-width="80" align="center">
            <template #default="scope">{{ scope.row.quantity || 1 }}</template>
          </el-table-column>
          <el-table-column label="状态" min-width="110" align="center">
            <template #default="scope">
              <el-tag :type="statusTagType(scope.row.status)" effect="light">
                {{ statusLabel(scope.row) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="关联账单" min-width="190" show-overflow-tooltip>
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button
                    v-if="toRecord(scope.row.invoice).invoice_no"
                    link
                    type="primary"
                    @click="goInvoiceByNo(toRecord(scope.row.invoice).invoice_no)"
                  >
                    {{ fieldValue(toRecord(scope.row.invoice).invoice_no) }}
                  </el-button>
                  <span v-else class="cell-sub">-</span>
                  <span v-if="toRecord(scope.row.invoice).paid_at" class="cell-main__sub">
                    支付：{{ formatDateTime(toRecord(scope.row.invoice).paid_at) }}
                  </span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="时间" min-width="170">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.created_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" fixed="right" align="center">
            <template #default="scope">
              <el-button link type="primary" @click="goDetail(scope.row)">详情</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无订单" :image-size="90" />
          </template>
        </el-table>
      </div>

      <div v-else v-loading="loading" class="order-card-grid">
        <el-card v-for="row in rows" :key="String(row.id)" shadow="never" class="order-card">
          <div class="order-card__head">
            <div class="order-card__title">
              <span class="order-card__eyebrow">{{ activeTabLabel }}</span>
              <el-button link type="primary" @click="goDetail(row)">
                {{ fieldValue(row.order_no || row.id) }}
              </el-button>
              <el-tag v-if="typeLabel(row)" size="small" effect="light">
                {{ typeLabel(row) }}
              </el-tag>
            </div>
            <el-tag :type="statusTagType(row.status)" effect="light" size="small">
              {{ statusLabel(row) }}
            </el-tag>
          </div>
          <p class="order-card__description">
            {{ fieldValue(row.product_full_path || row.product_name) }}
          </p>
          <div class="order-card__highlight">
            <span>订单金额</span>
            <strong>{{ formatMoney(row.amount) }}</strong>
          </div>
          <div class="order-card__rows">
            <div class="order-card__row">
              <span class="order-card__label">用户</span>
              <span>{{ userName(row) }}</span>
            </div>
            <div class="order-card__row">
              <span class="order-card__label">数量</span>
              <span>{{ row.quantity || 1 }}</span>
            </div>
            <div class="order-card__row">
              <span class="order-card__label">实例</span>
              <span>{{ serviceLabel(row.service) }}</span>
            </div>
            <div class="order-card__row">
              <span class="order-card__label">账单</span>
              <span>{{ fieldValue(toRecord(row.invoice).invoice_no) }}</span>
            </div>
            <div class="order-card__row">
              <span class="order-card__label">时间</span>
              <span>{{ formatDateTime(row.created_at) }}</span>
            </div>
          </div>
          <div class="order-card__actions">
            <el-button link type="primary" @click="goDetail(row)">详情</el-button>
          </div>
        </el-card>
        <el-empty v-if="!rows.length && !loading" description="暂无订单" :image-size="90" />
      </div>

      <Pagination
        v-if="total > 0"
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="load"
      />
    </el-card>

    <el-dialog
      v-model="detailVisible"
      :title="'订单详情 · ' + fieldValue(detailRow.order_no)"
      width="1080px"
      top="6vh"
      destroy-on-close
      append-to-body
      class="order-detail-dialog"
    >
      <div class="order-detail-dialog__body">
        <OrderDetailPanel v-if="detailVisible" :order-id="String(detailRow.id)" />
      </div>
      <template #footer>
        <el-button @click="detailPanelRef?.reload()">刷新</el-button>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button type="primary" @click="goDetailPage(detailRow.id)">在新页面打开</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { financeApi, orderApi, type OrderListParams } from "@/api/finance";
import OrderDetailPanel from "./components/OrderDetailPanel.vue";
import { useListPage } from "@/composables/useListPage";
import { useViewMode } from "@/composables/useViewMode";
import { ORDER_STATUS_MAP, ORDER_TYPE_MAP } from "@/shared/statusConfig";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";

interface StatusConfigItem {
  label?: string;
  tagType?: string;
}

/** 四套页签与 v3 的 FinanceOrderMode 一一对应，三种接口按页签分发 */
type FinanceOrderTab = "all" | "orders" | "renewals" | "upgrade";

const ORDER_TABS: Array<{ value: FinanceOrderTab; label: string }> = [
  { value: "all", label: "全部订单" },
  { value: "orders", label: "普通订单" },
  { value: "renewals", label: "续费订单" },
  { value: "upgrade", label: "附加配置" },
];

type FilterValue = string | number | undefined | null;

const route = useRoute();
const router = useRouter();
const { mode } = useViewMode("table");

const detailVisible = ref(false);
const detailPanelRef = ref<InstanceType<typeof OrderDetailPanel>>();
const detailRow = ref<Record<string, unknown>>({});

const filters = reactive({
  keyword: "",
  type: "",
  upgrade_kind: "all",
  status: "" as FilterValue,
});
const dateRange = ref<[string, string] | null>(null);

const statusOptions = Object.entries(ORDER_STATUS_MAP as Record<string, StatusConfigItem>).map(
  ([value, config]) => ({ value, label: config.label || value }),
);

function normalizeTab(value: unknown): FinanceOrderTab | null {
  return ORDER_TABS.some((tab) => tab.value === value) ? (value as FinanceOrderTab) : null;
}

// 旧书签里 ?tab=renewals 之类直接落在对应页签
const activeTab = ref<FinanceOrderTab>(normalizeTab(route.query.tab) || "all");

const showTypeFilter = computed(() => activeTab.value === "orders" || activeTab.value === "all");
const activeTabLabel = computed(
  () => ORDER_TABS.find((tab) => tab.value === activeTab.value)?.label || "订单管理",
);

function hasValue(value: FilterValue): boolean {
  return value !== "" && value !== undefined && value !== null;
}

function buildFilterParams(): Record<string, unknown> {
  const [start_date, end_date] = dateRange.value || ["", ""];
  const params: Record<string, unknown> = {};
  const keyword = filters.keyword.trim();
  if (keyword) params.keyword = keyword;
  if (hasValue(filters.status)) params.status = filters.status;
  if (showTypeFilter.value && filters.type) params.type = filters.type;
  // 附加配置的配置类型必带（all 表示不限），否则后端会按默认值过滤
  if (activeTab.value === "upgrade") params.upgrade_kind = filters.upgrade_kind || "all";
  if (start_date) params.start_date = start_date;
  if (end_date) params.end_date = end_date;
  return params;
}

const {
  rows: pageRows,
  total,
  loading,
  pagination,
  load,
  search,
} = useListPage<Record<string, unknown>>(
  (params) => {
    const query = params as unknown as OrderListParams;
    if (activeTab.value === "renewals") return financeApi.renewalOrders(query);
    if (activeTab.value === "upgrade") return financeApi.upgradeOrders(query);
    return orderApi.list(query);
  },
  { params: buildFilterParams },
);

// useListPage 返回的是 { value } 包装而非 Ref，模板里 v-for 拿不到行类型，这里收成真响应式
const rows = computed(() => pageRows.value);

function statusConfig(status: unknown): StatusConfigItem {
  return (ORDER_STATUS_MAP as Record<string, StatusConfigItem>)[String(status ?? "")] || {};
}

function statusLabel(row: Record<string, unknown>): string {
  return String(row.status_label || statusConfig(row.status).label || fieldValue(row.status));
}

function statusTagType(status: unknown): "primary" | "success" | "warning" | "danger" | "info" {
  const tagType = statusConfig(status).tagType;
  if (tagType === "success" || tagType === "warning" || tagType === "danger") return tagType;
  if (tagType === "info" || tagType === "default") return "info";
  return "primary";
}

function typeLabel(row: Record<string, unknown>): string {
  return row.type_label ? String(row.type_label) : ORDER_TYPE_MAP[String(row.type ?? "")] || "";
}

function userName(row: Record<string, unknown>): string {
  const user = toRecord(row.user);
  return fieldValue(
    user.nickname || user.display_name || user.email || (row.user_id ? `用户 #${row.user_id}` : ""),
  );
}

function serviceId(service: unknown): number {
  const record = toRecord(service);
  return Number(record.service_id || record.id || 0) || 0;
}

function goService(service: unknown): void {
  const id = serviceId(service);
  if (!id) return;
  void router.push(`/admin/services/list/${id}`);
}

function serviceLabel(service: unknown): string {
  const record = toRecord(service);
  const id = record.service_id || record.id;
  return id ? `实例 #${id}` : "无关联实例";
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function handleSearch(): void {
  void search();
}

function clearFilters(): void {
  filters.keyword = "";
  filters.type = "";
  filters.upgrade_kind = "all";
  filters.status = "";
  dateRange.value = null;
}

function handleReset(): void {
  clearFilters();
  void search();
}

/** 页签写回 URL：all 是默认态，不留在地址栏里 */
function syncTabQuery(tab: FinanceOrderTab): void {
  const current = typeof route.query.tab === "string" ? route.query.tab : "";
  const next = tab === "all" ? "" : tab;
  if (current === next) return;

  const query: LocationQueryRaw = { ...route.query };
  if (next) query.tab = next;
  else delete query.tab;
  void router.replace({ query });
}

/** 切页签换了数据源与列，旧筛选条件不再成立，与 v3 一样重置后重查 */
function applyTab(tab: FinanceOrderTab): void {
  if (tab === activeTab.value) return;
  activeTab.value = tab;
  clearFilters();
  void search();
}

function handleTabChange(name: string | number): void {
  const tab = normalizeTab(String(name)) || "all";
  syncTabQuery(tab);
  applyTab(tab);
}

// 浏览器前进/后退或外部带 ?tab= 进来时同步页签
watch(
  () => route.query.tab,
  (value) => applyTab(normalizeTab(value) || "all"),
);

function goDetail(row: Record<string, unknown>): void {
  detailRow.value = row;
  detailVisible.value = true;
}

function goInvoiceByNo(invoiceNo: unknown): void {
  if (!invoiceNo || invoiceNo === "-") return;
  // 账单没有独立详情路由，带账单号进列表让财务直接定位
  router.push({ path: "/admin/finance/invoices", query: { keyword: String(invoiceNo) } });
}

function goUser(userId: unknown): void {
  if (!userId || userId === "-") return;
  detailVisible.value = false;
  router.push(`/admin/users/list/${userId}`);
}

function goDetailPage(id: unknown): void {
  detailVisible.value = false;
  router.push(`/admin/finance/orders/${id}`);
}

/**
 * 列表被 keep-alive 缓存后，切回来不会重新取数；
 * 超过 60s 视为"可能过期"，静默刷新一次（不打断筛选与页码）。
 */
const STALE_AFTER_MS = 60_000;
let loadedAt = 0;

async function loadFresh(): Promise<void> {
  await load();
  loadedAt = Date.now();
}

onMounted(() => {
  void loadFresh();
});

onActivated(() => {
  if (loadedAt && Date.now() - loadedAt > STALE_AFTER_MS) void loadFresh();
});
</script>

<style lang="scss" scoped>
.page-filter {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.page-filter :deep(.el-form--inline) {
  flex-wrap: nowrap;
}

// 按钮组固定长度，否则 nowrap 会把搜索/重置挤成上下两行
.page-filter :deep(.el-form-item:last-child) {
  flex-shrink: 0;
  margin-right: 0;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.page-filter__row {
  display: flex;
  gap: 12px;
  align-items: center;
}

// 页签与视图切换同一行：页签居左，切换贴右
.order-tabs {
  flex: 1;
  min-width: 0;

  :deep(.el-tabs__header) {
    margin-bottom: 0;
  }
}

.page-view-switch {
  flex-shrink: 0;
  margin-left: auto;
}

.order-detail-dialog__body {
  height: min(68vh, 620px);
}

.order-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 240px;
  overflow-y: auto;
}

.order-card {
  font-size: 13px;
}

.order-card__head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.order-card__title {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
  min-width: 0;
}

.order-card__eyebrow {
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  color: var(--el-text-color-placeholder);
}

.order-card__description {
  margin: 8px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.order-card__highlight {
  display: flex;
  gap: 10px;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-top: 8px;
  border-bottom: 1px solid var(--el-border-color-extra-light);

  span {
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }

  strong {
    font-size: 18px;
    font-weight: 700;
    color: var(--el-color-primary);
  }
}

.order-card__rows {
  display: grid;
  gap: 2px;
  padding-top: 8px;
}

.order-card__row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 2px 0;
}

.order-card__label {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}

.order-card__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

@media (width <= 1280px) {
  .page-filter :deep(.el-form--inline) {
    flex-wrap: wrap;
  }
}
</style>
