<template>
  <div class="page-container service-detail">
    <div class="page-toolbar">
      <div class="page-toolbar__left">
        <div class="page-head-inline">
          <span class="page-header__title">{{ title }}</span>
          <StatusTag
            v-if="!missingUser && !loadFailed"
            :status="service.status"
            :map="SERVICE_STATUS_MAP"
          />
          <span v-if="showServiceIdMeta" class="page-head-inline__meta">
            实例 #{{ serviceId || "-" }}
          </span>
          <template v-if="ownerId">
            <span class="page-head-inline__meta">
              <span class="page-head-inline__sep">·</span>
              用户 #{{ ownerId }}
            </span>
          </template>
        </div>
      </div>
      <div class="page-toolbar__right">
        <el-button :loading="loading" @click="reload()">刷新</el-button>
        <el-button :icon="Back" @click="goBack">返回列表</el-button>
      </div>
    </div>

    <el-card v-if="missingUser || loadFailed" shadow="never" class="detail-empty">
      <el-empty
        :description="
          missingUser
            ? '无法定位该实例的归属用户，请从实例列表重新进入'
            : '实例信息加载失败，请稍后重试'
        "
        :image-size="96"
      >
        <el-button type="primary" @click="goBack">返回实例列表</el-button>
      </el-empty>
    </el-card>

    <template v-else>
      <ConsoleAlerts
        v-if="ownerId"
        class="service-alerts"
        :service="service as unknown as ConsoleServiceDetail"
        :can-manage="canManageConsole"
        @renew="renewVisible = true"
      />

      <!-- 仿火山引擎：左侧主内容（页签），右侧资源摘要栏 -->
      <div class="service-detail__body">
        <div class="service-detail__main">
          <!-- CDN 类产品在 v3 用的是专用面板（节点/域名/回源），不走通用 10 tab -->
          <el-card v-if="isCdn" shadow="never" class="service-tabs-card">
            <CdnConsolePanel
              v-if="ownerId"
              :user-id="ownerId"
              :service-id="serviceId"
              :service="service as unknown as ConsoleServiceDetail"
              :capabilities="capabilities as unknown as ServiceConsoleCapabilities"
              @refresh="reload(true)"
            />
          </el-card>

          <el-card v-else v-loading="loading" shadow="never" class="service-tabs-card">
            <el-tabs v-model="activeTab" class="service-tabs" @tab-change="handleTabChange">
              <el-tab-pane
                v-for="tab in tabItems"
                :key="tab.key"
                :label="tab.label"
                :name="tab.key"
              >
                <component
                  :is="tab.component"
                  v-if="tab.component"
                  :user-id="ownerId"
                  :service-id="serviceId"
                  :service="service"
                  :capabilities="capabilities"
                  @refresh="reload(true)"
                />
                <el-empty v-else description="该页签模块尚未就绪" :image-size="72" />
              </el-tab-pane>
            </el-tabs>
          </el-card>
        </div>

        <aside class="service-detail__aside">
          <el-card shadow="never" class="service-aside-card">
            <el-alert
              v-if="upstreamRemoteError"
              class="mb-12"
              type="error"
              :closable="false"
              show-icon
              :title="`上游返回异常：${upstreamRemoteError}`"
            />
            <ServiceHeaderPanel
              :user-id="ownerId"
              :service-id="serviceId"
              :service="service"
              :loading="loading"
              @refresh="reload(true)"
            >
              <!-- 管理类动作（改名/备注/上游绑定/调价…）上提到顶部操作行，与开关机/续费同排 -->
              <template #actions>
                <ConsoleAdminActions
                  v-if="ownerId"
                  :user-id="ownerId"
                  :service-id="serviceId"
                  :service="service"
                  @refresh="reload(true)"
                />
              </template>
            </ServiceHeaderPanel>
          </el-card>
        </aside>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { Back } from "@element-plus/icons-vue";
import { useRoute, useRouter } from "vue-router";
import { serviceApi } from "@/api/services";
import { SERVICE_STATUS_MAP } from "@/shared/statusConfig";
import { fieldValue } from "@/utils/format";
import ServiceHeaderPanel from "@/views/services/detail/components/ServiceHeaderPanel.vue";
import ConsoleAdminActions from "@/views/services/detail/components/ConsoleAdminActions.vue";
import ConsoleAlerts from "@/views/services/detail/console/ConsoleAlerts.vue";
import CdnConsolePanel from "@/views/services/detail/cdn/CdnConsolePanel.vue";
import { isCdnConsole } from "@/views/services/detail/console/composables/useConsoleCore";
import type {
  ConsoleServiceDetail,
  ServiceConsoleCapabilities,
} from "@/views/services/detail/console/types";
import {
  isPanelConsole,
  normalizeConsoleDetail,
  resolveAvailableTabs,
} from "@/views/services/detail/console/composables/useConsoleCore";

