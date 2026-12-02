<template>
  <div class="page-container">
    <el-card class="db-card" shadow="never">
      <div class="db-toolbar">
        <div class="db-toolbar__actions">
          <el-button
            v-if="canManage"
            type="warning"
            plain
            :loading="optimizing"
            :disabled="coolingDown"
            @click="handleOptimizeAll"
          >
            {{ coolingDown ? `冷却中 ${formatDuration(status.optimization.cooldown_remaining_seconds)}` : "智能优化表" }}
          </el-button>
          <el-button v-if="canManage" type="primary" :loading="exporting" @click="handleExportBackup">
            导出备份
          </el-button>
        </div>
      </div>

      <div class="db-summary">
        <span>数据库：{{ status.database || "-" }}</span>
        <span>表数量：{{ status.total_count }}</span>
        <span>总行数：{{ formatNumber(status.total_rows) }}</span>
        <span>总大小：{{ formatSizeMb(status.total_size_mb) }}</span>
        <span>
          建议优化：{{ status.optimization.candidate_count }} 张，预计回收
          {{ formatSizeMb(status.optimization.estimated_reclaimable_mb) }}
        </span>
        <span v-if="coolingDown">上次优化：{{ status.optimization.last_optimized_at || "-" }}</span>
      </div>

      <div class="db-candidates">
        <span class="db-candidates__label">候选表：</span>
        <template v-if="status.optimization.candidates.length">
          <el-tag
            v-for="candidate in status.optimization.candidates"
            :key="candidate.name"
            type="warning"
            effect="light"
            size="small"
          >
            {{ candidate.name }} · {{ formatSizeMb(candidate.reclaimable_mb) }} ·
            {{ formatPercent(candidate.fragmentation_ratio) }}
          </el-tag>
        </template>
        <span v-else class="db-candidates__empty">暂无达到优化阈值的数据表</span>
      </div>

      <div class="db-table-wrapper">
        <el-table v-loading="loading" class="page-table" :data="status.list" row-key="name" height="100%" border>
          <el-table-column label="表名" min-width="260">
            <template #default="scope">
              <strong class="db-table-name">{{ scope.row.name }}</strong>
            </template>
          </el-table-column>
          <el-table-column label="行数" min-width="140">
            <template #default="scope">{{ formatNumber(scope.row.rows) }}</template>
          </el-table-column>
          <el-table-column label="大小" min-width="140">
            <template #default="scope">{{ formatSizeMb(scope.row.size_mb) }}</template>
          </el-table-column>
          <el-table-column label="更新时间" min-width="180">
            <template #default="scope">
              <span class="cell-sub">{{ fieldValue(scope.row.update_time) }}</span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有读到数据表结构" :image-size="90" />
          </template>
        </el-table>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import type { DatabaseStatus } from "@/api/system";
import { databaseApi, SystemPermissions } from "@/api/system";
import { ApiError } from "@/utils/request";
import { fieldValue } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

defineOptions({ name: "AdminDatabaseStatus" });

const loading = ref(false);
const optimizing = ref(false);
const exporting = ref(false);

const status = ref<DatabaseStatus>({
  database: "",
  list: [],
  total_count: 0,
  total_rows: 0,
  total_size_mb: 0,
  optimization: {
    candidate_count: 0,
    estimated_reclaimable_mb: 0,
    candidates: [],
    cooldown_remaining_seconds: 0,
    last_optimized_at: null,
  },
});

const canManage = computed(() => hasPerm(SystemPermissions.DATABASE_MANAGE));
const coolingDown = computed(() => status.value.optimization.cooldown_remaining_seconds > 0);

