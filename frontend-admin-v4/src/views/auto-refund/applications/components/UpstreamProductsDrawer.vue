<template>
  <el-drawer v-model="visibleModel" :size="drawerSize" @closed="emit('close')">
    <template #header>
      <div class="drawer-head">上游机器对账</div>
    </template>

    <div class="upstream">
      <p class="upstream__hint">
        上游账号名下的全部机器与本地绑定情况；未绑定的机器用户看不到，也不能申请退款。
      </p>

      <div class="upstream__toolbar">
        <el-input
          v-model="keyword"
          placeholder="搜索 hostid / 域名 / IP / 实例"
          clearable
          style="width: 260px"
        />
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>

      <el-alert v-if="error" type="error" :closable="false" show-icon :title="error" />
      <el-alert
        v-if="upstreamError"
        type="warning"
        :closable="false"
        show-icon
        :title="upstreamError"
      />
      <p v-if="!loading && !error" class="upstream__summary">{{ summaryText }}</p>

      <el-table v-if="rows.length" v-loading="loading" :data="rows" row-key="hostid" border size="small">
        <el-table-column label="上游 hostid" width="120">
          <template #default="scope">
            <span class="upstream__mono">{{ fieldValue(scope.row.hostid) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="上游产品" min-width="140" show-overflow-tooltip>
          <template #default="scope">{{ fieldValue(scope.row.product_name) }}</template>
        </el-table-column>
        <el-table-column label="域名 / IP" min-width="170">
          <template #default="scope">
            <div class="upstream__stack">
              <span class="upstream__stack-title">{{ fieldValue(scope.row.domain) }}</span>
              <span class="upstream__stack-sub">{{ fieldValue(scope.row.ip) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="上游到期" width="120">
          <template #default="scope">{{ dateText(scope.row.next_due_date) }}</template>
        </el-table-column>
        <el-table-column label="本地实例" min-width="230">
          <template #default="scope">
            <div class="upstream__stack">
              <el-button
                v-if="isEntityId(scope.row.service_id)"
                link
                type="primary"
                @click="goService(scope.row.service_id)"
              >
                {{ fieldValue(scope.row.service_name) }}
              </el-button>
              <span v-else class="upstream__stack-title">
                {{ boundLabel(scope.row as AutoRefundUpstreamProduct) }}
              </span>
              <span class="upstream__stack-sub">
                {{ localBindingText(scope.row as AutoRefundUpstreamProduct) }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="绑定情况" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="scope.row.bound ? 'success' : 'info'" effect="light" size="small">
              {{ scope.row.bound ? "已绑定" : "未绑定" }}
            </el-tag>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="上游未返回机器" :image-size="80" />
        </template>
      </el-table>
      <el-empty v-else-if="!loading" description="上游未返回机器" :image-size="80" />
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { useMediaQuery } from "@vueuse/core";
import { useRouter } from "vue-router";
import { autoRefundApi, type AutoRefundUpstreamProduct, type AutoRefundUpstreamProducts } from "@/api/autoRefund";
import { fieldValue, formatDateTime } from "@/utils/format";

const props = withDefaults(defineProps<{ visible?: boolean }>(), { visible: false });

const emit = defineEmits<{
  (event: "update:visible", value: boolean): void;
  (event: "close"): void;
}>();

const router = useRouter();
const isMobile = useMediaQuery("(max-width: 768px)");
const drawerSize = computed(() => (isMobile.value ? "100%" : "920px"));

const visibleModel = computed({
  get: () => props.visible,
  set: (value: boolean) => emit("update:visible", value),
});

const loading = ref(false);
const error = ref("");
const keyword = ref("");
const data = ref<AutoRefundUpstreamProducts | null>(null);

const upstreamError = computed(() => {
  const message = data.value?.upstream_error || "";
  return message ? `上游接口返回异常：${message}` : "";
});

/** 本地过滤：上游一次给全量机器，按当前列出，不再为此加一次请求 */
const rows = computed<AutoRefundUpstreamProduct[]>(() => {
  const list = data.value?.list || [];
  const key = keyword.value.trim().toLowerCase();
  if (!key) return list;

  return list.filter((row) =>
    [row.hostid, row.product_name, row.domain, row.ip, row.service_name, userLabel(row)]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(key)),
  );
});

const summaryText = computed(() => {
  const payload = data.value;
  if (!payload) return "";
  return `共 ${payload.total} 台，已绑定 ${payload.bound} 台，未绑定 ${payload.unbound} 台`;
});

function isEntityId(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  const text = String(value);
  return text !== "0" && text !== "-";
}

function userLabel(row: AutoRefundUpstreamProduct): string {
  const user = row.user;
  return fieldValue(user?.display_name || user?.nickname || user?.email || user?.phone);
}

/** 本地绑定信息：实例 ID + 归属用户，两行足够，不再单开一列挤掉对账主体 */
function localBindingText(row: AutoRefundUpstreamProduct): string {
  if (!row.bound) return "-";

  const user = row.user;
  const email = user?.email && user.email !== userLabel(row) ? ` · ${user.email}` : "";
  return `实例 ID ${fieldValue(row.service_id)} · ${userLabel(row)}${email}`;
}

function boundLabel(row: AutoRefundUpstreamProduct): string {
  return row.bound ? fieldValue(row.service_name) : "未绑定";
}

/** 上游到期日常常只有日期：原样展示，别让时区把它变成 08:00:00 */
function dateText(value: unknown): string {
  const text = fieldValue(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : formatDateTime(value);
}

function goService(serviceId: unknown) {
  if (!isEntityId(serviceId)) return;
  router.push(`/admin/services/list/${serviceId}`);
}

async function load() {
  loading.value = true;
  error.value = "";
  try {
    data.value = await autoRefundApi.upstreamProducts();
  } catch (err) {
    data.value = null;
    error.value = err instanceof Error ? err.message : "上游机器列表加载失败";
  } finally {
    loading.value = false;
  }
}

// 每次打开都重新拉：对账看的是上游当下状态，缓存上一次的结果没有意义
watch(
  () => props.visible,
  (visible) => {
    if (!visible) return;
    keyword.value = "";
    void load();
  },
  { immediate: true },
);
</script>

<style lang="scss" scoped>
.drawer-head {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.upstream {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upstream__hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--el-text-color-secondary);
}

.upstream__toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}

.upstream__summary {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.upstream__mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}

.upstream__stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.upstream__stack-title {
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 600;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.upstream__stack-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}
</style>