/**
 * 实例详情壳：拿实例 → 拿能力矩阵 → 渲染头部 + 页签。
 *
 * 路由只有 serviceId（/admin/services/list/:id），而所有实例接口都要求「用户 + 实例」双 id，
 * 所以先按 id 回查列表行拿到归属用户，再请求详情与能力；
 * 列表行同时带来详情接口不下发的字段（user、host_ips、connection），合并后头部与页签都能用。
 */
type Row = Record<string, unknown>;

const route = useRoute();
const router = useRouter();

const serviceId = computed(() => {
  const id = Number(route.params.id);
  return Number.isFinite(id) && id > 0 ? id : 0;
});

const service = ref<Row>({});
const renewVisible = ref(false);
/** CDN 产品走专用面板（与 v3 isCdnConsole 同一判定） */
const isCdn = computed(() => isCdnConsole(service.value as unknown as ConsoleServiceDetail));

/**
 * 是否具备控制能力：v3 用 `actions.module_status || upstream.host_id>0`。
 * 之前这里传的是 upstream 对象（恒真），导致只读提示条永远不出现。
 */
const canManageConsole = computed(() => {
  const actions = toRecord(service.value.actions);
  const upstream = toRecord(service.value.upstream);
  return Boolean(actions.module_status) || Number(upstream.host_id || 0) > 0;
});

/** 上游报错必须常驻顶部，只在「配置」页签里看不到 */
const upstreamRemoteError = computed(() => {
  const upstream = toRecord(service.value.upstream);
  return String(upstream.remote_error || "").trim();
});
const listRow = ref<Row>({});
const capabilities = ref<Row>({});
const ownerId = ref("");
const loading = ref(false);
const loadFailed = ref(false);
const missingUser = ref(false);
const activeTab = ref("overview");

function toRecord(value: unknown): Row {
  return value && typeof value === "object" ? (value as Row) : {};
}

/** 标题回落到「实例 #N」时，副信息不再重复同一个编号 */
const showServiceIdMeta = computed(() => title.value !== `实例 #${serviceId.value}`);

const title = computed(() => {
  const product = toRecord(service.value.product);
  return fieldValue(
    service.value.custom_service_name ||
      service.value.name ||
      service.value.product_display_name ||
      service.value.product_full_path ||
      product.display_name ||
      service.value.domain ||
      `实例 #${serviceId.value}`,
  );
});

// ── 页签 ──
interface TabMeta {
  key: string;
  label: string;
  /** console/tabs 下的组件文件名（不含扩展名） */
  module: string;
}

/** 页签顺序按规格固定，显隐另行裁剪 */
const TAB_META: TabMeta[] = [
  { key: "overview", label: "概览", module: "OverviewTab" },
  { key: "area", label: "区域", module: "AreaTab" },
  { key: "nat", label: "NAT", module: "NatTab" },
  { key: "security", label: "安全", module: "SecurityTab" },
  { key: "monitor", label: "监控", module: "MonitorTab" },
  { key: "logs", label: "日志", module: "LogsTab" },
  { key: "finance", label: "财务", module: "FinanceTab" },
  { key: "panel", label: "面板", module: "PanelTab" },
  { key: "vnc", label: "VNC", module: "VncTab" },
  { key: "config", label: "配置", module: "ConfigTab" },
];

/**
 * 页签组件由另一条线在 console/tabs 下实现，用 glob 惰性加载：
 * 文件缺失时只影响对应页签（渲染占位），不会让整个详情壳编译失败。
 */
const tabModules = import.meta.glob("./console/tabs/*Tab.vue");
const tabComponentCache = new Map<string, Component | null>();

function resolveTabComponent(module: string): Component | null {
  if (tabComponentCache.has(module)) return tabComponentCache.get(module) ?? null;
  const loader = tabModules[`./console/tabs/${module}.vue`];
  const component = loader
    ? defineAsyncComponent(loader as unknown as () => Promise<{ default: Component }>)
    : null;
  tabComponentCache.set(module, component);
  return component;
}

