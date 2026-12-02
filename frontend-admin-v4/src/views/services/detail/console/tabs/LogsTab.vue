<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="tab-head">
          <span class="tab-head__title">操作日志</span>
          <el-button :loading="logsState.loading" @click="loadLogs">刷新</el-button>
        </div>
      </template>

      <div class="log-summary">
        <span>共 {{ logsState.summary.total || logsState.total || 0 }} 条</span>
        <span>今日 {{ logsState.summary.today_total || 0 }} 条</span>
        <span v-if="logsState.summary.latest_created_at">最近 {{ logsState.summary.latest_created_at }}</span>
      </div>

      <el-table v-loading="logsState.loading" :data="logsState.list" row-key="id" size="small" border>
        <el-table-column label="操作时间" min-width="170">
          <template #default="scope">{{ formatDateTime(scope.row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" min-width="140">
          <template #default="scope">{{ fieldValue(scope.row.action_label || scope.row.action) }}</template>
        </el-table-column>
        <el-table-column label="操作详情" min-width="280">
          <template #default="scope">{{ fieldValue(scope.row.summary) }}</template>
        </el-table-column>
        <el-table-column label="操作人" min-width="120">
          <template #default="scope">
            {{ fieldValue(scope.row.actor_name || scope.row.actor_label) }}
          </template>
        </el-table-column>
        <el-table-column label="IP 地址" min-width="140">
          <template #default="scope">{{ fieldValue(scope.row.ip_address) }}</template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无操作日志" :image-size="72" />
        </template>
      </el-table>

      <Pagination
        v-if="logsState.total > 0"
        v-model:page="logsState.page"
        v-model:limit="logsState.page_size"
        :total="logsState.total"
        :page-sizes="[10, 20, 50]"
        @pagination="loadLogs"
      />
    </el-card>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import Pagination from "@/components/Pagination/index.vue";
import { fieldValue, formatDateTime } from "@/utils/format";
import { useConsoleTabs } from "../composables/useConsoleTabs";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const serviceId = computed(() => Number(props.serviceId || 0));

const { logsState, loadLogs } = useConsoleTabs({
  userId: props.userId,
  serviceId,
  onSuccess: () => emit("refresh"),
});

onMounted(() => {
  void loadLogs();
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
</style>
