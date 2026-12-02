<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <!-- 按「谁在等谁」分栏：客服关心的是哪张等自己回复，状态码本身不构成决策 -->
        <el-tabs :model-value="activeBucket" class="ticket-buckets" @tab-change="handleBucketChange">
          <el-tab-pane v-for="bucket in BUCKETS" :key="bucket" :label="bucketLabel(bucket)" :name="bucket" />
        </el-tabs>

        <el-form :inline="true" :model="filters" class="ticket-filter-form" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="搜索工单标题或 ID"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="优先级">
            <el-select
              v-model="filters.priority"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option
                v-for="option in PRIORITY_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="分类">
            <el-select
              v-model="filters.department"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option
                v-for="option in DEPARTMENT_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <span class="ticket-refresh-hint">
            <span class="ticket-refresh-dot" :class="{ 'is-active': syncing }" />
            列表每 30 秒自动刷新
          </span>
          <el-form-item class="filter-switch">
            <el-radio-group v-model="mode" size="small">
              <el-radio-button value="table">列表</el-radio-button>
              <el-radio-button value="card">卡片</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <div v-if="mode === 'card'" v-loading="loading" class="ticket-card-grid">
        <article v-for="item in list" :key="item.id" class="ticket-card" @click="openDetail(item.id)">
          <div class="ticket-card__head">
            <span class="ticket-card__id">#{{ fieldValue(item.id) }}</span>
            <StatusTag :status="item.status" :map="TICKET_STATUS_MAP" />
          </div>
          <h3 class="ticket-card__subject">{{ fieldValue(item.subject) }}</h3>
          <div class="ticket-card__meta">
            <span>{{ userName(item) }}</span>
            <span>处理人：{{ assigneeName(item) }}</span>
          </div>
          <div class="ticket-card__foot">
            <el-tag :type="priorityTagType(item.priority)" effect="light" size="small">
              {{ priorityLabel(item.priority) }}
            </el-tag>
            <el-tag type="info" effect="light" size="small">{{ departmentLabel(item) }}</el-tag>
            <time>{{ formatDateTime(item.updated_at || item.created_at) }}</time>
          </div>
        </article>
        <el-empty v-if="!list.length && !loading" :description="emptyDescription" :image-size="90" />
      </div>

      <div v-else class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="list"
          row-key="id"
          height="100%"
          border
          highlight-current-row
          @row-click="handleRowClick"
        >
          <el-table-column label="单号" min-width="90" fixed="left">
            <template #default="scope">
              <el-button link type="primary" @click.stop="openDetail(scope.row.id)">
                #{{ fieldValue(scope.row.id) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="标题" min-width="260" show-overflow-tooltip>
            <template #default="scope">
              <el-button link type="primary" @click.stop="openDetail(scope.row.id)">
                {{ fieldValue(scope.row.subject) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="用户" min-width="150" show-overflow-tooltip>
            <template #default="scope">
              <el-button link type="primary" @click.stop="goUserDetail(scope.row)">
                {{ userName(scope.row) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="110" align="center">
            <template #default="scope">
              <StatusTag :status="scope.row.status" :map="TICKET_STATUS_MAP" />
            </template>
          </el-table-column>
          <el-table-column label="优先级" min-width="100" align="center">
            <template #default="scope">
              <el-tag :type="priorityTagType(scope.row.priority)" effect="light" size="small">
                {{ priorityLabel(scope.row.priority) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="分类" min-width="110">
            <template #default="scope">{{ departmentLabel(scope.row) }}</template>
          </el-table-column>
          <el-table-column label="更新时间" min-width="170">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.updated_at || scope.row.created_at) }}</span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty :description="emptyDescription" :image-size="90" />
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
        @pagination="handlePageChange"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";
import { TICKET_STATUS_MAP } from "@/shared/statusConfig";
import { useViewMode } from "@/composables/useViewMode";
import { ticketApi, type TicketBucket, type TicketRecord } from "@/api/tickets";
import { fieldValue, formatDateTime } from "@/utils/format";

/** 三个分桶：与后端 status=pending / handled / closed 一一对应 */
const BUCKETS: TicketBucket[] = ["pending", "handled", "closed"];

const BUCKET_LABEL: Record<TicketBucket, string> = {
  pending: "待处理",
  handled: "已处理",
  closed: "已关闭",
};

const BUCKET_EMPTY: Record<TicketBucket, string> = {
  pending: "没有待处理的工单，客户回复后会出现在这里",
  handled: "没有已处理的工单，客服回复后工单会移到这一栏",
  closed: "没有已关闭的工单",
};

/** 优先级文案与配色：后端只给 priority_label，筛选下拉仍需完整清单 */
const PRIORITY_OPTIONS: Array<{ label: string; value: number }> = [
  { label: "低", value: 1 },
  { label: "中", value: 2 },
  { label: "高", value: 3 },
  { label: "紧急", value: 4 },
];

const DEPARTMENT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: "销售", value: "sales" },
  { label: "技术支持", value: "support" },
  { label: "财务", value: "billing" },
  { label: "投诉", value: "abuse" },
];

/** 静默轮询间隔：客服看列表时不必手刷，又不至于把接口打满 */
const POLL_INTERVAL_MS = 30_000;

const router = useRouter();
const route = useRoute();
const { mode } = useViewMode("table");

const loading = ref(false);
/** 静默刷新中：只给刷新提示点打光，不整块 loading，避免翻页/阅读时列表闪白 */
const syncing = ref(false);
const list = ref<TicketRecord[]>([]);
const total = ref(0);
const pagination = reactive({ pageNum: 1, pageSize: 20 });
const filters = reactive({ keyword: "", priority: "" as string | number, department: "" });

/** 当前分桶：从 URL 读，保证从详情页返回时仍停在原来的栏 */
const activeBucket = ref<TicketBucket>(normalizeBucket(route.query.bucket));

/** 各栏角标：待处理要让人一眼看到积压量 */
const counts = reactive<Record<TicketBucket, number>>({ pending: 0, handled: 0, closed: 0 });

const emptyDescription = computed(() => BUCKET_EMPTY[activeBucket.value]);

// 请求竞态防护：分栏与筛选可快速切换，慢的旧响应不得覆盖新列表
let loadSeq = 0;

function bucketLabel(bucket: TicketBucket): string {
  const count = counts[bucket];
  return count > 0 ? `${BUCKET_LABEL[bucket]} (${count})` : BUCKET_LABEL[bucket];
}

/** 归一化分桶：非法/旧链接（例如 status=ongoing）一律回到待处理 */
function normalizeBucket(value: unknown): TicketBucket {
  const raw = String(value ?? "");
  return (BUCKETS as string[]).includes(raw) ? (raw as TicketBucket) : "pending";
}

function priorityLabel(value: unknown): string {
  return PRIORITY_OPTIONS.find((item) => item.value === Number(value))?.label || "—";
}

function priorityTagType(value: unknown): "info" | "success" | "warning" | "danger" {
  const number = Number(value);
  if (number === 2) return "success";
  if (number === 3) return "warning";
  if (number === 4) return "danger";
  // 低优先级用灰色，与 v3 的 default 主题一致
  return "info";
}

/** el-table 单元格拿到的 row 是宽松记录类型，统一在这里收窄成工单行 */
function asTicket(row: unknown): TicketRecord {
  return (row || {}) as TicketRecord;
}

function departmentLabel(row: unknown): string {
  const item = asTicket(row);
  if (item.department_label) return item.department_label;
  return DEPARTMENT_OPTIONS.find((option) => option.value === item.department)?.label || fieldValue(item.department);
}

function userName(row: unknown): string {
  const item = asTicket(row);
  const user = item.user || {};
  return String(user.nickname || user.display_name || user.email || `用户 #${item.user_id ?? "-"}`);
}

function assigneeName(row: unknown): string {
  const item = asTicket(row);
  const assignee = item.assignee || {};
  return String(assignee.nickname || assignee.username || "未指派");
}

async function loadSummary(): Promise<void> {
  try {
    const summary = await ticketApi.summary();
    counts.pending = Number(summary.pending ?? 0);
    counts.handled = Number(summary.handled ?? 0);
    counts.closed = Number(summary.closed ?? 0);
  } catch {
    // 角标失败不影响列表可用性，下一轮轮询会再试
  }
}

async function loadList(options: { silent?: boolean } = {}): Promise<void> {
  const silent = options.silent === true;
  const current = ++loadSeq;

  if (silent) syncing.value = true;
  else loading.value = true;

  try {
    const result = await ticketApi.list({
      status: activeBucket.value,
      page: pagination.pageNum,
      page_size: pagination.pageSize,
      ...(filters.keyword.trim() ? { keyword: filters.keyword.trim() } : {}),
      ...(filters.priority !== "" ? { priority: filters.priority } : {}),
      ...(filters.department ? { department: filters.department } : {}),
    });
    if (current !== loadSeq) return;

    const nextList = Array.isArray(result?.list) ? result.list : [];
    const nextTotal = Number(result?.total ?? 0);

    // 静默刷新且顺序没变时不替换数组：避免表格重渲染把滚动位置顶回去
    const orderUnchanged =
      nextList.length === list.value.length &&
      nextList.every((item, index) => String(item.id) === String(list.value[index]?.id));

    if (!silent || !orderUnchanged || nextTotal !== total.value) list.value = nextList;
    total.value = nextTotal;

    // 静默刷新后数据可能变少，当前页会越界成空页：退回最后一页，别让人以为工单被清空了
    if (silent && nextList.length === 0 && nextTotal > 0) {
      const lastPage = Math.max(1, Math.ceil(nextTotal / pagination.pageSize));
      if (lastPage < pagination.pageNum) {
        pagination.pageNum = lastPage;
        void loadList({ silent: true });
      }
    }
  } catch {
    if (current !== loadSeq) return;
    // 静默刷新失败保持旧数据：每 30 秒弹一次报错比不刷新更烦
    if (silent) return;
    list.value = [];
    total.value = 0;
  } finally {
    if (current === loadSeq) {
      loading.value = false;
      syncing.value = false;
    }
  }
}

function handleSearch(): void {
  pagination.pageNum = 1;
  void loadList();
}

function handleReset(): void {
  filters.keyword = "";
  filters.priority = "";
  filters.department = "";
  pagination.pageNum = 1;
  void loadList();
}

/** 切栏：重置到第一页，并把栏位写进 URL，从详情页返回时不会跳回默认栏 */
function handleBucketChange(value: string | number): void {
  const bucket = normalizeBucket(value);
  if (bucket === activeBucket.value) return;

  activeBucket.value = bucket;
  pagination.pageNum = 1;
  void router.replace({ query: { ...route.query, bucket } });
  void loadSummary();
  void loadList();
}

function handlePageChange(): void {
  void loadList();
}

function handleRowClick(row: unknown): void {
  const item = asTicket(row);
  if (item.id) openDetail(item.id);
}

function openDetail(id: number | string): void {
  void router.push(`/admin/tickets/conversations/${id}`);
}

function goUserDetail(row: unknown): void {
  const item = asTicket(row);
  const userId = item.user?.id ?? item.user_id;
  if (!userId) return;
  void router.push(`/admin/users/list/${userId}`);
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

/** 静默对齐一次：角标与列表同时刷新，都不打断当前操作 */
function syncQuietly(): void {
  void loadSummary();
  void loadList({ silent: true });
}

function startPolling(): void {
  stopPolling();
  pollTimer = setInterval(() => {
    // 后台标签页不刷新，省掉无意义的请求
    if (document.visibilityState !== "visible") return;
    syncQuietly();
  }, POLL_INTERVAL_MS);
}

function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

/** 切回本页立刻对齐，避免先看到一份过期列表 */
function handleVisibilityChange(): void {
  if (document.visibilityState === "visible") syncQuietly();
}

onMounted(() => {
  void loadSummary();
  void loadList();
  startPolling();
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onBeforeUnmount(() => {
  stopPolling();
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});

// 详情页回来时栏位可能已被 URL 改写（浏览器前进/后退），这里跟随同步
watch(
  () => route.query.bucket,
  (value) => {
    const bucket = normalizeBucket(value);
    if (bucket === activeBucket.value) return;
    activeBucket.value = bucket;
    pagination.pageNum = 1;
    void loadList();
  },
);
</script>

<style lang="scss" scoped>
.ticket-buckets {
  margin-bottom: 4px;

  :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }
}

// 筛选条单行：视图切换与搜索/重置一起贴右，搜索默认动作保持在最右
.ticket-filter-form {
  display: flex;
  flex-wrap: nowrap;
  gap: 0;
  align-items: center;

  :deep(.el-form-item) {
    margin-right: 12px;
    margin-bottom: 0;
  }

  :deep(.el-form-item.filter-switch) {
    flex-shrink: 0;
    margin-right: 0;
    margin-left: auto;
  }
}

.ticket-refresh-hint {
  display: inline-flex;
  flex-shrink: 0;
  gap: 6px;
  align-items: center;
  margin-left: 8px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

// 窄屏时筛选条已满，刷新提示让位给筛选控件，避免挤成两行
@media (width <= 1440px) {
  .ticket-refresh-hint {
    display: none;
  }
}

.ticket-refresh-dot {
  width: 6px;
  height: 6px;
  background-color: var(--el-text-color-placeholder);
  border-radius: 50%;
  transition: background-color 0.2s;

  &.is-active {
    background-color: var(--el-color-success);
  }
}

.ticket-card-grid {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 0;
  overflow: auto;
}

.ticket-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  cursor: pointer;
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  transition:
    border-color 0.15s,
    box-shadow 0.15s;

  &:hover {
    border-color: var(--el-color-primary-light-5);
    box-shadow: 0 4px 12px rgb(15 23 42 / 6%);
  }
}

.ticket-card__head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.ticket-card__id {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.ticket-card__subject {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.ticket-card__meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.ticket-card__foot {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-top: auto;

  time {
    margin-left: auto;
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }
}
</style>