/**
 * 显隐直接对齐 v3：v3 按 capabilities 动态组装 tab（自定义区域逐个成页、NAT 看 nat_supported、
 * 面板型产品只保留产品配置与账单），这里把它的结果映射到 v4 的 10 个固定页签上——
 * 多个自定义区域合并成单个「区域」页（AreaTab 自己按 capabilities 渲染），
 * 其余键名与 v3 一一对应；「配置」是 v4 新增的本地改配/规格视图，面板型产品没有可改的规格。
 */
const visibleTabs = computed<TabMeta[]>(() => {
  if (!Object.keys(service.value).length) return [];
  const detail = normalizeConsoleDetail(service.value as unknown as ConsoleServiceDetail);
  const resolved = resolveAvailableTabs(
    detail,
    capabilities.value as unknown as ServiceConsoleCapabilities,
  );
  const keys = new Set(resolved.keys);
  const panelConsole = isPanelConsole(detail);
  const hasArea = Object.keys(resolved.areaLabels).length > 0;

  return TAB_META.filter((tab) => {
    if (tab.key === "overview") return true;
    if (tab.key === "area") return hasArea;
    if (tab.key === "config") return !panelConsole;
    return keys.has(tab.key);
  });
});

const tabItems = computed(() =>
  visibleTabs.value.map((tab) => ({ ...tab, component: resolveTabComponent(tab.module) })),
);

function ensureActiveTab(): void {
  const keys = visibleTabs.value.map((tab) => tab.key);
  if (!keys.includes(activeTab.value)) activeTab.value = keys[0] || "overview";
}

function handleTabChange(name: string | number): void {
  const key = String(name);
  // 页签写回 URL：刷新或把链接发给同事都能落在同一个页签
  void router.replace({
    query: { ...route.query, ...(key === "overview" ? { tab: undefined } : { tab: key }) },
  });
}

// ── 取数 ──
let loadSeq = 0;

/** 按 id 回查列表行：列表关键词支持纯数字命中实例 ID，用行里的 user 拿到归属用户 */
async function fetchListRow(id: number): Promise<Row> {
  try {
    const result = await serviceApi.list({ page: 1, page_size: 100, keyword: String(id) });
    const list = Array.isArray(result.list) ? result.list : [];
    return (
      list.find((item) => {
        const row = toRecord(item);
        return Number(row.service_id ?? row.id) === id;
      }) || {}
    );
  } catch {
    return {};
  }
}

function mergeRecord(base: Row, detail: Row, id: number): Row {
  return {
    ...base,
    ...detail,
    id: Number(detail.id || base.id || id),
    product: { ...toRecord(base.product), ...toRecord(detail.product) },
    upstream: { ...toRecord(base.upstream), ...toRecord(detail.upstream) },
    connection: { ...toRecord(base.connection), ...toRecord(detail.connection) },
    // 详情接口不下发所属用户，头部与「查看用户」都要用
    user: toRecord(base.user),
  };
}

async function load(silent = false): Promise<void> {
  const id = serviceId.value;
  if (!id) {
    missingUser.value = true;
    return;
  }

  const seq = ++loadSeq;
  if (!silent) loading.value = true;
  loadFailed.value = false;

  try {
    // 静默刷新复用首屏拿到的列表行：用户、IP 这些字段不会因为详情刷新而变化
    if (!silent || !Object.keys(listRow.value).length) {
      listRow.value = await fetchListRow(id);
    }
    if (seq !== loadSeq) return;

    const hint = String(route.query.user || "").trim();
    const userId = String(toRecord(listRow.value.user).id || listRow.value.user_id || hint || "");
    if (!userId) {
      missingUser.value = true;
      service.value = {};
      return;
    }
    missingUser.value = false;
    ownerId.value = userId;

    const [detailRaw, capabilityRaw] = await Promise.all([
      serviceApi.detail(userId, id).catch(() => null),
      serviceApi.capabilities(userId, id).catch(() => null),
    ]);
    if (seq !== loadSeq) return;

    const detail = toRecord(toRecord(detailRaw).service ?? detailRaw);
    // 静默刷新失败时保留已渲染的详情，不要把页面擦成只剩列表行字段
    if (Object.keys(detail).length) {
      service.value = mergeRecord(listRow.value, detail, id);
    } else if (!Object.keys(service.value).length) {
      service.value = mergeRecord(listRow.value, {}, id);
    }
    // 能力接口失败时保留上一份矩阵，否则页签会从「区域」退回静态兜底集合
    const caps = toRecord(toRecord(capabilityRaw).capabilities ?? capabilityRaw);
    if (Object.keys(caps).length) capabilities.value = caps;
    if (!Object.keys(detail).length && !Object.keys(listRow.value).length) loadFailed.value = true;
    ensureActiveTab();
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function reload(silent = false): void {
  void load(silent);
}

function goBack(): void {
  void router.push("/admin/services/list");
}

watch(serviceId, () => {
  activeTab.value = "overview";
  listRow.value = {};
  service.value = {};
  capabilities.value = {};
  void load();
});

onMounted(() => {
  const tab = String(route.query.tab || "").trim();
  if (tab) activeTab.value = tab;
  void load();
});
</script>

<style lang="scss" scoped>
.page-header__sep {
  margin: 0 6px;
  color: var(--el-text-color-placeholder);
}

.detail-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 320px;
}

/* 详情页改成整页滚动：头部信息随页面上移，页签内容不再锁在框里内滚 */
.service-detail {
  height: auto;
  min-height: 100%;
  padding-bottom: 24px;
}

/* 仿火山引擎：左主内容 + 右资源摘要栏（窄屏退化成一列） */
.service-detail__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: var(--page-gap);
  align-items: start;
}

