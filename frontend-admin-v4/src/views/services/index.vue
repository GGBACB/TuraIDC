<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <div class="page-filter__head">
          <el-form
            :inline="true"
            :model="filters"
            class="page-filter__form"
            @submit.prevent="handleSearch"
          >
            <el-form-item label="关键词">
              <el-input
                v-model="filters.keyword"
                placeholder="实例ID / 主机名 / IP / 用户 / 账单"
                clearable
                style="width: 210px"
                @keyup.enter="handleSearch"
                @clear="handleSearch"
              />
            </el-form-item>
            <el-form-item label="状态">
              <el-select
                v-model="filters.status"
                placeholder="全部"
                clearable
                style="width: 108px"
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
            <el-form-item label="商品类型">
              <el-select
                v-model="filters.productType"
                placeholder="全部"
                clearable
                style="width: 116px"
                @change="handleSearch"
              >
                <el-option
                  v-for="option in PRODUCT_TYPE_OPTIONS"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="用户ID">
              <el-input
                v-model="filters.userId"
                placeholder="用户 ID"
                clearable
                style="width: 96px"
                @keyup.enter="handleSearch"
                @clear="handleSearch"
              />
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
                style="width: 220px"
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

        <!-- 批量操作独立成条：勾选前后只影响这条的出现，不再把筛选行挤到两行 -->
        <div v-if="selectedRows.length" class="page-filter__bulk">
          <span class="page-filter__bulk-text">已选 {{ selectedRows.length }} 项</span>
          <el-button v-if="canBatchHostname" @click="openHostnameDialog">批量设置主机名</el-button>
          <el-button v-if="canBatchRefresh" :loading="batchRefreshing" @click="refreshSelected">
            批量刷新状态
          </el-button>
          <el-button link type="primary" @click="clearSelection">清空选择</el-button>
        </div>
      </div>

      <div v-if="mode === 'card'" v-loading="loading" class="service-card-grid">
        <el-card v-for="row in rows" :key="String(rowId(row))" shadow="never" class="service-card">
          <div class="service-card__head">
            <el-button link type="primary" @click="goConsole(row)">
              实例 #{{ fieldValue(rowId(row)) }}
            </el-button>
            <StatusTag :status="row.status" :map="SERVICE_STATUS_MAP" />
          </div>
          <div class="service-card__name">{{ serviceName(row) }}</div>
          <div class="service-card__amount">{{ formatMoney(row.amount) }}</div>
          <div class="service-card__sub">{{ cycleText(row) }}</div>
          <el-divider class="service-card__divider" />
          <div class="service-card__row">
            <span class="service-card__label">用户</span>
            <span>{{ userName(row) }}</span>
          </div>
          <div class="service-card__row">
            <span class="service-card__label">主机</span>
            <span>{{ hostPrimary(row) }}</span>
          </div>
          <div class="service-card__row">
            <span class="service-card__label">到期</span>
            <span :class="{ 'is-expiring': isExpiringSoon(row.expires_at) }">
              {{ dateText(row.expires_at) }}
            </span>
          </div>
          <div class="service-card__row">
            <span class="service-card__label">开通</span>
            <span>{{ dateText(row.created_at) }}</span>
          </div>
          <div class="service-card__actions">
            <el-button link type="primary" @click="goConsole(row)">控制台</el-button>
            <el-button
              link
              type="primary"
              :loading="refreshingId === rowId(row)"
              @click="refreshRow(row)"
            >
              刷新
            </el-button>
            <el-button link type="primary" :disabled="!userIdOf(row)" @click="goUser(row)">
              用户
            </el-button>
          </div>
        </el-card>
        <el-empty
          v-if="!rows.length && !loading"
          description="没有符合条件的实例"
          :image-size="90"
        />
      </div>

      <div v-else class="page-table-wrapper">
        <el-table
          ref="tableRef"
          v-loading="loading"
          class="page-table"
          :data="rows"
          row-key="id"
          height="100%"
          border
          @selection-change="handleSelectionChange"
          @sort-change="handleSortChange"
        >
          <el-table-column type="selection" width="46" fixed="left" />
          <el-table-column label="实例" min-width="210" fixed="left" show-overflow-tooltip>
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button
                    link
                    type="primary"
                    class="cell-main__title"
                    @click="goConsole(scope.row)"
                  >
                    实例 #{{ fieldValue(rowId(scope.row)) }}
                  </el-button>
                  <span class="cell-main__sub">
                    <template v-if="toRecord(scope.row.invoice).id">
                      发票 #{{ toRecord(scope.row.invoice).id }}
                      <template v-if="toRecord(scope.row.invoice).invoice_no">
                        · 发票号 {{ toRecord(scope.row.invoice).invoice_no }}
                      </template>
                    </template>
                    <template v-else>{{ serviceName(scope.row) }}</template>
                  </span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="主机信息" min-width="200" show-overflow-tooltip>
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">{{ hostPrimary(scope.row) }}</span>
                  <span class="cell-main__sub">{{ hostSecondary(scope.row) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="用户" min-width="170" show-overflow-tooltip>
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button
                    link
                    type="primary"
                    class="cell-main__title"
                    :disabled="!userIdOf(scope.row)"
                    @click="goUser(scope.row)"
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
          <el-table-column label="商品" min-width="200" show-overflow-tooltip>
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button
                    link
                    type="primary"
                    class="cell-main__title"
                    @click="goConsole(scope.row)"
                  >
                    {{ productText(scope.row) }}
                  </el-button>
                  <span class="cell-main__sub">{{ fieldValue(scope.row.domain) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100" align="center">
            <template #default="scope">
              <StatusTag :status="scope.row.status" :map="SERVICE_STATUS_MAP" />
            </template>
          </el-table-column>
          <el-table-column label="金额" width="120" prop="amount" sortable="custom">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">{{ formatMoney(scope.row.amount) }}</span>
                  <span class="cell-main__sub">{{ cycleText(scope.row) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="到期时间" width="170" prop="expires_at" sortable="custom">
            <template #default="scope">
              <span
                class="cell-sub"
                :class="{ 'is-expiring': isExpiringSoon(scope.row.expires_at) }"
              >
                {{ dateText(scope.row.expires_at) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="170" prop="created_at" sortable="custom">
            <template #default="scope">
              <span class="cell-sub">{{ dateText(scope.row.created_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="180" fixed="right" align="center">
            <template #default="scope">
              <div class="row-actions">
                <el-button link type="primary" @click="goConsole(scope.row)">进入控制台</el-button>
                <el-button
                  link
                  type="primary"
                  :loading="refreshingId === rowId(scope.row)"
                  @click="refreshRow(scope.row)"
                >
                  刷新
                </el-button>
                <el-button
                  link
                  type="primary"
                  :disabled="!userIdOf(scope.row)"
                  @click="goUser(scope.row)"
                >
                  用户
                </el-button>
              </div>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的实例" :image-size="90" />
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
        @pagination="fetchList"
      />
    </el-card>

    <el-dialog
      v-model="hostnameVisible"
      title="批量设置自定义主机名"
      width="880px"
      destroy-on-close
    >
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="留空即清除该实例的自定义主机名；只有填写的实例才会被提交"
        class="hostname-tip"
      />
      <el-table :data="hostnameRows" row-key="serviceId" border max-height="420">
        <el-table-column label="实例" width="90">
          <template #default="scope">
            <el-button
              link
              type="primary"
              @click="goConsoleById(scope.row.serviceId, scope.row.userId)"
            >
              {{ scope.row.serviceId }}
            </el-button>
          </template>
        </el-table-column>
        <el-table-column label="实例信息" min-width="220" show-overflow-tooltip>
          <template #default="scope">
            <div class="cell-main">
              <span class="cell-main__text">
                <span class="cell-main__title">{{ scope.row.serviceName }}</span>
                <span class="cell-main__sub">{{ scope.row.productName }}</span>
                <span class="cell-main__sub">{{ scope.row.userName }}</span>
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="当前值" min-width="160" show-overflow-tooltip>
          <template #default="scope">
            <div class="cell-main">
              <span class="cell-main__text">
                <span>{{ fieldValue(scope.row.currentDomain) }}</span>
                <span v-if="scope.row.currentHostname" class="cell-main__sub">
                  自定义：{{ scope.row.currentHostname }}
                </span>
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="目标主机名" min-width="230">
          <template #default="scope">
            <el-input
              v-model="scope.row.hostname"
              clearable
              maxlength="200"
              placeholder="留空表示清除自定义主机名"
            />
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="hostnameVisible = false">取消</el-button>
        <el-button type="primary" :loading="hostnameSubmitting" @click="submitHostnames">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from "vue-router";
import { userApi } from "@/api/users";
import { serviceApi } from "@/api/services";
import { AdminPermissions } from "@/api/auth";
import { useViewMode } from "@/composables/useViewMode";
import { SERVICE_STATUS_MAP } from "@/shared/statusConfig";
import { fromPageResult, toPageParams } from "@/utils/pagination";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import { hasPerm } from "@/utils/permission";
import request from "@/utils/request";

type Row = Record<string, unknown>;

interface StatusConfigItem {
  label?: string;
  tagType?: string;
}

interface HostnameRow {
  serviceId: number;
  userId: number;
  serviceName: string;
  productName: string;
  userName: string;
  currentDomain: string;
  currentHostname: string;
  hostname: string;
}

const router = useRouter();
const { mode } = useViewMode("table");

const rows = ref<Row[]>([]);
const total = ref(0);
const loading = ref(false);
const tableRef = ref<{ clearSelection: () => void } | null>(null);
const selectedRows = ref<Row[]>([]);
const refreshingId = ref<unknown>(null);
const batchRefreshing = ref(false);

const filters = reactive({ keyword: "", status: "", productType: "", userId: "" });
const dateRange = ref<[string, string] | null>(null);
const pagination = reactive({ pageNum: 1, pageSize: 20 });

/**
 * 商品类型下拉：取值与后端 ProductType::BUSINESS_TYPE_ITEMS 一致。
 * 后端没有公开的「已启用业务类型」轻量接口，这里用内置枚举兜底，
 * 运营新增的自定义类型仍可用关键词搜到。
 */
const PRODUCT_TYPE_OPTIONS = [
  { value: "cloud_server", label: "云服务器" },
  { value: "game_cloud", label: "游戏云" },
  { value: "cloud_desktop", label: "云电脑" },
  { value: "bare_metal", label: "裸金属" },
  { value: "cdn", label: "CDN" },
  { value: "web_hosting", label: "虚拟主机" },
  { value: "physical_machine", label: "物理机" },
  { value: "other", label: "其他" },
];

const statusOptions = computed(() =>
  Object.entries(SERVICE_STATUS_MAP as Record<string, StatusConfigItem>).map(([value, config]) => ({
    value,
    label: config.label || value,
  })),
);

/** 批量刷新走 /refresh-statuses，后端挂在 user.manage 上 */
const canBatchRefresh = computed(() => hasPerm(AdminPermissions.USER_MANAGE));

/** 批量改主机名走 /services/custom-hostnames/batch，后端挂在 service.manage 上（未进 auth.ts 常量表） */
const canBatchHostname = computed(() => hasPerm("service.manage"));

// ── 单元格取值 ──
function toRecord(value: unknown): Row {
  return value && typeof value === "object" ? (value as Row) : {};
}

function rowId(row: Row): unknown {
  return row.service_id ?? row.id;
}

function userIdOf(row: Row): unknown {
  return toRecord(row.user).id ?? row.user_id;
}

function userName(row: Row): string {
  const user = toRecord(row.user);
  return fieldValue(
    user.username || user.nickname || user.email || (userIdOf(row) ? `用户 #${userIdOf(row)}` : ""),
  );
}

function productText(row: Row): string {
  const product = toRecord(row.product);
  return fieldValue(
    row.product_full_path ||
      row.product_display_name ||
      product.display_name ||
      product.name ||
      (row.product_id ? `商品 #${row.product_id}` : ""),
  );
}

function serviceName(row: Row): string {
  return fieldValue(row.name || row.custom_service_name || productText(row));
}

function hostPrimary(row: Row): string {
  const ips = Array.isArray(row.host_ips) ? (row.host_ips as unknown[]) : [];
  if (ips.length) return ips.map((item) => String(item)).join(" / ");
  const dedicated = String(row.dedicated_ip || toRecord(row.upstream).dedicated_ip || "").trim();
  return dedicated ? dedicated : "未绑定主机";
}

function hostSecondary(row: Row): string {
  const parts: string[] = [];
  const upstreamId = row.upstream_host_id_text || row.upstream_host_id;
  if (upstreamId) parts.push(`上游 ${String(upstreamId)}`);
  const username = row.host_username || toRecord(row.connection).username;
  if (username) parts.push(`登录 ${String(username)}`);
  return parts.length ? parts.join(" · ") : "—";
}

function cycleText(row: Row): string {
  return fieldValue(row.billing_cycle_label || row.billing_cycle);
}

/** 时间列一律单行显示；后端已给 'YYYY-MM-DD HH:mm:ss' 时不再二次解析 */
function dateText(value: unknown): string {
  if (!value) return "-";
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)) return text;
  return formatDateTime(value);
}

function isExpiringSoon(value: unknown): boolean {
  if (!value) return false;
  const time = new Date(String(value).replace(/-/g, "/")).getTime();
  if (Number.isNaN(time)) return false;
  const diff = time - Date.now();
  return diff > 0 && diff < 7 * 24 * 3600 * 1000;
}

// ── 取数 ──
let loadSeq = 0;

async function loadList(): Promise<void> {
  // 慢网下旧响应会覆盖新结果，用序号丢弃过期请求
  const seq = ++loadSeq;
  loading.value = true;
  try {
    const [start_date, end_date] = dateRange.value || ["", ""];
    const result = await serviceApi.list({
      ...toPageParams({ pageNum: pagination.pageNum, pageSize: pagination.pageSize }),
      ...(filters.keyword.trim() ? { keyword: filters.keyword.trim() } : {}),
      ...(filters.status !== "" ? { status: filters.status } : {}),
      ...(filters.productType ? { product_type: filters.productType } : {}),
      ...(filters.userId.trim() ? { user_id: filters.userId.trim() } : {}),
      ...(start_date ? { start_date } : {}),
      ...(end_date ? { end_date } : {}),
    });
    const page = fromPageResult(result);
    if (seq !== loadSeq) return;
    rows.value = page.list;
    total.value = page.total;
    // 换页 / 换条件后旧的勾选已经不在当前列表里，继续留着会误刷别的实例
    clearSelection();
  } catch {
    // 失败提示由请求层统一给出，保留上次结果
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function fetchList(): void {
  void loadList();
}

function handleSearch(): void {
  pagination.pageNum = 1;
  void loadList();
}

function handleReset(): void {
  filters.keyword = "";
  filters.status = "";
  filters.productType = "";
  filters.userId = "";
  dateRange.value = null;
  pagination.pageNum = 1;
  void loadList();
}

/**
 * 排序只作用于当前页：后端列表接口固定 `orderByDesc(id)`，没有 sort 参数，
 * 传一个假的排序字段不会生效，反而让人以为全局已排序。这里显式按页内排序，
 * 取消排序时重新取数回到后端默认顺序。
 */
function handleSortChange(payload: { prop?: string | null; order?: string | null }): void {
  const { prop, order } = payload;
  if (!prop || !order) {
    void loadList();
    return;
  }
  const factor = order === "ascending" ? 1 : -1;
  const compare = (left: Row, right: Row): number => {
    const a = left[prop];
    const b = right[prop];
    if (prop === "amount") return (Number(a) - Number(b)) * factor;
    return String(a ?? "").localeCompare(String(b ?? "")) * factor;
  };
  rows.value = [...rows.value].sort(compare);
}

function handleSelectionChange(selection: Row[]): void {
  selectedRows.value = selection;
}

function clearSelection(): void {
  selectedRows.value = [];
  tableRef.value?.clearSelection();
}

// ── 行操作 ──
function goConsole(row: Row): void {
  goConsoleById(rowId(row), userIdOf(row));
}

function goConsoleById(serviceId: unknown, userId: unknown): void {
  if (!Number(serviceId)) return;
  // 详情页只按 serviceId 定位，userId 由详情页自己按记录回查，这里不再拼 query
  void router.push({
    path: `/admin/services/list/${Number(serviceId)}`,
    query: userId ? { user: String(userId) } : undefined,
  });
}

function goUser(row: Row): void {
  const userId = userIdOf(row);
  if (!userId) return;
  void router.push(`/admin/users/list/${String(userId)}`);
}

/** 单个实例刷新：只回写后端回传的状态字段，不整行替换（列表里的用户/商品快照不需要重拉） */
async function refreshRow(row: Row): Promise<void> {
  const userId = userIdOf(row);
  const serviceId = rowId(row);
  if (!userId || !serviceId) return;
  refreshingId.value = serviceId;
  try {
    const payload = await serviceApi.remoteStatus(
      userId as string | number,
      serviceId as string | number,
    );
    const patch = toRecord(toRecord(payload).service ?? payload);
    row.status = patch.status ?? row.status;
    row.status_label = patch.status_label ?? row.status_label;
    const upstream = toRecord(patch.upstream);
    if (upstream.dedicated_ip) {
      row.dedicated_ip = upstream.dedicated_ip;
      row.upstream = { ...toRecord(row.upstream), ...upstream };
    }
    ElMessage.success("实例状态已刷新");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    refreshingId.value = null;
  }
}

/**
 * 批量刷新：后端只有「按用户」的批量端点（/users/{user}/services/refresh-statuses），
 * 所以先把勾选的实例按归属用户分组，每个用户发一次请求，避免逐台串行打上游。
 */
async function refreshSelected(): Promise<void> {
  const grouped = new Map<string, Array<string | number>>();
  for (const row of selectedRows.value) {
    const userId = userIdOf(row);
    const serviceId = rowId(row);
    if (!userId || !serviceId) continue;
    const key = String(userId);
    const list = grouped.get(key) || [];
    list.push(serviceId as string | number);
    grouped.set(key, list);
  }
  if (!grouped.size) {
    ElMessage.warning("选中的实例缺少归属用户，无法刷新");
    return;
  }

  batchRefreshing.value = true;
  try {
    let refreshed = 0;
    for (const [userId, serviceIds] of grouped) {
      const payload = await userApi.refreshServiceStatuses(userId, serviceIds);
      const result = toRecord(toRecord(payload).result ?? payload);
      refreshed += Number(result.refreshed_count ?? serviceIds.length);
    }
    ElMessage.success(`已刷新 ${refreshed} 台实例状态`);
    await loadList();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    batchRefreshing.value = false;
  }
}

// ── 批量设置自定义主机名（v3 同款入口） ──
const hostnameVisible = ref(false);
const hostnameSubmitting = ref(false);
const hostnameRows = ref<HostnameRow[]>([]);

function openHostnameDialog(): void {
  if (!selectedRows.value.length) {
    ElMessage.warning("请先勾选需要设置主机名的实例");
    return;
  }
  hostnameRows.value = selectedRows.value.map((row) => ({
    serviceId: Number(rowId(row) || 0),
    userId: Number(userIdOf(row) || 0),
    serviceName: `实例 #${fieldValue(rowId(row))}`,
    productName: productText(row),
    userName: userName(row),
    currentDomain: String(row.domain || ""),
    currentHostname: String(row.custom_hostname || ""),
    hostname: String(row.custom_hostname || ""),
  }));
  hostnameVisible.value = true;
}

async function submitHostnames(): Promise<void> {
  if (!hostnameRows.value.length) return;
  hostnameSubmitting.value = true;
  try {
    // 后端 BatchUpdateServiceCustomHostnameRequest 只认 { items: [{ service_id, hostname }] }，
    // 与 @/api/services 里 batchCustomHostnames 的入参形状不一致（那样发会 422），
    // 所以这里按后端契约直接发；api 修好后可换回 serviceApi。
    await request({
      url: "/v2/admin/services/custom-hostnames/batch",
      method: "post",
      data: {
        items: hostnameRows.value.map((row) => ({
          service_id: Number(row.serviceId || 0),
          hostname: row.hostname.trim(),
        })),
      },
    });
    ElMessage.success("自定义主机名已更新");
    hostnameVisible.value = false;
    await loadList();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    hostnameSubmitting.value = false;
  }
}

onMounted(() => {
  void loadList();
});
</script>

<style lang="scss" scoped>
// 筛选条单行：表单占满左侧，批量操作与视图切换贴最右
/* 筛选行固定、批量条单独一行：勾选时只多一条，不改筛选控件的排列 */
.page-filter {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.page-filter__head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.page-filter__bulk {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 12px;
  background: var(--el-color-primary-light-9);
  border-radius: var(--el-border-radius-base);
}

.page-filter__bulk-text {
  margin-right: 4px;
  font-size: 13px;
  color: var(--el-color-primary);
}

.page-filter :deep(.el-form) {
  flex: 1;
  min-width: 0;
}

.page-filter :deep(.el-form--inline) {
  flex-wrap: wrap;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.page-filter :deep(.el-form-item:last-child) {
  flex-shrink: 0;
  margin-right: 0;
}

.page-filter__form {
  flex: 1;
  min-width: 0;
}

.page-view-switch {
  flex-shrink: 0;
}

// 快要到期的实例用警示色提示，和 v3 的 expiring-soon 一致
.is-expiring {
  color: var(--el-color-warning);
}

.service-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  grid-auto-rows: max-content;
  gap: 12px;
  align-content: start;
  min-width: 0;
  min-height: 240px;
  overflow: auto;
}

.service-card {
  font-size: 13px;
}

.service-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.service-card__name {
  margin-top: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.service-card__amount {
  margin-top: 4px;
  font-size: 20px;
  font-weight: 600;
}

.service-card__sub {
  margin-top: 2px;
  color: var(--el-text-color-secondary);
}

.service-card__divider {
  margin: 10px 0;
}

.service-card__row {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  padding: 2px 0;
}

.service-card__label {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}

.service-card__actions {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  margin-top: 10px;
}

.hostname-tip {
  margin-bottom: 12px;
}

// 操作列三个行内按钮在 180px 内要放得下，未选中时不留白
.row-actions :deep(.el-button.is-link) {
  padding: 0 2px;
}
</style>
