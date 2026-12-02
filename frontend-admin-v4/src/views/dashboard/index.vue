<template>
  <div class="dash">
    <section class="dash-header">
      <div class="card dash-header__card">
        <div class="dash-header__start">
          <div class="dash-avatar">
            <el-icon :size="22"><User /></el-icon>
          </div>
          <div class="dash-header__text">
            <h1 class="dash-header__greeting">{{ greeting }}</h1>
            <p class="dash-header__date">{{ todayLabel }}</p>
          </div>
        </div>
        <div class="dash-header__end">
          <el-tag effect="plain" type="info">{{ appConfig.versionBadge }}</el-tag>
          <el-button :icon="Refresh" :loading="loading" @click="loadDashboard">刷新</el-button>
        </div>
      </div>
    </section>

    <section class="dash-stats">
      <div class="stat-grid">
        <div v-for="card in statCards" :key="card.key" class="stat-card">
          <div class="stat-card__icon">
            <el-icon :size="18"><component :is="card.icon" /></el-icon>
          </div>
          <div class="stat-card__body">
            <span class="stat-card__label">{{ card.label }}</span>
            <span class="stat-card__num">{{ card.value }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="dash-chart">
      <div class="card dash-chart__trend">
        <div class="card__head">
          <h3 class="card__title">每日收入趋势</h3>
          <span class="card__count">{{ monthLabel || "本月" }}</span>
        </div>
        <div class="card__body card__body--chart">
          <ECharts v-if="dailyRevenue.length" :options="dailyOption" height="240px" />
          <el-empty v-else description="本月暂无收入数据" :image-size="80" />
        </div>
      </div>

      <div class="card dash-chart__overview">
        <div class="card__head">
          <h3 class="card__title">商品收入占比</h3>
          <span class="card__count">{{ monthLabel || "本月" }}</span>
        </div>
        <div class="card__body card__body--chart">
          <ECharts v-if="productChartData.length" :options="productOption" height="240px" />
          <el-empty v-else description="暂无收入构成" :image-size="80" />
        </div>
      </div>
    </section>

    <section class="dash-bottom">
      <div class="card">
        <div class="card__head">
          <h3 class="card__title">最近账单</h3>
          <el-button link type="primary" @click="goInvoices">查看全部</el-button>
        </div>
        <div class="card__body">
          <el-table v-if="recentInvoices.length" :data="recentInvoices" size="default">
            <el-table-column label="账单号" min-width="200">
              <template #default="{ row }">
                <el-button link type="primary" @click="goInvoiceByNo(row)">
                  {{ row.invoice_no || `#${row.id}` }}
                </el-button>
              </template>
            </el-table-column>
            <el-table-column label="金额" width="140" align="right">
              <template #default="{ row }">{{ formatMoney(row.amount) }}</template>
            </el-table-column>
            <el-table-column label="状态" width="120">
              <template #default="{ row }">
                <el-tag :type="invoiceTagType(row)" effect="light">
                  {{ invoiceLabel(row) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="180">
              <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
            </el-table-column>
            <template #empty>
              <el-empty description="暂无账单" :image-size="80" />
            </template>
          </el-table>
          <el-empty v-else description="暂无账单" :image-size="80">
            <el-button type="primary" plain @click="goInvoices">去账单列表</el-button>
          </el-empty>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { Refresh, User, Money, TrendCharts, ChatDotRound } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { appConfig } from "@/settings";
import { useUserStore } from "@/stores";
import dashboardApi, { type DashboardStats, type MonthlyRevenue } from "@/api/finance";
import { INVOICE_STATUS_MAP } from "@/shared/statusConfig";
import { formatDateTime, formatMoney } from "@/utils/format";

const router = useRouter();
const userStore = useUserStore();
const loading = ref(false);
const stats = ref<DashboardStats>({});
const monthlyRevenue = ref<MonthlyRevenue>({});
const recentInvoices = ref<Record<string, unknown>[]>([]);

const greeting = computed(() => {
  const hour = new Date().getHours();
  const prefix = hour < 6 ? "凌晨好" : hour < 12 ? "上午好" : hour < 14 ? "中午好" : hour < 19 ? "下午好" : "晚上好";
  return `${prefix}，${userStore.displayName}`;
});

const todayLabel = computed(() => {
  const now = new Date();
  const week = ["日", "一", "二", "三", "四", "五", "六"][now.getDay()];
  return `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 星期${week}`;
});

const monthLabel = computed(() => monthlyRevenue.value.month_label || "");
const dailyRevenue = computed(() => monthlyRevenue.value.daily_revenue || []);

/** 与 v3 看板同口径：今日营业额 / 本月营业额 / 未处理工单 / 今日新增用户 */
const statCards = computed(() => [
  {
    key: "today_income",
    label: "今日营业额",
    value: formatRevenue(stats.value.today?.income),
    icon: Money,
  },
  {
    key: "month_income",
    label: "本月营业额",
    value: formatRevenue(stats.value.month?.income),
    icon: TrendCharts,
  },
  {
    key: "open_tickets",
    label: "未处理工单",
    value: String(Number(stats.value.counts?.open_tickets ?? 0)),
    icon: ChatDotRound,
  },
  {
    key: "today_new_users",
    label: "今日新增用户",
    value: String(Number(stats.value.today?.new_users ?? 0)),
    icon: User,
  },
]);

const productChartData = computed(() => {
  const grouped = new Map<string, number>();
  (monthlyRevenue.value.revenue_by_product || []).forEach((item) => {
    const name = String(item.label || item.product_name || item.name || "未命名商品").trim();
    const value = Number(item.income ?? item.amount ?? item.value ?? 0);
    grouped.set(name, (grouped.get(name) || 0) + value);
  });
  return Array.from(grouped, ([name, value]) => ({ name, value })).filter((item) => item.value > 0);
});

/** 图表主色取站点品牌色，避免与后台按钮/链接双色系 */
function brandColor(fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue("--el-color-primary")
    .trim();
  return value || fallback;
}

const dailyOption = computed(() => ({
  color: [brandColor("#409EFF")],
  tooltip: { trigger: "axis" },
  grid: { left: 48, right: 16, top: 20, bottom: 32 },
  xAxis: {
    type: "category",
    data: dailyRevenue.value.map((item) => item.date || item.day || ""),
  },
  // 收入趋势只表达进账：单日退款不为负，退款明细去财务页看
  yAxis: { type: "value", min: 0 },
  series: [
    {
      type: "line",
      smooth: true,
      areaStyle: {},
      data: dailyRevenue.value.map((item) => Math.max(0, Number(item.income ?? item.amount ?? 0))),
    },
  ],
}));

const productOption = computed(() => ({
  color: [brandColor("#409EFF"), "#67C23A", "#E6A23C", "#909399", "#8B5CF6"],
  tooltip: { trigger: "item" },
  legend: { bottom: 0, type: "scroll", itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 12 } },
  series: [
    {
      type: "pie",
      radius: ["42%", "66%"],
      center: ["50%", "42%"],
      avoidLabelOverlap: true,
      label: { show: false },
      labelLine: { show: false },
      data: productChartData.value,
    },
  ],
}));

function invoiceLabel(row: Record<string, unknown>): string {
  // 本地字典优先：后端 status_label 发的是「已付」，全站口径是「已支付」
  const config = INVOICE_STATUS_MAP[String(row.status ?? "")] as { label?: string } | undefined;
  return config?.label || String(row.status_label || "") || "未知";
}

function invoiceTagType(
  row: Record<string, unknown>,
): "primary" | "success" | "warning" | "danger" | "info" {
  const config = INVOICE_STATUS_MAP[String(row.status ?? "")] as { tagType?: string } | undefined;
  const tagType = config?.tagType;
  if (tagType === "success" || tagType === "warning" || tagType === "danger") return tagType;
  if (tagType === "info") return "info";
  return "primary";
}

/** 金额展示与 v3 一致：上万折成「万」，避免四位数挤满卡片 */
function formatRevenue(value: unknown): string {
  const num = Number(value ?? 0);
  return num >= 10000 ? `¥${(num / 10000).toFixed(2)}万` : `¥${num.toFixed(2)}`;
}

function goInvoiceByNo(row: Record<string, unknown>) {
  // 账单没有独立详情路由，带账单号进列表让客服直接定位
  const keyword = String(row.invoice_no || row.id || "");
  router.push({ path: "/admin/finance/invoices", query: keyword ? { keyword } : {} });
}

function goInvoices() {
  router.push("/admin/finance/invoices");
}

async function loadDashboard() {
  loading.value = true;
  try {
    const [statsRes, recentRes, monthlyRes] = await Promise.all([
      dashboardApi.stats(),
      dashboardApi.recentInvoices(),
      dashboardApi.monthlyRevenue(),
    ]);
    stats.value = statsRes || {};
    recentInvoices.value = (recentRes?.recent_invoices || []) as Record<string, unknown>[];
    monthlyRevenue.value = monthlyRes || {};
  } catch {
    // 失败提示由请求层统一给出，保留上次结果
  } finally {
    loading.value = false;
  }
}

onMounted(loadDashboard);
</script>

<style lang="scss" scoped>
// Tokens
$gap: 16px;
$pad: var(--page-padding);
%card {
  overflow: hidden;
  background: var(--content-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  box-shadow: var(--card-shadow);
}

// Page
.dash {
  display: flex;
  flex-direction: column;
  gap: $gap;
  padding: $pad;
  background: var(--page-bg);

  // 入场节奏：区块与统计卡依次浮现
  > section {
    animation: dash-rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) backwards;

    &:nth-child(2) {
      animation-delay: 0.06s;
    }

    &:nth-child(3) {
      animation-delay: 0.12s;
    }

    &:nth-child(4) {
      animation-delay: 0.18s;
    }
  }
}

@keyframes dash-rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dash > section {
    animation: none;
  }
}

// Header
.dash-header {
  &__card {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 18px;
    align-items: center;
    justify-content: space-between;
    min-height: 96px;
    padding: 24px 28px;
    background:
      radial-gradient(
        560px 220px at 88% -60%,
        color-mix(in srgb, var(--el-color-primary) 12%, transparent),
        transparent 70%
      ),
      radial-gradient(
        420px 180px at 4% 140%,
        color-mix(in srgb, var(--chart-2) 10%, transparent),
        transparent 72%
      ),
      var(--content-bg);

    // 细网格纹理：向右上晕染处淡出
    &::before {
      position: absolute;
      inset: 0;
      pointer-events: none;
      content: "";
      background-image:
        linear-gradient(
          to right,
          color-mix(in srgb, var(--el-color-primary) 7%, transparent) 1px,
          transparent 1px
        ),
        linear-gradient(
          to bottom,
          color-mix(in srgb, var(--el-color-primary) 7%, transparent) 1px,
          transparent 1px
        );
      background-size: 28px 28px;
      mask-image: radial-gradient(420px 160px at 85% 0%, #000 0%, transparent 75%);
    }
  }

  &__start {
    position: relative;
    display: flex;
    flex: 1;
    gap: 12px;
    align-items: center;
    min-width: 260px;
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__greeting {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--el-text-color-primary);
    letter-spacing: -0.015em;
  }

  &__date {
    margin: 0;
    font-size: var(--font-size-secondary);
    color: var(--el-text-color-secondary);
  }

  &__end {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: flex-end;
  }
}

.dash-avatar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  overflow: hidden;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-color-primary) 14%, var(--content-bg));
  border: 1px solid color-mix(in srgb, var(--el-color-primary) 18%, transparent);
  border-radius: 50%;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

