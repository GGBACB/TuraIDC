<template>
  <div class="page-container">
    <!-- 上游自检结果就地展示：机器数与服务器时间差是判断「能不能结算」的前置信息 -->
    <el-alert
      v-if="upstreamTestMessage"
      class="upstream-banner"
      :type="upstreamTest.result?.ok ? 'success' : 'error'"
      :title="upstreamTestMessage"
      show-icon
      @close="upstreamTest.result = null"
    />

    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="申请单号 / 用户邮箱 / 昵称"
              clearable
              style="width: 220px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 130px"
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
          <el-form-item label="退款类型">
            <el-select
              v-model="filters.refund_type"
              placeholder="全部"
              clearable
              style="width: 130px"
              @change="handleSearch"
            >
              <el-option
                v-for="option in refundTypeFilters"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="通道">
            <el-select
              v-model="filters.channel"
              placeholder="全部"
              clearable
              style="width: 120px"
              @change="handleSearch"
            >
              <el-option
                v-for="option in channelFilters"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="提交时间">
            <el-date-picker
              v-model="dateRange"
              type="daterange"
              range-separator="~"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              unlink-panels
              style="width: 240px"
              @change="handleSearch"
            />
          </el-form-item>
          <el-form-item class="filter-right">
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="page-toolbar">
        <div class="page-toolbar__left">
          <span class="cell-sub">共 {{ total }} 条申请</span>
        </div>
        <div class="page-toolbar__right">
          <el-button v-if="canGovern" :loading="upstreamTest.loading" @click="runUpstreamTest">
            测试上游连接
          </el-button>
          <el-button v-if="canGovern" @click="upstreamProductsVisible = true">上游机器对账</el-button>
        </div>
      </div>

      <div class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="applications"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="申请单号" min-width="150" fixed="left" show-overflow-tooltip>
            <template #default="scope">
              <el-button link type="primary" @click="openDetail(scope.row as AutoRefundApplication)">
                {{ fieldValue(scope.row.application_no) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="用户" min-width="140">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button
                    link
                    type="primary"
                    :disabled="!isEntityId(scope.row.user_id)"
                    @click="goUser(scope.row.user_id)"
                  >
                    {{ userLabel(scope.row as AutoRefundApplication) }}
                  </el-button>
                  <span class="cell-main__sub">{{ fieldValue(scope.row.user?.email) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="实例 / 产品" min-width="160">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <el-button
                    link
                    type="primary"
                    :disabled="!isEntityId(scope.row.service_id)"
                    @click="goService(scope.row.service_id)"
                  >
                    {{ fieldValue(scope.row.service_name) }}
                  </el-button>
                  <span class="cell-main__sub">实例 ID {{ fieldValue(scope.row.service_id) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="上游 hostid" min-width="110" show-overflow-tooltip>
            <template #default="scope">
              <span class="cell-mono">{{ fieldValue(scope.row.upstream_product_id) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="退款类型" min-width="110">
            <template #default="scope">
              {{ refundTypeLabel(scope.row.refund_type, scope.row.refund_type_label) }}
            </template>
          </el-table-column>
          <el-table-column label="通道" min-width="100">
            <template #default="scope">
              {{ channelLabel(scope.row.channel, scope.row.channel_label) }}
            </template>
          </el-table-column>
          <el-table-column label="预估金额" min-width="110">
            <template #default="scope">{{ formatMoney(scope.row.estimated_amount) }}</template>
          </el-table-column>
          <el-table-column label="实际结算金额" min-width="120">
            <template #default="scope">
              {{ scope.row.settled_amount ? formatMoney(scope.row.settled_amount) : "-" }}
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="115" align="center">
            <template #default="scope">
              <StatusTag :status="scope.row.status" :map="REFUND_STATUS_MAP" />
            </template>
          </el-table-column>
          <el-table-column label="提交时间" min-width="165">
            <template #default="scope">
              <span class="cell-sub cell-nowrap">
                {{ formatDateTime(scope.row.submitted_at || scope.row.created_at) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="130" fixed="right" align="center">
            <template #default="scope">
              <div class="row-actions">
                <el-button link type="primary" @click="openDetail(scope.row as AutoRefundApplication)">详情</el-button>
                <el-dropdown
                  v-if="canManage"
                  trigger="click"
                  @command="(command: unknown) => handleActionCommand(command, scope.row as AutoRefundApplication)"
                >
                  <el-button link type="primary">更多</el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item :disabled="!canSettleStatus(scope.row.status)" command="settle">
                        结算
                      </el-dropdown-item>
                      <el-dropdown-item :disabled="!canRejectStatus(scope.row.status)" command="reject">
                        驳回
                      </el-dropdown-item>
                      <el-dropdown-item :disabled="!canCloseStatus(scope.row.status)" command="close">
                        作废
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无退款申请" :image-size="90" />
          </template>
        </el-table>
      </div>

      <Pagination
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="fetchList"
      />
    </el-card>

    <ApplicationDetailDrawer
      v-model:visible="detail.visible"
      :loading="detail.loading"
      :application="detail.application"
      :can-manage="canManage"
      @close="closeDetail"
      @refresh="reloadDetail"
      @settle="openAction('settle', detail.application)"
      @reject="openAction('reject', detail.application)"
      @close-application="openAction('close', detail.application)"
      @view-user="goUser(detail.application?.user_id)"
      @view-service="goService(detail.application?.service_id)"
      @view-order="goOrder(detail.application?.order_id)"
      @view-ticket="goTicket(detail.application?.ticket_id)"
    />

    <UpstreamProductsDrawer v-model:visible="upstreamProductsVisible" />

    <!-- 结算/驳回/作废共用一张确认弹窗：三者差异只有标题、字段与提示语 -->
    <el-dialog v-model="action.visible" :title="actionText.title" width="520px" destroy-on-close>
      <el-form ref="actionFormRef" :model="action.form" :rules="actionRules" label-width="100px">
        <el-form-item v-if="action.kind === 'settle'" label="结算金额" prop="amount">
          <el-input-number
            v-model="action.form.amount"
            :min="0"
            :precision="2"
            :step="1"
            :controls="false"
            placeholder="默认填入预估金额"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="actionText.remark" prop="remark">
          <el-input
            v-model="action.form.remark"
            type="textarea"
            :rows="3"
            maxlength="255"
            show-word-limit
            :placeholder="actionText.remarkPlaceholder"
          />
        </el-form-item>
      </el-form>

      <p v-if="actionText.hint" class="action-hint">{{ actionText.hint }}</p>
      <p class="action-target">{{ actionTargetText }}</p>

      <template #footer>
        <div class="dialog-footer">
          <el-button @click="action.visible = false">取消</el-button>
          <el-button
            :type="actionText.buttonType"
            :loading="action.submitting"
            @click="submitAction"
          >
            {{ actionText.confirm }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import type { Ref } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import {
  autoRefundApi,
  channelLabel,
  channelOptions,
  refundTypeLabel,
  refundTypeOptions,
  type AutoRefundApplication,
  type AutoRefundUpstreamTestResult,
} from "@/api/autoRefund";
import { AdminPermissions } from "@/api/auth";
import { REFUND_STATUS_MAP, canCloseStatus, canRejectStatus, canSettleStatus } from "./status";
import ApplicationDetailDrawer from "./components/ApplicationDetailDrawer.vue";
import UpstreamProductsDrawer from "./components/UpstreamProductsDrawer.vue";
import { useListPage } from "@/composables/useListPage";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import { hasPerm } from "@/utils/permission";
import { useRouter } from "vue-router";

type ActionKind = "settle" | "reject" | "close";

/**
 * 会动钱的动作与「账单管理」同权；上游连通性与对账与插件治理同权。
 * 插件不能自注册权限码，所以这里用后端既有的两档，只做按钮显隐，真正的拒绝由接口负责。
 */
const AUTO_REFUND_GOVERN = "integration_plugin.test";

const router = useRouter();
const canManage = computed(() => hasPerm(AdminPermissions.INVOICE_MANAGE));
const canGovern = computed(() => hasPerm(AUTO_REFUND_GOVERN));

const filters = reactive({
  keyword: "",
  status: "" as string | number,
  refund_type: "" as string | number,
  channel: "" as string | number,
});
const dateRange = ref<[string, string] | null>(null);

const statusOptions = Object.entries(REFUND_STATUS_MAP).map(([value, config]) => ({
  value,
  label: config.label,
}));
// 筛选的枚举与「退款商品策略」页共用一套文案，避免两处各写一套中文
const refundTypeFilters = computed(() => refundTypeOptions().map(({ value, label }) => ({ value, label })));
const channelFilters = computed(() => channelOptions().map(({ value, label }) => ({ value, label })));

const list = useListPage<AutoRefundApplication>((params) =>
  autoRefundApi.applications({
    page: Number(params.page),
    page_size: Number(params.page_size),
    ...(filters.status ? { status: String(filters.status) } : {}),
    ...(filters.refund_type ? { refund_type: String(filters.refund_type) } : {}),
    ...(filters.channel ? { channel: String(filters.channel) } : {}),
    ...(filters.keyword.trim() ? { keyword: filters.keyword.trim() } : {}),
    ...(dateRange.value?.[0] ? { start_date: dateRange.value[0] } : {}),
    ...(dateRange.value?.[1] ? { end_date: dateRange.value[1] } : {}),
  }),
);

// useListPage 的 rows 是内部规避深层解包的 { value } 形态，这里按 Ref 声明：
// 模板里才能按数组用（运行时就是同一个 ref 对象，不会多包一层）
const applications = list.rows as unknown as Ref<AutoRefundApplication[]>;
const { total, loading, pagination, load, search } = list;

function fetchList(): void {
  void load();
}

function handleSearch() {
  void search();
}

function handleReset() {
  filters.keyword = "";
  filters.status = "";
  filters.refund_type = "";
  filters.channel = "";
  dateRange.value = null;
  void search();
}

function isEntityId(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return false;
  const text = String(value);
  return text !== "0" && text !== "-";
}

function userLabel(row: AutoRefundApplication | null | undefined): string {
  const user = row?.user;
  return fieldValue(user?.display_name || user?.nickname || user?.email || user?.phone);
}

function goUser(id: unknown) {
  if (!isEntityId(id)) return;
  router.push(`/admin/users/list/${id}`);
}

function goService(id: unknown) {
  if (!isEntityId(id)) return;
  router.push(`/admin/services/list/${id}`);
}

function goOrder(id: unknown) {
  if (!isEntityId(id)) return;
  router.push(`/admin/finance/orders/${id}`);
}

function goTicket(id: unknown) {
  if (!isEntityId(id)) return;
  router.push(`/admin/tickets/conversations/${id}`);
}

/* ===== 详情抽屉 ===== */

const detail = reactive({
  visible: false,
  loading: false,
  application: null as AutoRefundApplication | null,
});

function openDetail(row: AutoRefundApplication) {
  detail.application = row;
  detail.visible = true;
  void reloadDetail();
}

/**
 * 竞态防护：抽屉可以直接点另一行走（不用先关），慢的旧详情响应返回后会把新申请的数据
 * 覆盖掉——抽屉标题是新单号、内容是旧单号。序号 + 单号双重确认：不是最新一次、
 * 或单号已经不是当前这行，都丢弃。
 */
let detailRequestSeq = 0;

async function reloadDetail() {
  const id = detail.application?.id;
  if (!id) return;

  const currentSeq = ++detailRequestSeq;
  detail.loading = true;
  try {
    const application = await autoRefundApi.application(id);
    if (currentSeq !== detailRequestSeq || detail.application?.id !== id) return;
    detail.application = application;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    if (currentSeq === detailRequestSeq) detail.loading = false;
  }
}

function closeDetail() {
  detail.visible = false;
  detail.application = null;
}

/* ===== 结算 / 驳回 / 作废 ===== */

const ACTION_TEXT: Record<
  ActionKind,
  {
    title: string;
    confirm: string;
    buttonType: "primary" | "warning" | "danger";
    remark: string;
    remarkPlaceholder: string;
    hint: string;
  }
> = {
  settle: {
    title: "结算退款申请",
    confirm: "确认结算",
    buttonType: "primary",
    remark: "结算备注",
    remarkPlaceholder: "填写结算说明，便于后续对账（选填）",
    hint: "结算会走既有退款链路退回用户余额，金额不得超过当前可退金额。",
  },
  reject: {
    title: "驳回退款申请",
    confirm: "确认驳回",
    buttonType: "warning",
    remark: "驳回原因",
    remarkPlaceholder: "填写上游驳回原因，仅本地留痕",
    hint: "",
  },
  close: {
    title: "作废退款申请",
    confirm: "确认作废",
    buttonType: "danger",
    remark: "作废原因",
    remarkPlaceholder: "说明卡死或结果未知的具体情况",
    hint: "作废是手动收口操作，不可撤回：申请退出待处理状态后不再占用幂等闸门。",
  },
};

const actionFormRef = ref<FormInstance>();
const action = reactive({
  kind: "settle" as ActionKind,
  visible: false,
  submitting: false,
  target: null as AutoRefundApplication | null,
  form: { amount: undefined as number | undefined, remark: "" },
});

const actionText = computed(() => ACTION_TEXT[action.kind]);

const actionTargetText = computed(() => {
  const application = action.target;
  if (!application) return "";
  return `目标：${fieldValue(application.application_no)} · ${userLabel(application)} · 预估 ${formatMoney(
    application.estimated_amount,
  )}`;
});

const actionRules = computed<FormRules>(() => {
  if (action.kind === "settle") {
    return {
      amount: [
        { required: true, message: "请填写结算金额", trigger: "blur" },
        {
          validator: (_rule, value, callback) => {
            if (Number(value) > 0) callback();
            else callback(new Error("结算金额必须大于 0"));
          },
          trigger: "blur",
        },
      ],
    };
  }

  const label = action.kind === "reject" ? "驳回原因" : "作废原因";
  return { remark: [{ required: true, message: `请填写${label}`, trigger: "blur" }] };
});

function openAction(kind: ActionKind, row: AutoRefundApplication | null | undefined) {
  if (!row) return;
  if (!canManage.value) {
    ElMessage.warning("没有退款申请的操作权限");
    return;
  }

  const allowed =
    kind === "settle"
      ? canSettleStatus(row.status)
      : kind === "reject"
        ? canRejectStatus(row.status)
        : canCloseStatus(row.status);
  if (!allowed) {
    ElMessage.warning("当前状态不允许这个操作");
    return;
  }

  action.kind = kind;
  action.target = row;
  // 结算金额默认填预估金额：预估值只是参考，管理员按上游实际到账改
  action.form.amount = kind === "settle" ? Number(row.estimated_amount || 0) : undefined;
  action.form.remark = "";
  action.visible = true;
  void nextTick(() => actionFormRef.value?.clearValidate());
}

function handleActionCommand(command: unknown, row: AutoRefundApplication) {
  if (command === "settle" || command === "reject" || command === "close") {
    openAction(command, row);
  }
}

async function submitAction() {
  const application = action.target;
  if (!application) return;

  const valid = await actionFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  const remark = action.form.remark.trim();
  action.submitting = true;
  try {
    if (action.kind === "settle") {
      await autoRefundApi.settle(application.id, {
        amount: Number(Number(action.form.amount ?? 0).toFixed(2)),
        remark: remark || undefined,
      });
      ElMessage.success("已结算");
    } else if (action.kind === "reject") {
      await autoRefundApi.reject(application.id, { remark });
      ElMessage.success("已驳回");
    } else {
      await autoRefundApi.close(application.id, { remark });
      ElMessage.success("已作废");
    }

    action.visible = false;
    await load();
    // 抽屉开着就地重拉，保持弹窗与列表一致（不伪造状态）
    if (detail.visible && detail.application?.id === application.id) await reloadDetail();
  } catch {
    // 后端 message 原样透出（例如「金额超过可退金额」「上游返回 400」），由请求层提示
  } finally {
    action.submitting = false;
  }
}

/* ===== 上游连通性自检 ===== */

const upstreamTest = reactive({
  loading: false,
  result: null as AutoRefundUpstreamTestResult | null,
});

function formatTimeOffset(seconds: number | null): string {
  if (seconds === null) return "未知";
  const rounded = Math.round(seconds);
  return `${rounded > 0 ? `+${rounded}` : rounded} 秒`;
}

const upstreamTestMessage = computed(() => {
  const result = upstreamTest.result;
  if (!result) return "";
  if (!result.ok) return result.message || "上游连接测试失败";

  const parts = [result.message || "上游连通", `机器 ${result.machine_count ?? "-"} 台`];
  if (result.server_time) parts.push(`服务器时间 ${result.server_time}`);
  parts.push(`与本地时间差 ${formatTimeOffset(result.time_offset_seconds)}`);
  if (result.latency_ms !== null) parts.push(`耗时 ${result.latency_ms}ms`);

  return parts.join(" · ");
});

async function runUpstreamTest() {
  upstreamTest.loading = true;
  try {
    upstreamTest.result = await autoRefundApi.testUpstream();
    if (!upstreamTest.result.ok) {
      ElMessage.warning(upstreamTest.result.message || "上游连接测试失败");
    }
  } catch {
    upstreamTest.result = null;
    ElMessage.error("上游连接测试失败");
  } finally {
    upstreamTest.loading = false;
  }
}

const upstreamProductsVisible = ref(false);

onMounted(() => {
  void load();
});
</script>

<style lang="scss" scoped>
.upstream-banner {
  flex-shrink: 0;
}

.page-filter :deep(.el-form--inline) {
  flex-wrap: wrap;
  row-gap: 12px;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
  margin-bottom: 0;
}

.page-filter :deep(.el-form-item.filter-right) {
  flex-shrink: 0;
  margin-right: 0;
  margin-left: auto;
}

.cell-nowrap {
  white-space: nowrap;
}

.cell-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}

.action-hint {
  margin: 0 0 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-color-warning);
}

.action-target {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}
</style>
