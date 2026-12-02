<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="搜索支付号 / 第三方单号 / 用户"
              clearable
              style="width: 220px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 118px"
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
          <el-form-item label="创建时间">
            <el-date-picker
              v-model="dateRange"
              type="daterange"
              range-separator="~"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              unlink-panels
              style="width: 240px"
              @change="handleSearch"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
        </el-form>
        <el-radio-group v-model="mode" size="small" class="page-view-switch">
          <el-radio-button value="table">列表</el-radio-button>
          <el-radio-button value="card">卡片</el-radio-button>
        </el-radio-group>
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
          <el-table-column label="支付单号" min-width="190" fixed="left" show-overflow-tooltip>
            <template #default="scope">
              <el-button
                link
                type="primary"
                :disabled="!scope.row.id"
                @click="openDetail(scope.row)"
              >
                {{ fieldValue(scope.row.payment_no) }}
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
                    :disabled="!detailUserIdOf(scope.row)"
                    @click="goUser(detailUserIdOf(scope.row))"
                  >
                    {{ userName(scope.row) }}
                  </el-button>
                  <span class="cell-main__sub">{{ fieldValue(toRecord(scope.row.user).email) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="支付记录" min-width="220">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">{{ fieldValue(scope.row.payment_no) }}</span>
                  <span class="cell-main__sub">{{ paymentSummary(scope.row) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="金额" min-width="120">
            <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
          </el-table-column>
          <el-table-column label="到账" min-width="120">
            <template #default="scope">{{ formatMoney(scope.row.paid_amount) }}</template>
          </el-table-column>
          <el-table-column label="状态" min-width="100" align="center">
            <template #default="scope">
              <StatusTag
                :map="PAYMENT_STATUS_MAP"
                :status="scope.row.status"
                :label="String(scope.row.status_label || '')"
              />
            </template>
          </el-table-column>
          <el-table-column label="创建时间" min-width="170">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.created_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="支付时间" min-width="170">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.paid_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" fixed="right" align="center">
            <template #default="scope">
              <el-button link type="primary" @click="openDetail(scope.row)">详情</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无充值记录" :image-size="90" />
          </template>
        </el-table>
      </div>

      <div v-else v-loading="loading" class="recharge-card-grid">
        <el-card v-for="row in rows" :key="row.id" shadow="never" class="recharge-card">
          <div class="recharge-card__head">
            <div class="recharge-card__title">
              <span class="recharge-card__eyebrow">充值管理</span>
              <el-button link type="primary" :disabled="!row.id" @click="openDetail(row)">
                {{ fieldValue(row.payment_no) }}
              </el-button>
              <el-tag size="small" effect="light">
                {{ fieldValue(row.gateway || "第三方支付") }}
              </el-tag>
            </div>
            <StatusTag
              :map="PAYMENT_STATUS_MAP"
              :status="row.status"
              :label="String(row.status_label || '')"
            />
          </div>
          <p class="recharge-card__description">{{ paymentSummary(row) }}</p>
          <div class="recharge-card__highlight">
            <span>充值金额</span>
            <strong>{{ formatMoney(row.amount) }}</strong>
          </div>
          <div class="recharge-card__rows">
            <div class="recharge-card__row">
              <span class="recharge-card__label">用户</span>
              <span>{{ userName(row) }}</span>
            </div>
            <div class="recharge-card__row">
              <span class="recharge-card__label">到账</span>
              <span class="recharge-card__strong">{{ formatMoney(row.paid_amount) }}</span>
            </div>
            <div v-if="row.invoice_no" class="recharge-card__row">
              <span class="recharge-card__label">账单</span>
              <span>{{ fieldValue(row.invoice_no) }}</span>
            </div>
            <div v-if="row.trade_no" class="recharge-card__row">
              <span class="recharge-card__label">三方单</span>
              <span>{{ fieldValue(row.trade_no) }}</span>
            </div>
            <div class="recharge-card__row">
              <span class="recharge-card__label">创建</span>
              <span>{{ formatDateTime(row.created_at) }}</span>
            </div>
            <div v-if="row.paid_at" class="recharge-card__row">
              <span class="recharge-card__label">支付时</span>
              <span>{{ formatDateTime(row.paid_at) }}</span>
            </div>
          </div>
          <div class="recharge-card__actions">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
          </div>
        </el-card>
        <el-empty v-if="!rows.length && !loading" description="暂无充值记录" :image-size="90" />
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
      width="1080px"
      top="6vh"
      destroy-on-close
      append-to-body
    >
      <template #header>
        <div class="dialog-head">
          <span>充值详情 · {{ fieldValue(detailRow.payment_no) }}</span>
          <StatusTag
            :map="PAYMENT_STATUS_MAP"
            :status="detailRow.status"
            :label="String(detailRow.status_label || '')"
          />
        </div>
      </template>
      <div class="recharge-detail-dialog__body">
        <!-- 复用账单详情面板：面板自取 invoice_id，充值与账单是同一笔资金流水 -->
        <InvoiceDetailPanel
          v-if="detailInvoiceId"
          ref="detailPanelRef"
          :invoice-id="detailInvoiceId"
          @view-order="goOrder"
          @view-user="goUser"
        />
        <!-- 没有关联账单的历史充值：至少把支付流水本身摊开，不能空白 -->
        <el-descriptions v-else :column="2" border>
          <el-descriptions-item label="支付单号">
            {{ fieldValue(detailRow.payment_no) }}
          </el-descriptions-item>
          <el-descriptions-item label="支付方式">
            {{ fieldValue(detailRow.gateway) }}
          </el-descriptions-item>
          <el-descriptions-item label="第三方单号">
            {{ fieldValue(detailRow.trade_no) }}
          </el-descriptions-item>
          <el-descriptions-item label="金额">
            {{ formatMoney(detailRow.amount) }}
          </el-descriptions-item>
          <el-descriptions-item label="到账">
            {{ formatMoney(detailRow.paid_amount) }}
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <StatusTag
              :map="PAYMENT_STATUS_MAP"
              :status="detailRow.status"
              :label="String(detailRow.status_label || '')"
            />
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">
            {{ formatDateTime(detailRow.created_at) }}
          </el-descriptions-item>
          <el-descriptions-item label="支付时间">
            {{ formatDateTime(detailRow.paid_at) }}
          </el-descriptions-item>
          <el-descriptions-item label="账单号" :span="2">
            {{ fieldValue(detailRow.invoice_no) }}
          </el-descriptions-item>
        </el-descriptions>
      </div>
      <template #footer>
        <el-button v-if="detailInvoiceId" @click="detailPanelRef?.reload()">刷新</el-button>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { financeApi, type RechargeListParams, type RechargeRecord } from "@/api/finance";
import InvoiceDetailPanel from "@/views/invoices/components/InvoiceDetailPanel.vue";
import { useListPage } from "@/composables/useListPage";
import { useViewMode } from "@/composables/useViewMode";
import { PAYMENT_STATUS_MAP, toLabelMap } from "@/shared/statusConfig";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";

const router = useRouter();
const { mode } = useViewMode("table");

const detailVisible = ref(false);
const detailPanelRef = ref<InstanceType<typeof InvoiceDetailPanel>>();
const detailRow = ref<Record<string, unknown>>({});

const filters = reactive({ keyword: "", status: "" as string | number | undefined });
const dateRange = ref<[string, string] | null>(null);

const statusLabelMap = toLabelMap(PAYMENT_STATUS_MAP);
const statusOptions = Object.entries(statusLabelMap).map(([value, label]) => ({ value, label }));

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function buildFilterParams(): Record<string, unknown> {
  const [start_date, end_date] = dateRange.value || ["", ""];
  const params: Record<string, unknown> = {};
  const keyword = filters.keyword.trim();
  if (keyword) params.keyword = keyword;
  // 状态 0 是合法的「待支付」，不能用真值判断；清空后 el-select 可能回传 undefined
  if (filters.status !== "" && filters.status !== undefined) params.status = filters.status;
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
} = useListPage<RechargeRecord>((params) =>
  financeApi.recharges(params as unknown as RechargeListParams),
  { params: buildFilterParams },
);

// useListPage 返回的是 { value } 包装而非 Ref，模板里 v-for 拿不到行类型，这里收成真响应式
const rows = computed(() => pageRows.value);

function handleSearch(): void {
  void search();
}

function handleReset(): void {
  filters.keyword = "";
  filters.status = "";
  dateRange.value = null;
  void search();
}

function userName(row: Record<string, unknown>): string {
  const user = toRecord(row.user);
  return fieldValue(user.nickname || user.display_name || user.email);
}

/** 支付记录副行：v3 是「支付方式 + 第三方单号」拼一行，缺一个就少一个 */
function paymentSummary(row: Record<string, unknown>): string {
  const payment = toRecord(row.payment || row);
  return fieldValue([payment.gateway, payment.trade_no].filter(Boolean).join(" "));
}

function detailUserIdOf(row: Record<string, unknown>): unknown {
  return toRecord(row.user).id ?? row.user_id;
}

/** 关联账单 ID 只认正整数：脏数据（0 / 空）走本地支付流水兜底 */
function toInvoiceId(row: Record<string, unknown>): string {
  const id = Number(row.invoice_id);
  return Number.isInteger(id) && id > 0 ? String(id) : "";
}

const detailInvoiceId = computed(() => toInvoiceId(detailRow.value));

function openDetail(row: Record<string, unknown>): void {
  detailRow.value = row;
  detailVisible.value = true;
}

function goUser(userId: unknown): void {
  if (!userId || userId === "-") return;
  detailVisible.value = false;
  router.push(`/admin/users/list/${userId}`);
}

function goOrder(orderId: unknown): void {
  if (!orderId || orderId === "-") return;
  detailVisible.value = false;
  router.push(`/admin/finance/orders/${orderId}`);
}

onMounted(() => {
  void load();
});
</script>

<style lang="scss" scoped>
.page-filter {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.page-filter :deep(.el-form) {
  flex: 1;
  min-width: 0;
}

.page-filter :deep(.el-form--inline) {
  flex-wrap: nowrap;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.page-filter :deep(.el-form-item:last-child) {
  flex-shrink: 0;
  margin-right: 0;
}

// 列表/卡片切换与筛选条同行，贴右侧（v3 是独立工具条，这里省一行高度）
.page-view-switch {
  flex-shrink: 0;
  padding-top: 6px;
  margin-left: auto;
}

.dialog-head {
  display: flex;
  gap: 8px;
  align-items: center;
}

.recharge-detail-dialog__body {
  height: min(68vh, 620px);
  overflow: auto;
}

.recharge-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 240px;
  overflow-y: auto;
}

.recharge-card {
  font-size: 13px;
}

.recharge-card__head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.recharge-card__title {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
  min-width: 0;
}

.recharge-card__eyebrow {
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  color: var(--el-text-color-placeholder);
}

.recharge-card__description {
  margin: 8px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.recharge-card__highlight {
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

.recharge-card__rows {
  display: grid;
  gap: 2px;
  padding-top: 8px;
}

.recharge-card__row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 2px 0;
}

.recharge-card__label {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}

.recharge-card__strong {
  font-weight: 600;
}

.recharge-card__actions {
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