// Quick links
.quick-link {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  height: 32px;
  padding: 0 14px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  text-decoration: none;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-pill);
  transition:
    color 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    transform 0.15s;

  .el-icon,
  [class^="i-svg:"] {
    width: 15px;
    height: 15px;
    font-size: 15px;
    color: currentcolor;
  }

  &:hover {
    color: var(--el-color-primary);
    background: color-mix(in srgb, var(--el-color-primary) 6%, transparent);
    border-color: color-mix(in srgb, var(--el-color-primary) 35%, transparent);
    transform: translateY(-1px);
  }
}

// Stat cards：图标 + 指标 + 状态，单行结构
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $gap;
}

.stat-card {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 76px;
  padding: 16px 18px;
  @extend %card;

  &__icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    color: var(--el-color-primary);
    background: color-mix(in srgb, var(--el-color-primary) 9%, var(--content-bg));
    border-radius: 8px;
  }

  &__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__label {
    margin-bottom: 2px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }

  &__num {
    font-size: 24px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
    color: var(--el-text-color-regular);
  }

  &__badge {
    flex-shrink: 0;
    font-size: 12px;
    font-weight: 500;
    color: var(--el-text-color-secondary);

    &--on {
      color: var(--el-color-success);
    }

    &--off {
      color: var(--el-text-color-secondary);
    }
  }

  &__trend {
    display: inline-flex;
    flex-shrink: 0;
    gap: 3px;
    align-items: center;
    font-size: 12px;
    font-weight: 600;
    color: var(--el-text-color-secondary);

    &--success {
      color: var(--el-color-success);
    }

    &--danger {
      color: var(--el-color-danger);
    }
  }
}

