<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="搜索账单号 / 订单号 / 用户"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="类型">
            <el-select
              v-model="filters.type"
              placeholder="全部"
              clearable
              style="width: 100px"
              @change="handleSearch"
            >
              <el-option
                v-for="option in typeOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 100px"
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
              style="width: 200px"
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

      <div v-if="mode === 'card'" v-loading="loading" class="invoice-card-grid">
        <el-card v-for="row in invoices" :key="row.id" shadow="never" class="invoice-card">
          <div class="invoice-card__head">
            <el-button link type="primary" @click="openDetail(row)">
              {{ fieldValue(row.invoice_no || row.id) }}
            </el-button>
            <el-tag :type="statusTagType(row.status)" effect="light" size="small">
              {{ statusLabel(row) }}
            </el-tag>
          </div>
          <div class="invoice-card__amount">{{ formatMoney(row.amount) }}</div>
          <div class="invoice-card__sub">
            {{ row.type_label || INVOICE_TYPE_MAP[String(row.type)] || "-" }} ·
            {{ invoiceTitle(row) }}
          </div>
          <el-divider class="invoice-card__divider" />
          <div class="invoice-card__row">
            <span class="invoice-card__label">用户</span>
            <span>{{ userName(row) }}</span>
          </div>
          <div class="invoice-card__row">
            <span class="invoice-card__label">已付</span>
            <span>{{ formatMoney(row.paid_amount) }}</span>
          </div>
          <div class="invoice-card__row">
            <span class="invoice-card__label">订单号</span>
            <span>{{ invoiceSubtitle(row) }}</span>
          </div>
          <div class="invoice-card__row">
            <span class="invoice-card__label">创建时间</span>
            <span>{{ formatDateTime(row.created_at) }}</span>
          </div>
          <div class="invoice-card__row">
            <span class="invoice-card__label">支付时间</span>
            <span>{{ formatDateTime(row.paid_at) }}</span>
          </div>
          <div class="invoice-card__actions">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button v-if="canCancel(row)" link type="danger" @click="confirmCancel(row)">
              取消
            </el-button>
          </div>
        </el-card>
        <el-empty v-if="!invoices.length && !loading" description="暂无账单" :image-size="90" />
      </div>

      <div v-if="mode !== 'card'" class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="invoices"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="账单号" min-width="140" fixed="left" show-overflow-tooltip>
            <template #default="scope">
              <el-button link type="primary" @click="openDetail(scope.row)">
                {{ fieldValue(scope.row.invoice_no) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="用户" min-width="115">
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
          <el-table-column label="账单项目" min-width="145" show-overflow-tooltip>
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <!-- 与 v3 一致：账单项目可点进实例；没关联实例时保持纯文本 -->
                  <el-button
                    v-if="invoiceServiceId(scope.row) !== '-'"
                    link
                    type="primary"
                    class="cell-main__title"
                    @click="goService(invoiceServiceId(scope.row))"
                  >
                    {{ invoiceTitle(scope.row) }}
                  </el-button>
                  <span v-else class="cell-main__title">{{ invoiceTitle(scope.row) }}</span>
                  <span class="cell-main__sub">{{ invoiceSubtitle(scope.row) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="80">
            <template #default="scope">
              {{ scope.row.type_label || INVOICE_TYPE_MAP[String(scope.row.type)] || "-" }}
            </template>
          </el-table-column>
          <el-table-column label="金额" width="80">
            <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
          </el-table-column>
          <el-table-column label="已付" width="80">
            <template #default="scope">{{ formatMoney(scope.row.paid_amount) }}</template>
          </el-table-column>
          <el-table-column label="状态" width="80" align="center">
            <template #default="scope">
              <el-tag :type="statusTagType(scope.row.status)" effect="light">
                {{ statusLabel(scope.row) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="165">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.created_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="支付时间" width="165">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.paid_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="85" fixed="right" align="center">
            <template #default="scope">
              <el-button link type="primary" @click="openDetail(scope.row)">详情</el-button>
              <el-button
                v-if="canCancel(scope.row)"
                link
                type="danger"
                :loading="cancelLoadingId === scope.row.id"
                @click="confirmCancel(scope.row)"
              >
                取消
              </el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无账单" :image-size="90" />
          </template>
        </el-table>
      </div>

      <Pagination
        v-if="total > 0"
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="fetchInvoices"
      />
    </el-card>

    <el-dialog v-model="detailVisible" width="1080px" top="6vh" destroy-on-close append-to-body>
      <template #header>
        <div class="dialog-head">
          <span>账单详情 · {{ fieldValue(detailRow.invoice_no) }}</span>
          <el-tag v-if="detailHead.statusLabel" :type="detailHead.statusType" effect="light">
            {{ detailHead.statusLabel }}
          </el-tag>
        </div>
      </template>
      <div class="invoice-detail-dialog__body">
        <InvoiceDetailPanel
          v-if="detailVisible"
          ref="detailPanelRef"
          :invoice-id="String(detailRow.id)"
          @loaded="(payload) => (detailHead = payload)"
          @view-order="goOrder"
          @view-user="goUser"
        />
      </div>
      <template #footer>
        <el-button
          v-if="detailHead.canCancel"
          type="danger"
          plain
          @click="confirmCancel(detailRow)"
        >
          取消账单
        </el-button>
        <el-button
          v-if="detailHead.orderId && detailHead.orderId !== '-'"
          @click="goOrder(detailHead.orderId)"
        >
          查看订单
        </el-button>
        <el-button
          v-if="detailHead.serviceId && detailHead.serviceId !== '-'"
          @click="goService(detailHead.serviceId)"
        >
          查看实例
        </el-button>
        <el-button v-if="detailUserId !== '-'" @click="goUser(detailUserId)">查看用户</el-button>
        <el-button @click="detailPanelRef?.reload()">刷新</el-button>
        <el-button @click="detailVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";
import { invoiceApi, type InvoiceRecord } from "@/api/finance";
import { AdminPermissions } from "@/api/auth";
import InvoiceDetailPanel from "./components/InvoiceDetailPanel.vue";
import { useViewMode } from "@/composables/useViewMode";
import { INVOICE_STATUS_MAP, INVOICE_TYPE_MAP } from "@/shared/statusConfig";
import { fromPageResult, toPageParams } from "@/utils/pagination";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

interface StatusConfigItem {
  label?: string;
  tagType?: string;
}

type InvoiceRow = Record<string, unknown>;
type TagType = "primary" | "success" | "warning" | "danger" | "info";

const route = useRoute();
const router = useRouter();
const loading = ref(false);
/** 慢网连点搜索/翻页时，旧响应后到不能覆盖新结果 */
let loadSeq = 0;
const { mode } = useViewMode("table");
const invoices = ref<InvoiceRecord[]>([]);
const total = ref(0);
const cancelLoadingId = ref<unknown>(null);

const detailVisible = ref(false);
const detailPanelRef = ref<InstanceType<typeof InvoiceDetailPanel>>();
const detailRow = ref<InvoiceRow>({});
const detailHead = ref({
  invoiceNo: "",
  statusLabel: "",
  statusType: "primary" as TagType,
  canCancel: false,
  orderId: "",
  serviceId: "",
});

const filters = reactive({ keyword: "", type: "", status: "" });
const dateRange = ref<[string, string] | null>(null);
const pagination = reactive({ pageNum: 1, pageSize: 20 });

// 历史别名 normal 不单独作为筛选项（与 v3 一致）
const typeOptions = Object.entries(INVOICE_TYPE_MAP)
  .filter(([value]) => value !== "normal")
  .map(([value, label]) => ({ value, label }));

const statusOptions = computed(() =>
  Object.entries(INVOICE_STATUS_MAP as Record<string, StatusConfigItem>).map(([value, config]) => ({
    value,
    label: config.label || value,
  })),
);

function statusConfig(status: unknown): StatusConfigItem {
  return (INVOICE_STATUS_MAP as Record<string, StatusConfigItem>)[String(status ?? "")] || {};
}

function statusLabel(row: InvoiceRow): string {
  // 本地字典优先：后端 status_label 是「已付」，字典里是「已支付」
  const label = statusConfig(row.status).label;
  return String(label || row.status_label || fieldValue(row.status));
}

function statusTagType(status: unknown): TagType {
  const tagType = statusConfig(status).tagType;
  if (tagType === "success" || tagType === "warning" || tagType === "danger") return tagType;
  if (tagType === "info") return "info";
  return "primary";
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function userName(row: InvoiceRow): string {
  const user = toRecord(row.user);
  return fieldValue(user.nickname || user.display_name || user.email || user.username);
}

/** 与 v3 一致：无产品快照的账单（充值/扣款）兜底到类型文案，不能把 summary 对象塞进插槽 */
function invoiceTitle(row: InvoiceRow): string {
  return fieldValue(
    row.product_full_path ||
      row.combined_display_name ||
      row.product_display_name ||
      row.product_spec_display ||
      row.type_label ||
      INVOICE_TYPE_MAP[String(row.type)],
  );
}

function invoiceSubtitle(row: InvoiceRow): string {
  return fieldValue(toRecord(row.order).order_no || toRecord(row.summary).highlight);
}

/** 账单关联的实例 id（列表行可能是 service 对象，也可能只有 service_id） */
function invoiceServiceId(row: InvoiceRow): string {
  return fieldValue(toRecord(row.service).id ?? toRecord(row.service).service_id ?? row.service_id);
}

const detailUserId = computed(() => {
  const user = toRecord(detailRow.value.user);
  return fieldValue(user.id ?? detailRow.value.user_id);
});

/** 与 v3 一致：有 invoice.manage 权限，且账单处于待支付 / 已逾期 */
function canCancel(row: InvoiceRow): boolean {
  const status = Number(row.status ?? -1);
  return hasPerm(AdminPermissions.INVOICE_MANAGE) && [0, 3].includes(status);
}

async function loadInvoices() {
  const current = ++loadSeq;
  loading.value = true;
  try {
    const [start_date, end_date] = dateRange.value || ["", ""];
    const result = await invoiceApi.list({
      ...toPageParams({ pageNum: pagination.pageNum, pageSize: pagination.pageSize }),
      ...(filters.keyword ? { keyword: filters.keyword.trim() } : {}),
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.status !== "" ? { status: filters.status } : {}),
      ...(start_date ? { start_date } : {}),
      ...(end_date ? { end_date } : {}),
    });
    const page = fromPageResult(result);
    if (current !== loadSeq) return;
    invoices.value = page.list as InvoiceRecord[];
    total.value = page.total;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    if (current === loadSeq) loading.value = false;
  }
}

function fetchInvoices(): void {
  void loadInvoices();
}

function handleSearch() {
  pagination.pageNum = 1;
  void loadInvoices();
}

function handleReset() {
  filters.keyword = "";
  filters.type = "";
  filters.status = "";
  dateRange.value = null;
  pagination.pageNum = 1;
  void loadInvoices();
}

function openDetail(row: InvoiceRow) {
  detailRow.value = row;
  detailHead.value = {
    invoiceNo: String(row.invoice_no || ""),
    statusLabel: statusLabel(row),
    statusType: statusTagType(row.status),
    canCancel: canCancel(row),
    orderId: fieldValue(toRecord(row.order).id ?? row.order_id),
    serviceId: fieldValue(toRecord(row.service).id ?? row.service_id),
  };
  detailVisible.value = true;
}

async function confirmCancel(row: InvoiceRow) {
  try {
    await ElMessageBox.confirm(`确认取消账单「${fieldValue(row.invoice_no)}」吗？`, "取消账单", {
      type: "warning",
      confirmButtonText: "确认取消",
      cancelButtonText: "取消",
    });
  } catch {
    return;
  }

  cancelLoadingId.value = row.id;
  try {
    await invoiceApi.cancel(String(row.id));
    ElMessage.success("已取消账单");
    await loadInvoices();
    // 保持弹窗打开，原地重拉详情（不伪造状态）
    if (detailVisible.value) detailPanelRef.value?.reload();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    cancelLoadingId.value = null;
  }
}

function goOrder(orderId: unknown) {
  if (!orderId || orderId === "-") return;
  detailVisible.value = false;
  router.push(`/admin/finance/orders/${orderId}`);
}

function goUser(userId: unknown) {
  if (!userId || userId === "-") return;
  detailVisible.value = false;
  router.push(`/admin/users/list/${userId}`);
}

function goService(serviceId: unknown) {
  if (!serviceId || serviceId === "-") return;
  detailVisible.value = false;
  router.push(`/admin/services/list/${serviceId}`);
}

/** 缓存页的过期兜底：超过 60s 切回来就静默重取一次 */
const STALE_AFTER_MS = 60_000;
let loadedAt = 0;

async function loadInvoicesFresh(): Promise<void> {
  await loadInvoices();
  loadedAt = Date.now();
}

onMounted(() => {
  // 看板「最近账单」带账单号过来，直接落在筛选结果上
  const keyword = String(route.query.keyword || "").trim();
  if (keyword) filters.keyword = keyword;
  void loadInvoicesFresh();
});

onActivated(() => {
  if (loadedAt && Date.now() - loadedAt > STALE_AFTER_MS) void loadInvoicesFresh();
});
</script>

<style lang="scss" scoped>
// 筛选条在 1280 以上保持单行
.page-filter :deep(.el-form--inline) {
  flex-wrap: nowrap;
}

.page-filter :deep(.el-form-item:last-child) {
  flex-shrink: 0;
  margin-right: 0;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.invoice-detail-dialog__body {
  height: min(68vh, 620px);
}

.dialog-head {
  display: flex;
  gap: 8px;
  align-items: center;
}

.page-filter {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.page-filter :deep(.el-form) {
  flex: 1;
  min-width: 0;
}

// 列表/卡片切换与筛选条同行，贴右侧（v3 是独立工具条，这里省一行高度）
.page-view-switch {
  flex-shrink: 0;
  padding-top: 6px;
  margin-left: auto;
}

.invoice-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 240px;
}

.invoice-card {
  font-size: 13px;
}

.invoice-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.invoice-card__amount {
  margin-top: 6px;
  font-size: 20px;
  font-weight: 600;
}

.invoice-card__sub {
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.invoice-card__divider {
  margin: 10px 0;
}

.invoice-card__row {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  padding: 2px 0;
}

.invoice-card__label {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}

.invoice-card__actions {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  margin-top: 10px;
}
</style>
