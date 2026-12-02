<template>
  <div class="page-container">
    <el-card class="redis-card" shadow="never">
      <div class="redis-toolbar">
        <el-button :loading="loading" @click="loadStatus">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button
          v-if="canManage"
          class="redis-toolbar__main"
          type="warning"
          plain
          :loading="flushing"
          :disabled="!status.available"
          @click="handleFlushCache"
        >
          清理缓存
        </el-button>
      </div>

      <el-alert
        v-if="!status.available"
        class="redis-alert"
        type="error"
        :closable="false"
        show-icon
        :title="unavailableMessage"
      />
      <el-alert
        v-else
        class="redis-alert"
        type="info"
        :closable="false"
        show-icon
        title="Redis 连接参数由 .env 决定（REDIS_HOST / REDIS_PORT / REDIS_PASSWORD 等），修改后需重启 PHP 并执行 config:clear 才会生效，因此本页只做只读监控。"
      />

      <div class="redis-summary">
        <span>客户端：{{ status.client || "-" }}</span>
        <span>缓存驱动：{{ status.cache_store || "-" }}</span>
        <span>键前缀：{{ status.prefix || "（无）" }}</span>
        <span>版本：{{ serverValue("redis_version") || "-" }}</span>
        <span>运行时长：{{ formatUptime(status.stats.uptime_in_days) }}</span>
        <span>在线客户端：{{ status.stats.connected_clients ?? 0 }}</span>
        <span>内存占用：{{ status.memory.used_memory_human || "-" }}</span>
        <span>峰值内存：{{ status.memory.used_memory_peak_human || "-" }}</span>
        <span>内存碎片率：{{ formatRatio(status.memory.mem_fragmentation_ratio) }}</span>
        <span>缓存命中率：{{ formatRatio(status.stats.hit_rate) }}</span>
      </div>

      <div class="redis-section-title">连接状态</div>
      <div class="redis-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="status.connections"
          row-key="name"
          height="100%"
          border
        >
          <el-table-column label="连接" min-width="180" prop="name" />
          <el-table-column label="库序号" min-width="100" align="center" prop="database" />
          <el-table-column label="状态" min-width="100" align="center">
            <template #default="scope">
              <el-tag :type="scope.row.connected ? 'success' : 'danger'" effect="light">
                {{ scope.row.connected ? "正常" : "异常" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="说明" min-width="240">
            <template #default="scope">{{ fieldValue(scope.row.message) }}</template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有读到 Redis 连接信息" :image-size="90" />
          </template>
        </el-table>
      </div>

      <template v-if="status.keyspace.length">
        <div class="redis-section-title">键空间</div>
        <div class="redis-table-wrapper redis-table-wrapper--keyspace">
          <el-table
            v-loading="loading"
            class="page-table"
            :data="status.keyspace"
            row-key="database"
            height="100%"
            border
          >
            <el-table-column label="库" min-width="100" align="center">
              <template #default="scope">db{{ scope.row.database }}</template>
            </el-table-column>
            <el-table-column label="键数量" min-width="140">
              <template #default="scope">{{ formatNumber(scope.row.keys) }}</template>
            </el-table-column>
            <el-table-column label="过期键" min-width="140">
              <template #default="scope">{{ formatNumber(scope.row.expires) }}</template>
            </el-table-column>
            <el-table-column label="平均 TTL" min-width="140">
              <template #default="scope">{{ formatTtl(scope.row.avg_ttl) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </template>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { Refresh } from "@element-plus/icons-vue";
import type { RedisStatus } from "@/api/system";
import { redisApi, SystemPermissions } from "@/api/system";
import { fieldValue } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

defineOptions({ name: "AdminRedisStatus" });

const loading = ref(false);
const flushing = ref(false);
const status = ref<RedisStatus>({
  available: false,
  client: "",
  prefix: "",
  cache_store: "",
  connections: [],
  server: {},
  keyspace: [],
  memory: {},
  stats: {},
});

const canManage = computed(() => hasPerm(SystemPermissions.DATABASE_MANAGE));

/** 有 client 说明 PHP 侧扩展在，只是没连上；两者都没有是没装扩展 */
const unavailableMessage = computed(() =>
  status.value.client
    ? "Redis 未连接成功，请检查 .env 中的 REDIS_HOST / REDIS_PORT / REDIS_PASSWORD 与服务进程状态。"
    : "PHP 未安装 redis 扩展，缓存与队列无法使用 Redis。",
);

async function loadStatus(): Promise<void> {
  loading.value = true;
  try {
    const payload = await redisApi.status();
    status.value = {
      available: Boolean(payload.available),
      client: String(payload.client || ""),
      prefix: String(payload.prefix || ""),
      cache_store: String(payload.cache_store || ""),
      connections: Array.isArray(payload.connections) ? payload.connections : [],
      server: payload.server && typeof payload.server === "object" ? payload.server : {},
      keyspace: Array.isArray(payload.keyspace) ? payload.keyspace : [],
      memory: payload.memory && typeof payload.memory === "object" ? payload.memory : {},
      stats: payload.stats && typeof payload.stats === "object" ? payload.stats : {},
    };
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

async function handleFlushCache(): Promise<void> {
  const confirmed = await ElMessageBox.confirm(
    "将清空缓存库中的全部键，站点会重新从数据库加载配置。确认继续？",
    "清理缓存",
    { confirmButtonText: "确认清理", cancelButtonText: "取消", type: "warning" },
  ).catch(() => false);
  if (!confirmed) return;

  flushing.value = true;
  try {
    const result = await redisApi.flushCache();
    ElMessage.success(String(result.message || "缓存已清理"));
    await loadStatus();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    flushing.value = false;
  }
}

function serverValue(key: string): string {
  return String(status.value.server?.[key] ?? "");
}

function formatNumber(value: number): string {
  return Number(value || 0).toLocaleString("zh-CN");
}

function formatRatio(value: unknown): string {
  return `${(Number(value || 0) * 100).toFixed(1)}%`;
}

function formatUptime(days: unknown): string {
  const total = Number(days || 0);
  return total > 0 ? `${total} 天` : "-";
}

function formatTtl(ms: number): string {
  const value = Number(ms || 0);
  if (value <= 0) return "-";
  if (value >= 1000) return `${Math.round(value / 1000)} 秒`;
  return `${value} 毫秒`;
}

onMounted(loadStatus);
</script>

<style lang="scss" scoped>
.redis-card {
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
    overflow: auto;
  }
}

.redis-toolbar {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;

  // 破坏性操作靠右，刷新留在左边
  &__main {
    margin-left: auto;
  }
}

.redis-alert {
  flex-shrink: 0;
  margin-bottom: 16px;
}

.redis-summary {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.redis-section-title {
  flex-shrink: 0;
  margin: 16px 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.redis-table-wrapper {
  flex-shrink: 0;
  height: 220px;
  overflow: hidden;

  &--keyspace {
    height: 180px;
  }
}
</style>
