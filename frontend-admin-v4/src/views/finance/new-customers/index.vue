<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="loadData">
          <el-form-item label="日期区间">
            <el-date-picker
              v-model="filters.dateRange"
              type="daterange"
              range-separator="~"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              unlink-panels
              style="width: 260px"
              @change="loadData"
            />
          </el-form-item>
        </el-form>
        <div class="page-filter__actions">
          <el-button @click="resetCurrentMonth">本月</el-button>
        </div>
      </div>

      <div class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="rows"
          row-key="date"
          height="100%"
          border
        >
          <el-table-column label="日期" min-width="130">
            <template #default="scope">{{ fieldValue(scope.row.date) }}</template>
          </el-table-column>
          <el-table-column label="新增客户" min-width="110">
            <template #default="scope">{{ count(scope.row.new_customers) }}</template>
          </el-table-column>
          <el-table-column label="新订单" min-width="100">
            <template #default="scope">{{ count(scope.row.new_orders) }}</template>
          </el-table-column>
          <el-table-column label="完成" min-width="100">
            <template #default="scope">{{ count(scope.row.completed_orders) }}</template>
          </el-table-column>
          <el-table-column label="新建工单" min-width="110">
            <template #default="scope">{{ count(scope.row.new_tickets) }}</template>
          </el-table-column>
          <el-table-column label="回复工单" min-width="110">
            <template #default="scope">{{ count(scope.row.ticket_replies) }}</template>
          </el-table-column>
          <el-table-column label="取消请求" min-width="110">
            <template #default="scope">{{ count(scope.row.cancel_requests) }}</template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无日报数据" :image-size="90" />
          </template>
        </el-table>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { financeApi, type NewCustomerDailyRecord } from "@/api/finance";
import { fieldValue } from "@/utils/format";

const loading = ref(false);
const rows = ref<NewCustomerDailyRecord[]>([]);
const filters = reactive({ dateRange: currentMonthRange() as [string, string] | null });

function formatDate(date: Date): string {
  const pad = (item: number) => String(item).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 默认区间是本月 1 号到月末：日报最常看的粒度就是当月 */
function currentMonthRange(): [string, string] {
  const now = new Date();
  return [
    formatDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    formatDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  ];
}

function count(value: unknown): number {
  return Number(value ?? 0) || 0;
}

let loadSeq = 0;

async function loadData(): Promise<void> {
  const start_date = filters.dateRange?.[0];
  const end_date = filters.dateRange?.[1];
  if (!start_date || !end_date) {
    ElMessage.warning("请选择起始时间和终止时间");
    return;
  }

  // 连续点「本月」或改区间时，慢返回的旧响应不能覆盖新结果
  const seq = ++loadSeq;
  loading.value = true;
  try {
    const result = await financeApi.newCustomerDailySummary({ start_date, end_date });
    if (seq !== loadSeq) return;
    rows.value = Array.isArray(result?.list) ? result.list : [];
  } catch {
    // 失败提示由请求层统一给出，保留上次结果
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function resetCurrentMonth(): void {
  filters.dateRange = currentMonthRange();
  void loadData();
}

onMounted(() => {
  void loadData();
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

  &:last-child {
    margin-right: 0;
  }
}

// 报表没有新增动作，「本月」就是主操作，贴筛选条最右侧
.page-filter__actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  padding-top: 1px;
  margin-left: auto;
}

@media (width <= 1280px) {
  .page-filter :deep(.el-form--inline) {
    flex-wrap: wrap;
  }
}
</style>
