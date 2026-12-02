<template>
  <el-dialog
    :model-value="visible"
    title="队列任务"
    width="min(860px, 96vw)"
    top="6vh"
    destroy-on-close
    append-to-body
    @close="emit('close')"
  >
    <el-alert
      v-if="connectionMismatch"
      type="warning"
      :closable="false"
      show-icon
      class="queue-drawer-alert"
      :title="`当前队列运行时为 ${connection.runtime}，本页仅能查看 ${connection.inspected} 连接上的任务；两者不一致时此处不代表真实积压。`"
    />

    <div class="queue-drawer-toolbar">
      <el-radio-group v-model="queue" @change="handleQueueChange">
        <el-radio-button value="pending">待执行</el-radio-button>
        <el-radio-button value="failed">已失败</el-radio-button>
      </el-radio-group>
      <el-button
        v-if="queue === 'failed'"
        type="danger"
        plain
        :disabled="total === 0 || clearing"
        :loading="clearing"
        @click="confirmClear"
      >
        清空失败
      </el-button>
    </div>

    <el-alert
      v-if="queue === 'pending'"
      type="info"
      :closable="false"
      show-icon
      class="queue-drawer-alert"
      title="待执行队列只读：其中是尚未运行的业务任务，删除即静默丢弃；卡死的任务重试耗尽后会自动落到「已失败」。"
    />

    <el-table v-loading="loading" :data="rows" row-key="id" border max-height="52vh">
      <el-table-column label="任务" min-width="260">
        <template #default="scope">
          <div class="queue-job-cell">
            <strong>{{ scope.row.display_name }}</strong>
            <span class="queue-job-cell__meta">
              队列: {{ scope.row.queue || "-" }}
              <template v-if="scope.row.uuid"> · UUID: {{ String(scope.row.uuid).slice(0, 8) }}</template>
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="110" align="center">
        <template #default="scope">
          <el-tag size="small" :type="stateTheme(scope.row)" effect="light">{{ stateLabel(scope.row) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="尝试" width="90" align="center">
        <template #default="scope">{{ fieldValue(scope.row.attempts) }}</template>
      </el-table-column>
      <el-table-column label="时间" width="170">
        <template #default="scope">
          <span class="queue-job-time">
            {{ formatDateTime(scope.row.failed_at || scope.row.reserved_at || scope.row.available_at || scope.row.created_at) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" align="center">
        <template #default="scope">
          <el-popconfirm
            v-if="scope.row.kind === 'failed'"
            title="确认删除这条已失败任务？"
            confirm-button-text="删除"
            cancel-button-text="取消"
            @confirm="deleteRow(scope.row)"
          >
            <template #reference>
              <el-button link type="danger">删除</el-button>
            </template>
          </el-popconfirm>
          <span v-else class="queue-job-readonly">只读</span>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无队列任务" :image-size="80" />
      </template>
    </el-table>

    <Pagination
      v-model:page="page"
      v-model:limit="pageSize"
      :total="total"
      :page-sizes="[20, 50, 100]"
      class="queue-drawer-pagination"
      @pagination="load"
    />

    <template #footer>
      <el-button @click="emit('close')">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ArrowLeft } from "@element-plus/icons-vue";
import { logApi, type QueueJobItem } from "@/api/logs";
import { fieldValue, formatDateTime } from "@/utils/format";

type Row = Record<string, unknown>;

const props = defineProps<{
  visible: boolean;
  initialQueue?: "pending" | "failed";
}>();

const emit = defineEmits<{
  (e: "close"): void;
  /** 删除/清空会改变任务计数，通知父级刷新概览卡片 */
  (e: "changed"): void;
}>();

const queue = ref<"pending" | "failed">(props.initialQueue ?? "failed");
const rows = ref<QueueJobItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const clearing = ref(false);
const connection = ref({ runtime: "", inspected: "" });

// 切换页签/翻页是典型的「同一数据槽位重复触发」场景：慢的旧响应晚到会把
// 新页签的数据覆盖掉，必须用请求序号失效旧请求。
let requestSeq = 0;

const connectionMismatch = computed(() => connection.value.runtime !== connection.value.inspected);

watch(
  () => props.visible,
  (visible) => {
    if (!visible) return;
    queue.value = props.initialQueue ?? "failed";
    page.value = 1;
    void load();
  },
);

async function load(): Promise<void> {
  const seq = ++requestSeq;
  loading.value = true;
  try {
    const response = await logApi.schedules.queueJobs({
      queue: queue.value,
      page: page.value,
      page_size: pageSize.value,
    });
    if (seq !== requestSeq) return;
    rows.value = Array.isArray(response.list) ? response.list : [];
    total.value = Number(response.total) || 0;
    connection.value = response.connection || { runtime: "", inspected: "" };
  } catch {
    if (seq !== requestSeq) return;
    rows.value = [];
    total.value = 0;
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

function handleQueueChange(): void {
  page.value = 1;
  void load();
}

function stateTheme(row: Row): "primary" | "warning" | "danger" {
  if (row.kind === "failed") return "danger";
  return row.state === "reserved" ? "warning" : "primary";
}

function stateLabel(row: Row): string {
  if (row.kind === "failed") return "已失败";
  return row.state === "reserved" ? "执行中" : "待执行";
}

function deleteRow(row: Row): void {
  logApi.schedules
    .deleteQueueJob("failed", row.id as string | number)
    .then(() => {
      ElMessage.success("任务已删除");
      emit("changed");
      void load();
    })
    .catch(() => {
      // 失败提示由请求层统一给出
    });
}

async function confirmClear(): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `将删除全部 ${total.value} 条已失败任务及其错误堆栈，不可恢复。确认继续？`,
      "清空已失败队列",
      { type: "warning", confirmButtonText: "确认清空", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  clearing.value = true;
  try {
    const result = await logApi.schedules.clearQueueJobs("failed");
    ElMessage.success(`已清空 ${result.deleted_count} 条失败任务`);
    emit("changed");
    page.value = 1;
    await load();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    clearing.value = false;
  }
}
</script>

<style lang="scss" scoped>
.queue-drawer-alert {
  margin-bottom: 12px;
}

.queue-drawer-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.queue-job-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    white-space: nowrap;
  }
}

.queue-job-cell__meta {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.queue-job-time {
  white-space: nowrap;
}

.queue-job-readonly {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

.queue-drawer-pagination {
  margin-top: 4px;
}
</style>