// Generic card
.card {
  display: flex;
  flex-direction: column;
  @extend %card;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 52px;
    padding: 14px 20px;
    border-bottom: 1px solid var(--card-border);
  }

  &__title {
    margin: 0;
    font-size: var(--font-size-card-title);
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__count {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__body {
    padding: 18px 20px 20px;

    &--chart {
      padding: 14px 20px 16px;
    }

    &--scroll {
      flex: 1;
      padding: 0;
      overflow-y: auto;
    }
  }
}

.dash-header__card {
  flex-direction: row;
}

// Chart & bottom grids
.dash-chart {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(280px, 1fr);
  gap: $gap;
}

.dash-chart__trend,
.dash-chart__overview {
  min-width: 0;
}

.overview-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 20px;
  min-height: 0;
}

.overview-bars {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  min-height: 142px;
  padding: 0;

  &__item {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  &__meta {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
  }

  &__label,
  &__value {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__value {
    flex-shrink: 0;
    text-align: right;
  }

  &__label {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
  }

  &__track {
    height: 5px;
    overflow: hidden;
    background: color-mix(in srgb, var(--el-color-primary) 10%, var(--el-fill-color-light));
    border-radius: 999px;
  }

  &__bar {
    display: block;
    width: var(--overview-percent);
    height: 100%;
    background: linear-gradient(90deg, var(--el-color-primary), var(--el-color-primary-light-3));
    border-radius: inherit;
  }
}

.overview-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  border-top: 1px solid var(--border-color);
  border-bottom: 1px solid var(--border-color);

  &__item {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    min-height: 56px;
    padding: 8px 12px;

    &:first-child {
      padding-left: 0;
    }

    &:last-child {
      padding-right: 0;
    }

    & + & {
      border-left: 1px solid var(--border-color);
    }

    &:nth-child(2) .overview-summary__value {
      color: var(--el-color-warning);
    }

    &:nth-child(3) .overview-summary__value {
      color: var(--el-color-success);
    }
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }

  &__value {
    flex-shrink: 0;
    margin-top: 4px;
    font-size: 20px;
    font-weight: 600;
    line-height: 1.1;
    color: var(--el-color-primary);
  }
}

.dash-bottom {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $gap;
}

// Todo rows
.todo-row {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 11px 0;

  & + & {
    border-top: 1px solid var(--el-border-color-lighter);
  }

  &--done {
    .todo-row__title {
      color: var(--el-text-color-placeholder);
      text-decoration: line-through;
    }
  }

  &__icon--pending {
    flex-shrink: 0;
    color: var(--el-color-primary);
  }
  &__icon--done {
    flex-shrink: 0;
    color: var(--el-color-success);
  }

  &__title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    color: var(--el-text-color-regular);
    white-space: nowrap;
  }

  &__tag {
    flex-shrink: 0;
    padding: 1px 8px;
    font-size: 11px;
    line-height: 18px;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
    border-radius: var(--radius-pill);
  }

  &__time {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

// Activity feed
.feed {
  display: flex;
  flex-direction: column;
  padding: 10px 20px 16px;

  &__item {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: baseline;
    padding: 10px 0 10px 16px;

    &::before {
      position: absolute;
      top: 22px;
      bottom: -4px;
      left: 3px;
      width: 1px;
      content: "";
      background: var(--el-border-color-lighter);
    }

    &:last-child::before {
      display: none;
    }
  }

  &__dot {
    position: absolute;
    top: 12px;
    left: 0;
    width: 7px;
    height: 7px;
    background: var(--el-color-primary);
    border: 2px solid var(--el-color-primary-light-8);
    border-radius: 50%;
  }

  &__text {
    flex: 1;
    min-width: 0;
    font-size: 13px;
    line-height: 1.4;
    color: var(--el-text-color-regular);
  }

  &__time {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

// Responsive
@media (max-width: 1200px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .dash-header__card {
    flex-direction: column;
    align-items: flex-start;
  }

  .dash-header__end {
    justify-content: flex-start;
  }
}

@media (max-width: 992px) {
  .dash-chart {
    grid-template-columns: 1fr;
  }

  .dash-bottom {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .dash {
    gap: 12px;
    padding: 12px;
  }

  .stat-grid {
    grid-template-columns: 1fr;
  }
}
// 本页只有一块「最近账单」，让它占满整行（模板原本是两块并排）
.dash-bottom {
  grid-template-columns: 1fr;
}
</style>
