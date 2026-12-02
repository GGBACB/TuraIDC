<template>
  <div class="page-container">
    <el-tabs :model-value="activeTab" class="page-tabs" @tab-change="handleTabChange">
      <!-- 推广概览 -->
      <el-tab-pane label="推广概览" name="overview" lazy>
        <div class="tab-stack">
          <div class="referral-metrics">
            <el-card v-for="item in overviewMetrics" :key="item.label" shadow="never" class="metric-card">
              <span class="metric-card__label">{{ item.label }}</span>
              <strong class="metric-card__value">{{ item.value }}</strong>
            </el-card>
          </div>

          <el-card class="page-content tab-card" shadow="never">
            <div class="page-toolbar">
              <div class="page-toolbar__left">
                <span class="section-title">推广达人排行</span>
              </div>
            </div>
            <div class="page-table-wrapper">
              <el-table
                v-loading="overviewLoading"
                class="page-table"
                :data="overview.top_referrers"
                row-key="id"
                height="100%"
                border
              >
                <el-table-column label="推广用户" min-width="220">
                  <template #default="scope">
                    <div class="cell-main">
                      <span class="cell-main__text">
                        <span class="cell-main__title">{{ userName(scope.row) }}</span>
                        <span class="cell-main__sub">{{ fieldValue(scope.row.email) }}</span>
                      </span>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="会员等级" min-width="150">
                  <template #default="scope">
                    <div class="cell-main">
                      <span class="cell-main__text">
                        <span class="cell-main__title">
                          {{ fieldValue(toRecord(scope.row.member_level).name || "未分级") }}
                        </span>
                        <span class="cell-main__sub">
                          {{
                            toRecord(scope.row.member_level).reward_rate
                              ? formatPercent(toRecord(scope.row.member_level).reward_rate)
                              : "默认比例"
                          }}
                        </span>
                      </span>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="累计销售额" min-width="120">
                  <template #default="scope">{{ formatMoney(scope.row.total_sales_amount) }}</template>
                </el-table-column>
                <el-table-column label="冻结中" min-width="110">
                  <template #default="scope">{{ formatMoney(scope.row.referral_frozen_amount) }}</template>
                </el-table-column>
                <el-table-column label="可提现" min-width="110">
                  <template #default="scope">{{ formatMoney(scope.row.referral_available_amount) }}</template>
                </el-table-column>
                <el-table-column label="提现中" min-width="110">
                  <template #default="scope">{{ formatMoney(scope.row.referral_withdrawing_amount) }}</template>
                </el-table-column>
                <el-table-column label="已提现" min-width="110">
                  <template #default="scope">{{ formatMoney(scope.row.referral_withdrawn_amount) }}</template>
                </el-table-column>
                <template #empty>
                  <el-empty description="还没有推广数据" :image-size="90" />
                </template>
              </el-table>
            </div>
          </el-card>
        </div>
      </el-tab-pane>

      <!-- 奖励记录 -->
      <el-tab-pane label="奖励记录" name="rewards" lazy>
        <el-card class="page-content tab-card" shadow="never">
          <div class="page-filter">
            <el-form :inline="true" :model="rewardFilters" @submit.prevent="searchRewards">
              <el-form-item label="关键词">
                <el-input
                  v-model="rewardFilters.keyword"
                  placeholder="搜索推荐人 / 被推荐人 / 账单号"
                  clearable
                  style="width: 240px"
                  @keyup.enter="searchRewards"
                  @clear="searchRewards"
                />
              </el-form-item>
              <el-form-item label="状态">
                <el-select
                  v-model="rewardFilters.status"
                  placeholder="全部"
                  clearable
                  style="width: 120px"
                  @change="searchRewards"
                >
                  <el-option
                    v-for="option in rewardStatusOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item class="filter-right">
                <el-button type="primary" @click="searchRewards">搜索</el-button>
                <el-button @click="resetRewardFilters">重置</el-button>
              </el-form-item>
            </el-form>
          </div>

          <div class="page-table-wrapper">
            <el-table
              v-loading="rewards.loading.value"
              class="page-table"
              :data="rewards.rows.value"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="ID" width="90" fixed="left">
                <template #default="scope">
                  <el-button
                    link
                    type="primary"
                    :disabled="!isEntityId(toRecord(scope.row.referred_user).id)"
                    @click="goUser(toRecord(scope.row.referred_user).id)"
                  >
                    {{ fieldValue(scope.row.id) }}
                  </el-button>
                </template>
              </el-table-column>
              <el-table-column label="推荐关系" min-width="200">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ userName(scope.row.referrer) }}</span>
                      <span class="cell-main__sub">下级：{{ userName(scope.row.referred_user) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="订单 / 配置" min-width="220">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <el-button
                        link
                        type="primary"
                        :disabled="!isEntityId(toRecord(scope.row.order).id)"
                        @click="goOrder(toRecord(scope.row.order).id)"
                      >
                        {{ fieldValue(toRecord(scope.row.order).order_no) }}
                      </el-button>
                      <span class="cell-main__sub">{{ productName(scope.row as ReferralRewardRecord) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="订单金额" min-width="110">
                <template #default="scope">{{ formatMoney(scope.row.order_amount) }}</template>
              </el-table-column>
              <el-table-column label="比例" width="90">
                <template #default="scope">{{ formatPercent(scope.row.reward_rate) }}</template>
              </el-table-column>
              <el-table-column label="奖励金额" min-width="110">
                <template #default="scope">{{ formatMoney(scope.row.reward_amount) }}</template>
              </el-table-column>
              <el-table-column label="状态" width="100" align="center">
                <template #default="scope">
                  <StatusTag :status="scope.row.status" :map="REWARD_STATUS_MAP" />
                </template>
              </el-table-column>
              <el-table-column label="时间" min-width="250" show-overflow-tooltip>
                <template #default="scope">
                  <span class="cell-sub cell-nowrap">{{ rewardTimeText(scope.row as ReferralRewardRecord) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="备注" min-width="160" show-overflow-tooltip>
                <template #default="scope">{{ fieldValue(scope.row.remark) }}</template>
              </el-table-column>
              <template #empty>
                <el-empty description="还没有奖励记录" :image-size="90" />
              </template>
            </el-table>
          </div>

          <Pagination
            v-model:page="rewards.pagination.pageNum"
            v-model:limit="rewards.pagination.pageSize"
            :total="rewards.total.value"
            :page-sizes="[20, 50, 100]"
            class="page-pagination"
            @pagination="fetchRewards"
          />
        </el-card>
      </el-tab-pane>

      <!-- 提现审核 -->
      <el-tab-pane label="提现审核" name="withdrawals" lazy>
        <el-card class="page-content tab-card" shadow="never">
          <div class="page-filter">
            <el-form :inline="true" :model="withdrawalFilters" @submit.prevent="searchWithdrawals">
              <el-form-item label="关键词">
                <el-input
                  v-model="withdrawalFilters.keyword"
                  placeholder="搜索用户 / 邮箱 / 账号 / 备注"
                  clearable
                  style="width: 240px"
                  @keyup.enter="searchWithdrawals"
                  @clear="searchWithdrawals"
                />
              </el-form-item>
              <el-form-item label="状态">
                <el-select
                  v-model="withdrawalFilters.status"
                  placeholder="全部"
                  clearable
                  style="width: 120px"
                  @change="searchWithdrawals"
                >
                  <el-option
                    v-for="option in withdrawalStatusOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item class="filter-right">
                <el-button type="primary" @click="searchWithdrawals">搜索</el-button>
                <el-button @click="resetWithdrawalFilters">重置</el-button>
              </el-form-item>
            </el-form>
          </div>

          <div class="page-table-wrapper">
            <el-table
              v-loading="withdrawals.loading.value"
              class="page-table"
              :data="withdrawals.rows.value"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="ID" width="90" fixed="left">
                <template #default="scope">
                  <el-button
                    link
                    type="primary"
                    :disabled="!isEntityId(toRecord(scope.row.user).id)"
                    @click="goUser(toRecord(scope.row.user).id)"
                  >
                    {{ fieldValue(scope.row.id) }}
                  </el-button>
                </template>
              </el-table-column>
              <el-table-column label="申请用户" min-width="200">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <el-button
                        link
                        type="primary"
                        :disabled="!isEntityId(toRecord(scope.row.user).id)"
                        @click="goUser(toRecord(scope.row.user).id)"
                      >
                        {{ userName(scope.row.user) }}
                      </el-button>
                      <span class="cell-main__sub">{{ fieldValue(toRecord(scope.row.user).email) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="提现金额" min-width="110">
                <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
              </el-table-column>
              <el-table-column label="提现方式" min-width="200">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ withdrawalMethodLabel(scope.row.method) }}</span>
                      <span class="cell-main__sub">
                        {{ fieldValue(scope.row.account_name) }} / {{ fieldValue(scope.row.account_no) }}
                      </span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="状态" width="100" align="center">
                <template #default="scope">
                  <StatusTag :status="scope.row.status" :map="WITHDRAWAL_STATUS_MAP" />
                </template>
              </el-table-column>
              <el-table-column label="申请 / 处理时间" min-width="250" show-overflow-tooltip>
                <template #default="scope">
                  <span class="cell-sub cell-nowrap">{{ withdrawalTimeText(scope.row as ReferralWithdrawalRecord) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="处理信息" min-width="190">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ fieldValue(scope.row.operator) }}</span>
                      <span class="cell-main__sub">{{ fieldValue(scope.row.remark) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="120" fixed="right" align="center">
                <template #default="scope">
                  <div v-if="Number(scope.row.status) === 0" class="row-actions">
                    <el-button link type="primary" @click="openWithdrawalDialog('approve', scope.row as ReferralWithdrawalRecord)">
                      通过
                    </el-button>
                    <el-button link type="danger" @click="openWithdrawalDialog('reject', scope.row as ReferralWithdrawalRecord)">
                      拒绝
                    </el-button>
                  </div>
                  <span v-else class="cell-sub">已处理</span>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="还没有提现申请" :image-size="90" />
              </template>
            </el-table>
          </div>

          <Pagination
            v-model:page="withdrawals.pagination.pageNum"
            v-model:limit="withdrawals.pagination.pageSize"
            :total="withdrawals.total.value"
            :page-sizes="[20, 50, 100]"
            class="page-pagination"
            @pagination="fetchWithdrawals"
          />
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 提现审核：通过 / 拒绝共用一张确认弹窗，差异只有标题、必填与提示语 -->
    <el-dialog v-model="dialog.visible" :title="dialogTitle" width="520px" destroy-on-close>
      <p class="withdrawal-target">
        申请 #{{ fieldValue(dialog.row?.id) }}，金额 {{ formatMoney(dialog.row?.amount) }}
      </p>
      <el-input
        v-model="dialog.remark"
        type="textarea"
        :rows="3"
        maxlength="255"
        show-word-limit
        :placeholder="dialog.mode === 'approve' ? '通过备注，可留空' : '拒绝原因，必填'"
      />
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="dialog.visible = false">取消</el-button>
          <el-button
            :type="dialog.mode === 'approve' ? 'primary' : 'danger'"
            :loading="submitting"
            @click="submitWithdrawal"
          >
            {{ dialog.mode === "approve" ? "确认通过" : "确认拒绝" }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";
import { referralApi, type ReferralRewardRecord, type ReferralWithdrawalRecord } from "@/api/marketing";
import { REWARD_STATUS_MAP, toSelectOptions } from "@/shared/statusConfig";
import { useListPage } from "@/composables/useListPage";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";

type ReferralTab = "overview" | "rewards" | "withdrawals";
type WithdrawalMode = "approve" | "reject";

/**
 * 三个页签各对应一条路由：URL 是页签的唯一真源，刷新 / 收藏 / 从侧栏进入都能落回同一屏。
 * 路径见 `src/router/routes.ts` 的 /admin/marketing/referral 三项。
 */
const TAB_PATHS: Record<ReferralTab, string> = {
  overview: "/admin/marketing/referral",
  rewards: "/admin/marketing/referral/rewards",
  withdrawals: "/admin/marketing/referral/withdrawals",
};

const WITHDRAWAL_STATUS_MAP: Record<string, { label: string; tagType: string }> = {
  "0": { label: "待审核", tagType: "warning" },
  "1": { label: "已通过", tagType: "success" },
  "2": { label: "已拒绝", tagType: "danger" },
};

const WITHDRAWAL_METHOD_LABELS: Record<string, string> = {
  alipay: "支付宝",
  balance: "余额转回",
};

const route = useRoute();
const router = useRouter();

function resolveTabByPath(path: string): ReferralTab {
  if (path.endsWith("/referral/rewards")) return "rewards";
  if (path.endsWith("/referral/withdrawals")) return "withdrawals";
  return "overview";
}

const activeTab = computed<ReferralTab>(() => resolveTabByPath(route.path));

const overview = ref<{ summary: Record<string, unknown>; top_referrers: Array<Record<string, unknown>> }>({
  summary: {},
  top_referrers: [],
});
const overviewLoading = ref(false);

const rewardFilters = reactive({ keyword: "", status: "" as string | number });
const withdrawalFilters = reactive({ keyword: "", status: "" as string | number });

const rewardStatusOptions = toSelectOptions(REWARD_STATUS_MAP, false);
const withdrawalStatusOptions = Object.entries(WITHDRAWAL_STATUS_MAP).map(([value, config]) => ({
  label: config.label,
  value: Number(value),
}));

const rewards = useListPage<ReferralRewardRecord>((params) =>
  referralApi.rewards({
    page: Number(params.page),
    page_size: Number(params.page_size),
    ...(rewardFilters.keyword.trim() ? { keyword: rewardFilters.keyword.trim() } : {}),
    ...(hasFilterValue(rewardFilters.status) ? { status: rewardFilters.status } : {}),
  }),
);

const withdrawals = useListPage<ReferralWithdrawalRecord>((params) =>
  referralApi.withdrawals({
    page: Number(params.page),
    page_size: Number(params.page_size),
    ...(withdrawalFilters.keyword.trim() ? { keyword: withdrawalFilters.keyword.trim() } : {}),
    ...(hasFilterValue(withdrawalFilters.status) ? { status: withdrawalFilters.status } : {}),
  }),
);

const dialog = reactive<{
  visible: boolean;
  mode: WithdrawalMode;
  row: ReferralWithdrawalRecord | null;
  remark: string;
}>({ visible: false, mode: "approve", row: null, remark: "" });
const submitting = ref(false);

const dialogTitle = computed(() =>
  dialog.mode === "approve" ? "通过提现申请" : "拒绝提现申请",
);

const overviewMetrics = computed(() => {
  const summary = toRecord(overview.value.summary);
  return [
    { label: "累计销售额", value: formatMoney(summary.total_sales_amount) },
    { label: "冻结奖励", value: formatMoney(summary.frozen_amount) },
    { label: "可提现奖励", value: formatMoney(summary.available_amount) },
    { label: "已提现奖励", value: formatMoney(summary.withdrawn_amount) },
  ];
});

/** 筛选项是否真的选了值：清空下拉后 EP 可能给 null / undefined，而 0 是合法状态值 */
function hasFilterValue(value: unknown): boolean {
  return value !== "" && value !== null && value !== undefined;
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function isEntityId(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  const text = String(value);
  return text !== "0" && text !== "-";
}

function formatPercent(value: unknown): string {
  return `${Number(value || 0).toFixed(2)}%`;
}

function userName(user: unknown): string {
  const record = toRecord(user);
  return fieldValue(
    record.display_name ||
      record.nickname ||
      record.email ||
      (record.id ? `用户 #${record.id}` : ""),
  );
}

function productName(row: ReferralRewardRecord): string {
  const order = toRecord(row.order);
  return fieldValue(
    order.product_spec_display || order.product_display_name || toRecord(row.product).display_name,
  );
}

/** 奖励时间：发放时间为主，释放/可用跟在后面同一行，避免多行把行高撑起来 */
function rewardTimeText(row: ReferralRewardRecord): string {
  const rewarded = formatDateTime(row.rewarded_at);
  if (row.released_at) return `${rewarded} · 释放 ${formatDateTime(row.released_at)}`;
  return `${rewarded} · 可用 ${fieldValue(row.available_at)}`;
}

function withdrawalTimeText(row: ReferralWithdrawalRecord): string {
  const applied = formatDateTime(row.created_at);
  return row.processed_at
    ? `${applied} · 处理 ${formatDateTime(row.processed_at)}`
    : `${applied} · 待审核`;
}

function withdrawalMethodLabel(method: unknown): string {
  const key = String(method ?? "");
  return WITHDRAWAL_METHOD_LABELS[key] || fieldValue(method);
}

function goUser(id: unknown) {
  if (!isEntityId(id)) return;
  router.push(`/admin/users/list/${id}`);
}

function goOrder(id: unknown) {
  if (!isEntityId(id)) return;
  router.push(`/admin/finance/orders/${id}`);
}

async function loadOverview() {
  overviewLoading.value = true;
  try {
    const response = await referralApi.overview();
    overview.value = {
      summary: response?.summary || {},
      top_referrers: response?.top_referrers || [],
    };
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    overviewLoading.value = false;
  }
}

function fetchRewards(): void {
  void rewards.load();
}

function fetchWithdrawals(): void {
  void withdrawals.load();
}

function searchRewards() {
  void rewards.search();
}

function searchWithdrawals() {
  void withdrawals.search();
}

function resetRewardFilters() {
  rewardFilters.keyword = "";
  rewardFilters.status = "";
  void rewards.search();
}

function resetWithdrawalFilters() {
  withdrawalFilters.keyword = "";
  withdrawalFilters.status = "";
  void withdrawals.search();
}

function refreshActiveTab() {
  if (activeTab.value === "overview") return loadOverview();
  if (activeTab.value === "rewards") return rewards.load();
  return withdrawals.load();
}

function handleTabChange(name: string | number) {
  const tab = name as ReferralTab;
  const path = TAB_PATHS[tab];
  if (path && path !== route.path) router.push(path);
}

// 页签与路由一一对应：路由变了就只重取当前页签，省掉另外两个接口的往返
watch(
  () => route.path,
  () => {
    void refreshActiveTab();
  },
);

function openWithdrawalDialog(mode: WithdrawalMode, row: ReferralWithdrawalRecord) {
  dialog.mode = mode;
  dialog.row = row;
  dialog.remark = "";
  dialog.visible = true;
}

async function submitWithdrawal() {
  const row = dialog.row;
  if (!row) return;

  const remark = dialog.remark.trim();
  if (dialog.mode === "reject" && !remark) {
    ElMessage.warning("请输入拒绝原因");
    return;
  }

  submitting.value = true;
  try {
    if (dialog.mode === "approve") {
      await referralApi.approveWithdrawal(row.id, { remark: remark || undefined });
      ElMessage.success("提现申请已通过");
    } else {
      await referralApi.rejectWithdrawal(row.id, { remark });
      ElMessage.success("提现申请已拒绝");
    }
    dialog.visible = false;
    // 审核会同时动到汇总数字与提现列表，两处一起重拉
    await Promise.allSettled([loadOverview(), withdrawals.load()]);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  // 三个页签的数据都先取一轮：概览的数字本身就是审核时的判断依据
  void Promise.allSettled([loadOverview(), rewards.load(), withdrawals.load()]);
});
</script>

<style lang="scss" scoped>
.page-tabs {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.page-tabs :deep(.el-tabs__content) {
  flex: 1 1 auto;
  min-height: 0;
}

.page-tabs :deep(.el-tab-pane) {
  height: 100%;
}

.tab-stack {
  display: flex;
  flex-direction: column;
  gap: var(--page-gap);
  height: 100%;
  min-height: 0;
}

// 奖励/提现两个页签的表格卡片直接坐在 el-tab-pane 上，需要显式撑满
.page-tabs :deep(.el-tab-pane) > .tab-card {
  height: 100%;
}

// 概览页顶部是四张指标卡，下面的表格卡片吃掉剩余高度（flex 而不是 height:100%，避免溢出视口）
.tab-stack .tab-card {
  flex: 1 1 auto;
  height: auto;
  min-height: 0;
}

.referral-metrics {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.metric-card :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
}

.metric-card__label {
  font-size: var(--font-size-secondary);
  color: var(--el-text-color-secondary);
}

.metric-card__value {
  font-size: 20px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

// 筛选条右侧的搜索/重置（本页没有主操作按钮，它们就是最右一组）
.page-filter :deep(.el-form--inline) {
  flex-wrap: nowrap;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.page-filter :deep(.el-form-item.filter-right) {
  flex-shrink: 0;
  margin-right: 0;
  margin-left: auto;
}

.cell-nowrap {
  white-space: nowrap;
}

.withdrawal-target {
  margin: 0 0 12px;
  color: var(--el-text-color-regular);
}
</style>