.service-detail__main {
  min-width: 0;
}

.service-detail__aside {
  position: sticky;
  top: 0;
  min-width: 0;
}

/* 右侧栏里一格一行，不挤成 4 列；组名只在这里出现 */
.service-aside-card {
  :deep(.svc-header__facts),
  :deep(.svc-header__grid) {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  :deep(.svc-group) {
    display: block;
  }

  :deep(.svc-header__top) {
    justify-content: flex-start;
    margin-bottom: 12px;
  }
}

/* 窄屏（含本项目常见的 1280–1440，左侧还有 260px 应用导航）：
   常驻右栏会把主区压到 646–806px，实测 23 个值有 6 个被截断，所以直接回落成竖排：
   摘要卡回到页签上方、恢复 4 列。≥1600（100rem）主区 ≥966px 时才走右栏。 */
@media (width < 100rem) {
  .service-detail__body {
    grid-template-columns: 1fr;
  }

  .service-detail__aside {
    position: static;
    order: -1;
  }

  .service-aside-card {
    :deep(.svc-header__facts),
    :deep(.svc-header__grid) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    :deep(.svc-group) {
      display: none;
    }

    :deep(.svc-header__top) {
      justify-content: flex-end;
      margin-bottom: 16px;
    }
  }
}

.service-alerts,
.service-header-card,
.service-tabs-card {
  flex: none;
}

.service-aside-card {
  box-shadow: var(--card-shadow, 0 1px 2px rgb(16 24 40 / 4%));
}

/* 页签卡片不参与高度分配：内容撑多高就多高，滚动交给外层布局 */
.service-tabs-card {
  :deep(.el-card__body) {
    padding: 4px 20px 20px;
  }
}

.service-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 16px;
  }

  :deep(.el-tabs__item) {
    font-size: 14px;

    &.is-active {
      font-weight: 600;
    }
  }

  :deep(.el-tabs__nav-wrap::after) {
    height: 1px;
    background-color: var(--card-border, #e9edf2);
  }

  /* 页签内部的卡片统一走设计 token：圆角 12、细边框 + 极淡投影 */
  :deep(.el-card) {
    overflow: hidden;
    border: 1px solid var(--card-border, #e9edf2);
    border-radius: 12px;
    box-shadow: var(--card-shadow, 0 1px 2px rgb(16 24 40 / 4%));
    transition: box-shadow 0.16s ease;
  }

  :deep(.el-card:hover) {
    box-shadow: var(--card-shadow-hover, 0 12px 28px rgb(16 24 40 / 8%));
  }

  :deep(.el-card__header) {
    padding: 14px 18px;
    font-size: var(--font-size-card-title, 15px);
    font-weight: 600;
    line-height: 22px;
    color: var(--el-text-color-primary);
    border-bottom: 1px solid var(--card-border, #e9edf2);
  }

  :deep(.el-card__body) {
    padding: 16px 18px;
  }

  /* 键值对：标签弱、值强，数字等宽对齐 */
  :deep(.console-cell__label) {
    font-size: 12px;
    line-height: 18px;
    color: var(--el-text-color-secondary);
  }

  :deep(.console-cell__value) {
    margin-top: 2px;
    font-size: 14px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    line-height: 22px;
    color: var(--el-text-color-primary);
  }

  :deep(.console-cell + .console-cell) {
    margin-top: 0;
  }

  :deep(.console-grid) {
    gap: 16px 24px;
  }
}
</style>