async function loadStatus(): Promise<void> {
  loading.value = true;
  try {
    const payload = await databaseApi.status();
    status.value = {
      database: String(payload.database || ""),
      list: (Array.isArray(payload.list) ? payload.list : []).map((item) => ({
        name: String(item.name || ""),
        rows: Number(item.rows || 0),
        size_mb: Number(item.size_mb || 0),
        update_time: item.update_time ? String(item.update_time) : null,
      })),
      total_count: Number(payload.total_count || 0),
      total_rows: Number(payload.total_rows || 0),
      total_size_mb: Number(payload.total_size_mb || 0),
      optimization: {
        candidate_count: Number(payload.optimization?.candidate_count || 0),
        estimated_reclaimable_mb: Number(payload.optimization?.estimated_reclaimable_mb || 0),
        candidates: (payload.optimization?.candidates || []).map((item) => ({
          name: String(item.name || ""),
          reclaimable_mb: Number(item.reclaimable_mb || 0),
          fragmentation_ratio: Number(item.fragmentation_ratio || 0),
        })),
        cooldown_remaining_seconds: Number(payload.optimization?.cooldown_remaining_seconds || 0),
        last_optimized_at: payload.optimization?.last_optimized_at
          ? String(payload.optimization.last_optimized_at)
          : null,
      },
    };
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

async function handleOptimizeAll(): Promise<void> {
  if (!canManage.value) return;

  if (coolingDown.value) {
    ElMessage.warning(
      `数据库优化冷却中，请在 ${formatDuration(status.value.optimization.cooldown_remaining_seconds)} 后重试`,
    );
    return;
  }

  const confirmed = await ElMessageBox.confirm(
    `确认检查全部 ${status.value.total_count} 张表的碎片？仅对可回收空间达到阈值的表执行 OPTIMIZE TABLE；该操作可能短暂锁表，请避开高峰期。`,
    "优化数据表",
    { confirmButtonText: "确认优化", cancelButtonText: "取消", type: "warning" },
  ).catch(() => false);
  if (!confirmed) return;

  optimizing.value = true;
  try {
    const result = await databaseApi.optimize();
    ElMessage.success(String(result.message || "数据表优化完成"));
    await loadStatus();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    optimizing.value = false;
  }
}

async function handleExportBackup(): Promise<void> {
  if (!canManage.value) return;

  const confirmed = await ElMessageBox.confirm(
    "确认导出当前数据库完整 SQL 备份？文件可能较大，导出期间请勿重复点击。",
    "导出数据库备份",
    { confirmButtonText: "确认导出", cancelButtonText: "取消" },
  ).catch(() => false);
  if (!confirmed) return;

  exporting.value = true;
  try {
    await databaseApi.exportBackup();
    ElMessage.success("备份导出已开始下载");
  } catch (error) {
    // 请求层已经提示过的错误不再弹第二次，只有我们自己抛的（后端回了 JSON）才补提示
    if (!(error instanceof ApiError && error.handled)) {
      ElMessage.error(error instanceof Error ? error.message : "导出数据库备份失败");
    }
  } finally {
    exporting.value = false;
  }
}

function formatNumber(value: number): string {
  return Number(value || 0).toLocaleString("zh-CN");
}

function formatSizeMb(value: number): string {
  const size = Number(value || 0);
  if (size >= 1024) return `${(size / 1024).toFixed(2)} GB`;
  return `${size.toFixed(2)} MB`;
}

function formatPercent(value: number): string {
  return `${(Math.max(0, Number(value || 0)) * 100).toFixed(1)}%`;
}

function formatDuration(value: number): string {
  const seconds = Math.max(0, Math.ceil(Number(value || 0)));
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  if (minutes <= 0) return `${remaining} 秒`;
  return remaining > 0 ? `${minutes} 分 ${remaining} 秒` : `${minutes} 分钟`;
}

onMounted(loadStatus);
</script>

<style lang="scss" scoped>
.db-card {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 16px 20px 20px;
  }
}

// 操作按钮靠右，与列表页「主操作最右」同一口径
.db-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  margin-bottom: 14px;

  &__actions {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }
}

.db-summary {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-bottom: 10px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.db-candidates {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 14px;
  font-size: 13px;

  &__label {
    color: var(--el-text-color-regular);
  }

  &__empty {
    color: var(--el-text-color-placeholder);
  }
}

.db-table-wrapper {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.db-table-name {
  font-weight: 600;
  color: var(--el-text-color-primary);
}
</style>
