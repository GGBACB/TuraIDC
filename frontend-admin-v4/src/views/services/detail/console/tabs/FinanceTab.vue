<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="tab-head">
          <span class="tab-head__title">财务日志</span>
          <el-button :loading="financeState.loading" @click="loadFinanceLogs">刷新</el-button>
        </div>
      </template>

      <div class="log-summary">
        <span>共 {{ financeState.summary.total_count || financeState.total || 0 }} 条</span>
        <span>收入 ¥{{ formatMoney(financeState.summary.total_in || 0) }}</span>
        <span>支出 ¥{{ formatMoney(financeState.summary.total_out || 0) }}</span>
        <span>退款 ¥{{ formatMoney(financeState.summary.refund_in || 0) }}</span>
      </div>

      <el-empty
        v-if="!financeState.loading && !financeState.list.length"
        :description="financeState.error || '暂无财务记录'"
        :image-size="80"
      />
      <template v-else>
        <el-table v-loading="financeState.loading" :data="financeState.list" row-key="id" size="small" border>
          <el-table-column label="发生时间" min-width="170">
            <template #default="scope">
              {{ formatDateTime(scope.row.occurred_at || scope.row.created_at) }}
            </template>
          </el-table-column>
          <el-table-column label="账单类型" min-width="160">
            <template #default="scope">
              <div class="finance-type">
                <el-tag size="small" :type="resolveFinanceTagTheme(scope.row)" effect="light">
                  {{ resolveFinanceBusinessLabel(scope.row) }}
                </el-tag>
                <span>{{ resolveFinanceEventLabel(scope.row.event_type) || scope.row.display?.badge || '--' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="金额" min-width="120">
            <template #default="scope">
              <span
                class="finance-amount"
                :class="{
                  'is-income': Number(scope.row.change_amount || 0) > 0,
                  'is-outcome': Number(scope.row.change_amount || 0) < 0,
                }"
              >
                {{ Number(scope.row.change_amount || 0) > 0 ? "+" : "" }}¥{{ formatMoney(scope.row.change_amount || 0) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="说明" min-width="240">
            <template #default="scope">
              <div class="finance-summary-cell">
                <strong>{{ resolveFinanceBusinessLabel(scope.row) }}</strong>
                <span>{{ scope.row.remark || scope.row.display?.subtitle || '--' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="关联账单" min-width="160">
            <template #default="scope">{{ scope.row.invoice?.invoice_no || '--' }}</template>
          </el-table-column>
        </el-table>

        <Pagination
          v-if="financeState.total > 0"
          v-model:page="financeState.page"
          v-model:limit="financeState.page_size"
          :total="financeState.total"
          :page-sizes="[10, 20, 50]"
          @pagination="loadFinanceLogs"
        />
      </template>
    </el-card>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import Pagination from "@/components/Pagination/index.vue";
import { formatDateTime, formatMoney } from "@/utils/format";
import { useConsoleTabs } from "../composables/useConsoleTabs";
import {
  resolveFinanceBusinessLabel,
  resolveFinanceEventLabel,
  resolveFinanceTagTheme,
} from "../composables/useConsoleTables";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const serviceId = computed(() => Number(props.serviceId || 0));

const { financeState, loadFinanceLogs } = useConsoleTabs({
  userId: props.userId,
  serviceId,
  onSuccess: () => emit("refresh"),
});

onMounted(() => {
  void loadFinanceLogs();
});
</script>

<style lang="scss" scoped>
.console-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tab-head__title {
  font-size: 14px;
  font-weight: 600;
}

.log-summary {
  display: flex;
  gap: 18px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.finance-type {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
}

.finance-amount {
  font-variant-numeric: tabular-nums;

  &.is-income {
    color: var(--el-color-success);
  }

  &.is-outcome {
    color: var(--el-color-danger);
  }
}

.finance-summary-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-size: 13px;
    font-weight: 500;
  }

  span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
