<template>
  <div class="page-container">
    <el-card class="page-content logs-card" shadow="never">
      <el-tabs :model-value="activeTab" class="logs-tabs" @tab-change="handleTabChange">
        <el-tab-pane v-for="tab in tabOptions" :key="tab.value" :label="tab.label" :name="tab.value" />
      </el-tabs>

      <!-- 日志通道：每个通道的筛选项由 v3 的 logMeta.filters 决定 -->
      <template v-if="isLogTab(activeTab)">
        <div class="page-filter logs-filter">
          <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
            <el-form-item v-for="item in currentFilters" :key="item.key" :label="item.label">
              <el-select
                v-if="item.type === 'select'"
                v-model="filters[item.key]"
                :placeholder="item.placeholder || '全部'"
                clearable
                :style="{ width: `${item.width || 128}px` }"
                @change="handleSearch"
              >
                <el-option
                  v-for="option in item.options || []"
                  :key="String(option.value)"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
              <el-date-picker
                v-else-if="item.type === 'date'"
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
              <el-input
                v-else
                v-model="filters[item.key]"
                :placeholder="item.placeholder"
                clearable
                :style="{ width: `${item.width || 168}px` }"
                @keyup.enter="handleSearch"
                @clear="handleSearch"
              />
            </el-form-item>
            <el-form-item class="filter-actions">
              <el-button type="primary" @click="handleSearch">搜索</el-button>
              <el-button @click="handleReset">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <!-- 汇总卡：数据来自 /v2/admin/log-summaries/{channel}，与列表同一套筛选条件 -->
        <div v-if="summaryCards.length" class="summary-row">
          <div v-for="card in summaryCards" :key="card.key" class="summary-card">
            <span class="summary-card__label">{{ card.label }}</span>
            <strong class="summary-card__value">{{ card.value }}</strong>
          </div>
        </div>

        <div class="page-table-wrapper">
          <el-table
            v-loading="loading"
            class="page-table"
            :data="displayRows"
            row-key="id"
            height="100%"
            border
          >
            <el-table-column v-if="isUpstreamChannel" type="expand" width="48">
              <template #default="scope">
                <div class="upstream-log-group">
                  <div class="upstream-log-group__title">
                    共 {{ scope.row.log_count || 0 }} 条推送记录
                  </div>
                  <div
                    v-for="log in groupLogs(scope.row)"
                    :key="String(log.id)"
                    class="upstream-log-group__item"
                  >
                    <div class="upstream-log-group__meta">
                      <el-tag size="small" :type="statusTheme(log.status)" effect="light">
                        {{ statusLabel(log.status) }}
                      </el-tag>
                      <span>{{ fieldValue(log.operation) }}</span>
                      <span>{{ fieldValue(log.event) }}</span>
                      <time>{{ formatDateTime(log.occurred_at) }}</time>
                    </div>
                    <div class="upstream-log-group__message">
                      {{ fieldValue(log.message || log.reason_code) }}
                    </div>
                    <el-button link type="primary" @click="openDetail(log)">详情</el-button>
                  </div>
                </div>
              </template>
            </el-table-column>

            <el-table-column
              v-for="col in currentColumns"
              :key="col.key"
              :label="col.label"
              :width="col.width"
              :min-width="col.minWidth"
              :align="col.align || 'left'"
              :fixed="col.fixed"
              :show-overflow-tooltip="col.tooltip"
            >
              <template #default="scope">
                <span v-if="col.key === 'time'" class="cell-sub log-time">
                  {{ formatDateTime(timeOf(scope.row)) }}
                </span>
                <el-tag
                  v-else-if="col.key === 'level'"
                  size="small"
                  :type="levelTheme(scope.row.level)"
                  effect="light"
                >
                  {{ fieldValue(scope.row.level) }}
                </el-tag>
                <el-tag
                  v-else-if="col.key === 'status'"
                  size="small"
                  :type="statusTheme(statusValue(scope.row))"
                  effect="light"
                >
                  {{ statusLabel(statusValue(scope.row)) }}
                </el-tag>
                <el-tag
                  v-else-if="col.key === 'result_status'"
                  size="small"
                  :type="gatewayResultStatusTheme(scope.row.result_status)"
                  effect="light"
                >
                  {{ gatewayResultStatusLabel(scope.row.result_status) }}
                </el-tag>
                <el-tag
                  v-else-if="col.key === 'httpStatus'"
                  size="small"
                  :type="httpStatusTheme(scope.row.status)"
                  effect="light"
                >
                  {{ fieldValue(scope.row.status) }}
                </el-tag>
                <div v-else-if="col.key === 'primary'" class="cell-main">
                  <div class="cell-main__text">
                    <span class="cell-main__title">{{ primaryTitle(scope.row) }}</span>
                    <span class="cell-main__sub">{{ primarySubText(scope.row) }}</span>
                  </div>
                </div>
                <div v-else-if="col.key === 'request'" class="request-cell">
                  <div class="request-cell__head">
                    <el-tag size="small" type="info" effect="plain">
                      {{ fieldValue(scope.row.method) }}
                    </el-tag>
                    <strong>{{ fieldValue(scope.row.path) }}</strong>
                  </div>
                  <span>{{ fieldValue(scope.row.request_id || "无请求号") }}</span>
                </div>
                <div v-else-if="col.key === 'ticket_id'" class="cell-main">
                  <div class="cell-main__text">
                    <el-button
                      link
                      type="primary"
                      :disabled="!isEntityId(scope.row.ticket_id)"
                      @click="goTicket(scope.row.ticket_id)"
                    >
                      工单 #{{ fieldValue(scope.row.ticket_id) }}
                    </el-button>
                    <span class="cell-main__sub">{{ scope.row.log_count || 1 }} 条推送记录</span>
                  </div>
                </div>
                <div v-else-if="col.key === 'message'" class="log-message-cell">
                  <div v-if="isTextLog" class="log-message">
                    <el-tag v-if="messageTag(scope.row)" size="small" effect="light" class="log-message__tag">
                      {{ messageTag(scope.row) }}
                    </el-tag>
                    <span class="log-message__body">
                      <template v-for="(seg, si) in parseMessageSegments(scope.row)" :key="si">
                        <span v-if="seg.type === 'text'">{{ seg.text }}</span>
                        <el-tag
                          v-else
                          size="small"
                          effect="plain"
                          class="log-message__id-tag"
                          :title="idSegmentTitle(seg)"
                          @click="copyId(seg.label, seg.id)"
                        >
                          {{ seg.label }}:{{ seg.id }}
                        </el-tag>
                      </template>
                    </span>
                  </div>
                  <span v-else class="line-clamp">{{ messageText(scope.row) }}</span>
                </div>
                <span
                  v-else-if="col.key === 'error' || col.key === 'error_msg'"
                  :class="{ 'danger-text': Boolean(scope.row.error_msg) }"
                >
                  {{ fieldValue(scope.row.error_msg) }}
                </span>
                <span v-else-if="col.key === 'gateway'">{{ gatewayLabel(scope.row.gateway) }}</span>
                <span v-else-if="col.key === 'subject_type'">{{ subjectText(scope.row) }}</span>
                <el-button
                  v-else-if="col.key === 'actions'"
                  link
                  type="primary"
                  @click="openDetail(scope.row)"
                >
                  详情
                </el-button>
                <span v-else>{{ fieldValue(scope.row[col.key]) }}</span>
              </template>
            </el-table-column>

            <template #empty>
              <el-empty description="暂无日志" :image-size="90" />
            </template>
          </el-table>
        </div>

        <Pagination
          v-model:page="pagination.pageNum"
          v-model:limit="pagination.pageSize"
          :total="total"
          :page-sizes="[10, 15, 20, 50, 100]"
          class="page-pagination"
          @pagination="fetchLogs"
        />
      </template>

      <!-- 定时任务：环境概览 + 按来源分组的任务表 -->
      <div v-else-if="activeTab === 'schedules'" v-loading="scheduleLoading" class="logs-scroll">
        <el-alert
          v-if="!canViewSchedules"
          type="warning"
          :closable="false"
          show-icon
          title="当前账号缺少 schedule.view 权限，无法查看定时任务。"
        />
        <template v-else>
          <div v-if="scheduleEnvAlerts.length" class="schedule-env-grid">
            <article
              v-for="alert in scheduleEnvAlerts"
              :key="alert.key"
              class="schedule-env-item"
              :class="[
                `schedule-env-item--${alert.theme}`,
                { 'schedule-env-item--clickable': isQueueEnvKey(alert.key) && canManageQueueJobs },
              ]"
              :role="isQueueEnvKey(alert.key) && canManageQueueJobs ? 'button' : undefined"
              @click="openQueueDrawerFromEnv(alert.key)"
            >
              <div class="schedule-env-item__head">
                <el-tag :type="alert.theme" size="small" effect="light">{{ alert.label }}</el-tag>
                <strong>{{ alert.value }}</strong>
              </div>
              <span v-if="alert.detail" class="schedule-env-item__detail">{{ alert.detail }}</span>
            </article>
          </div>

          <section class="schedule-section">
            <div class="section-title">
              <h2>已注册任务</h2>
              <p>共 {{ scheduleTasks.length }} 个任务</p>
            </div>
            <el-alert
              type="info"
              :closable="false"
              show-icon
              class="schedule-execution-tip"
              title="自动化任务通常需要 1 分钟左右执行完成，提交后请稍候查看状态。"
            />

            <div class="schedule-task-toolbar">
              <div class="schedule-task-stats" aria-label="任务来源统计">
                <div class="schedule-task-stat">
                  <span>系统任务</span>
                  <strong>{{ scheduleSystemTasks.length }}</strong>
                </div>
                <div class="schedule-task-stat schedule-task-stat--third-party">
                  <span>第三方任务</span>
                  <strong>{{ scheduleThirdPartyTasks.length }}</strong>
                </div>
              </div>
              <el-radio-group v-model="scheduleSourceFilter" class="schedule-task-filter">
                <el-radio-button v-for="item in scheduleSourceOptions" :key="item.value" :value="item.value">
                  {{ item.label }}
                </el-radio-button>
              </el-radio-group>
              <el-button v-if="canManageQueueJobs" plain @click="openQueueDrawer('failed')">
                管理队列任务
              </el-button>
            </div>

            <div class="schedule-task-groups">
              <section v-for="group in visibleScheduleTaskGroups" :key="group.key" class="schedule-task-group">
                <div class="schedule-task-group__head">
                  <div>
                    <h3>{{ group.title }}</h3>
                    <p>{{ group.description }}</p>
                  </div>
                  <el-tag :type="group.theme" size="small" effect="light">
                    {{ group.tasks.length }} 个任务
                  </el-tag>
                </div>
                <el-table
                  v-if="group.tasks.length"
                  :data="group.tasks"
                  row-key="key"
                  border
                  size="small"
                >
                  <el-table-column label="任务名称" min-width="260">
                    <template #default="scope">
                      <div class="schedule-task-cell">
                        <div class="schedule-task-cell__name">
                          <strong>{{ fieldValue(scope.row.title || scope.row.key) }}</strong>
                          <el-tag size="small" :type="scheduleTaskSourceTheme(scope.row)" effect="light">
                            {{ fieldValue(scope.row.source_label || group.title) }}
                          </el-tag>
                        </div>
                        <span class="cell-sub">{{ fieldValue(scope.row.category) }}</span>
                      </div>
                    </template>
                  </el-table-column>
                  <el-table-column label="刷新周期" min-width="180">
                    <template #default="scope">
                      <div class="cell-main__text">
                        <span class="cell-main__title">{{ formatScheduleCycle(scope.row) }}</span>
                        <span class="cell-main__sub">{{ fieldValue(scope.row.expression) }}</span>
                      </div>
                    </template>
                  </el-table-column>
                  <el-table-column label="最后执行" width="170">
                    <template #default="scope">
                      <span class="cell-sub log-time">
                        {{ fieldValue(scope.row.last_run_at || toRecord(scope.row.last_log).time) }}
                      </span>
                    </template>
                  </el-table-column>
                  <el-table-column label="状态" width="110" align="center">
                    <template #default="scope">
                      <el-tag size="small" :type="levelTheme(toRecord(scope.row.last_log).level)" effect="light">
                        {{ fieldValue(toRecord(scope.row.last_log).level || "待执行") }}
                      </el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column label="下次执行" width="170">
                    <template #default="scope">
                      <span class="cell-sub log-time">{{ fieldValue(scope.row.next_run_at) }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="操作" width="120" align="center">
                    <template #default="scope">
                      <el-button
                        v-if="scope.row.manual_triggerable"
                        link
                        type="primary"
                        :loading="triggeringKey === scope.row.key"
                        :disabled="!canTriggerSchedules"
                        @click="triggerTask(scope.row)"
                      >
                        立即执行
                      </el-button>
                      <span v-else class="cell-sub">自动</span>
                    </template>
                  </el-table-column>
                </el-table>
                <el-empty v-else :description="`暂无${group.title}`" :image-size="80" />
              </section>
            </div>
          </section>
        </template>
      </div>

      <!-- 日志清理 -->
      <div v-else v-loading="cleanupLoading" class="logs-scroll">
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          title="日志清理为不可逆操作，请确认保留天数、清理类型和确认文本。"
        />
        <el-alert
          v-if="!canManageLogCleanup"
          type="warning"
          :closable="false"
          show-icon
          class="cleanup-alert"
          title="当前账号缺少 log.manage 权限，只能查看清理概览，不能执行清理。"
        />

        <section class="cleanup-section">
          <div class="section-title">
            <h2>数据库日志概览</h2>
            <p>当前可清理的数据库日志记录总览。</p>
          </div>
          <div class="cleanup-card-grid">
            <article v-for="item in databaseCards" :key="item.key">
              <span>{{ item.label }}</span>
              <strong>{{ item.value }}</strong>
            </article>
          </div>
        </section>

        <section class="cleanup-section">
          <div class="section-title">
            <h2>文件日志概览</h2>
            <p>当前 laravel.log 的基础信息与日志条目数量。</p>
          </div>
          <div class="cleanup-card-grid">
            <article v-for="item in fileCards" :key="item.key">
              <span>{{ item.label }}</span>
              <strong>{{ item.value }}</strong>
            </article>
          </div>
          <div class="file-meta-grid">
            <article>
              <span>文件路径</span>
              <strong>{{ fieldValue(toRecord(cleanupOverview.file).path) }}</strong>
            </article>
            <article>
              <span>最后更新时间</span>
              <strong>{{ formatDateTime(toRecord(cleanupOverview.file).updated_at) }}</strong>
            </article>
          </div>
        </section>

        <section class="cleanup-section">
          <div class="section-title">
            <h2>执行清理</h2>
            <p>请输入确认文本后执行清理。</p>
          </div>
          <el-form class="cleanup-form" label-position="top" :model="cleanupForm">
            <el-form-item label="清理类型">
              <el-select v-model="cleanupForm.type" placeholder="请选择清理类型">
                <el-option
                  v-for="item in cleanupTypes"
                  :key="String(item.value)"
                  :label="String(item.label || item.value)"
                  :value="String(item.value)"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="保留天数">
              <el-input-number v-model="cleanupForm.keep_days" :min="1" :max="3650" style="width: 100%" />
            </el-form-item>
            <el-form-item label="确认文本">
              <el-input v-model="cleanupForm.confirm_text" clearable placeholder="请输入 立即清理" />
            </el-form-item>
            <div class="cleanup-actions">
              <el-button
                type="danger"
                :loading="cleanupSubmitting"
                :disabled="cleanupSubmitDisabled"
                @click="handleCleanup"
              >
                立即清理
              </el-button>
              <el-button @click="cleanupForm.confirm_text = ''">清空确认</el-button>
            </div>
          </el-form>
        </section>

        <section v-if="lastCleanupResult" class="cleanup-section">
          <div class="section-title">
            <h2>最近一次清理结果</h2>
            <p>显示本次清理范围、截止时间和影响条数。</p>
          </div>
          <div class="file-meta-grid">
            <article>
              <span>清理类型</span>
              <strong>{{ fieldValue(lastCleanupResult.type) }}</strong>
            </article>
            <article>
              <span>保留天数</span>
              <strong>{{ fieldValue(lastCleanupResult.keep_days) }} 天</strong>
            </article>
            <article>
              <span>截止时间</span>
              <strong>{{ formatDateTime(lastCleanupResult.cutoff_at) }}</strong>
            </article>
            <article>
              <span>影响条数</span>
              <strong>{{ affectedCountText }}</strong>
            </article>
          </div>
          <pre class="json-block">{{ formatJson(lastCleanupResult.affected) }}</pre>
        </section>
      </div>
    </el-card>

    <LogDetailDrawer
      :visible="detailVisible"
      :current-log="currentLog"
      :active-tab="activeTab"
      @close="closeDetailDrawer"
    />

    <QueueJobsDrawer
      :visible="queueDrawerVisible"
      :initial-queue="queueDrawerQueue"
      @close="queueDrawerVisible = false"
      @changed="loadScheduleOverview"
    />
  </div>
</template>

<script setup lang="ts">
import { logApi, LogPermissions, type LogCleanupResult, type LogListParams } from "@/api/logs";
import { useListPage } from "@/composables/useListPage";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";
import { useRoute, useRouter } from "vue-router";

import LogDetailDrawer from "./components/LogDetailDrawer.vue";
import QueueJobsDrawer from "./components/QueueJobsDrawer.vue";

type Row = Record<string, unknown>;

type LogTab =
  | "system"
  | "runtime"
  | "admin-logins"
  | "api"
  | "sms"
  | "email"
  | "tasks"
  | "gateway"
  | "upstream"
  | "upstream-uploads";
type LogsTab = LogTab | "schedules" | "cleanup";
type TagType = "primary" | "success" | "warning" | "danger" | "info";

interface FilterOption {
  label: string;
  value: string;
}

interface FilterDef {
  key: string;
  label: string;
  type?: "input" | "select" | "date";
  placeholder?: string;
  width?: number;
  options?: FilterOption[];
}

interface ColumnDef {
  key: string;
  label: string;
  width?: number;
  minWidth?: number;
  align?: "left" | "center" | "right";
  tooltip?: boolean;
  fixed?: "left" | "right";
}

const route = useRoute();
const router = useRouter();

const LOG_TABS: LogTab[] = [
  "system",
  "runtime",
  "admin-logins",
  "api",
  "sms",
  "email",
  "tasks",
  "gateway",
  "upstream",
  "upstream-uploads",
];

const tabOptions: Array<{ label: string; value: LogsTab }> = [
  { label: "系统日志", value: "system" },
  { label: "运行日志", value: "runtime" },
  { label: "管理员登录", value: "admin-logins" },
  { label: "API 日志", value: "api" },
  { label: "短信日志", value: "sms" },
  { label: "邮件日志", value: "email" },
  { label: "自动任务日志", value: "tasks" },
  { label: "网关日志", value: "gateway" },
  { label: "工单推送", value: "upstream" },
  { label: "上传/清理", value: "upstream-uploads" },
  { label: "定时任务", value: "schedules" },
  { label: "日志清理", value: "cleanup" },
];

const activeTab = ref<LogsTab>(resolveRouteTab());
const dateRange = ref<[string, string] | null>(null);
const filters = reactive<Record<string, string>>({
  keyword: "",
  actor_keyword: "",
  description_keyword: "",
  ip_address: "",
  level: "",
  task_key: "",
  method: "",
  module: "",
  user_type: "",
  status: "",
  phone: "",
  email: "",
  gateway: "",
  gateway_key: "",
  driver_key: "",
  plugin_id: "",
  trace_id: "",
  action: "",
  result_status: "",
  actor_type: "",
  subject_type: "",
  ticket_id: "",
  ticket_reply_id: "",
  operation: "",
  event: "",
  reason_code: "",
  provider_key: "",
  supplier_id: "",
});

const summary = ref<Record<string, unknown>>({});
const detailVisible = ref(false);
const currentLog = ref<Row | null>(null);
const scheduleSourceFilter = ref<"all" | "system" | "third_party">("all");
const scheduleOverview = ref<Record<string, unknown>>({ tasks: [], recent_logs: [] });
const triggeringKey = ref("");
const queueDrawerVisible = ref(false);
const queueDrawerQueue = ref<"pending" | "failed">("failed");
const cleanupOverview = ref<Record<string, unknown>>({ database: {}, file: {}, supported_cleanup_types: [] });
const cleanupSubmitting = ref(false);
const lastCleanupResult = ref<LogCleanupResult | null>(null);
const cleanupForm = reactive({ type: "", keep_days: 30, confirm_text: "" });

const logLevelOptions = ["DEBUG", "INFO", "NOTICE", "WARNING", "ERROR", "CRITICAL", "ALERT", "EMERGENCY"].map(
  (value) => ({ label: value, value }),
);
const methodOptions = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"].map((value) => ({
  label: value,
  value,
}));
const httpStatusOptions = [200, 201, 204, 400, 401, 403, 404, 422, 500].map((value) => ({
  label: String(value),
  value: String(value),
}));
const notifyStatusOptions: FilterOption[] = [
  { label: "待发送", value: "pending" },
  { label: "发送成功", value: "success" },
  { label: "发送失败", value: "failed" },
];
const taskStatusOptions: FilterOption[] = [
  { label: "成功", value: "success" },
  { label: "失败", value: "failed" },
  { label: "跳过", value: "skipped" },
];
const upstreamStatusOptions: FilterOption[] = [
  { label: "等待发送", value: "pending" },
  { label: "发送中", value: "sending" },
  { label: "已转发", value: "delivered" },
  { label: "转发失败", value: "failed" },
  { label: "未转发", value: "skipped" },
];
const gatewayOptions: FilterOption[] = [
  { label: "支付宝", value: "alipay" },
  { label: "微信支付", value: "wechat" },
  { label: "Stripe", value: "stripe" },
  { label: "支付宝当面付（历史）", value: "alipay_f2f" },
];
const gatewayActionOptions: FilterOption[] = [
  { label: "预下单", value: "precreate" },
  { label: "回调通知", value: "notify" },
  { label: "主动查询", value: "query" },
  { label: "退款", value: "refund" },
];
const gatewayResultOptions: FilterOption[] = [
  { label: "成功", value: "success" },
  { label: "失败", value: "failed" },
  { label: "处理中", value: "pending" },
  { label: "未知", value: "unknown" },
];
const actorTypeOptions: FilterOption[] = [
  { label: "管理员", value: "admin" },
  { label: "客户", value: "client" },
  { label: "系统", value: "system" },
];
const userTypeOptions: FilterOption[] = [
  { label: "管理员", value: "admin" },
  { label: "客户", value: "client" },
  { label: "访客", value: "guest" },
];
const activitySubjectOptions: FilterOption[] = [
  { label: "账单", value: "invoice" },
  { label: "订单", value: "order" },
  { label: "支付", value: "payment" },
  { label: "实例", value: "service" },
  { label: "用户", value: "user" },
  { label: "工单", value: "ticket" },
  { label: "商品", value: "product" },
  { label: "优惠券", value: "coupon" },
  { label: "系统", value: "system" },
];
const taskLogOptions: FilterOption[] = [
  { value: "refresh-hosting-panel-auth", label: "接口认证刷新" },
  { value: "service-auto-renew", label: "实例自动续费" },
  { value: "referral-release-rewards", label: "推荐奖励释放" },
  { value: "service-lifecycle-maintenance", label: "实例生命周期维护" },
  { value: "service-status-sync", label: "用户商品状态同步" },
  { value: "billing-maintenance", label: "账单自动化维护" },
  { value: "product-upstream-config-sync", label: "上游商品配置同步" },
  { value: "coupon-campaign-dispatch", label: "优惠券活动发放" },
  { value: "ticket-auto-close", label: "工单自动关闭" },
  { value: "order-cleanup", label: "账单与充值清理" },
];

/** 各通道筛选项与 v3 logMeta.filters 一一对应（date 统一渲染成日期范围） */
const filterDefs: Record<LogTab, FilterDef[]> = {
  system: [
    { key: "actor_keyword", label: "操作人", placeholder: "操作人、模块或描述" },
    { key: "description_keyword", label: "描述关键词", placeholder: "描述关键词" },
    { key: "ip_address", label: "IP 地址", placeholder: "IP 地址", width: 150 },
    { key: "module", label: "模块", placeholder: "模块，例如 auth / order" },
    { key: "actor_type", label: "操作人类型", type: "select", options: actorTypeOptions },
    { key: "subject_type", label: "关联类型", type: "select", options: activitySubjectOptions, width: 140 },
    { key: "date", label: "记录时间", type: "date" },
  ],
  runtime: [
    { key: "level", label: "级别", type: "select", options: logLevelOptions, width: 120 },
    { key: "plugin_id", label: "插件 ID", placeholder: "插件 ID", width: 140 },
    { key: "gateway_key", label: "业务 key", placeholder: "业务网关 key" },
    { key: "driver_key", label: "驱动 key", placeholder: "驱动 key" },
    { key: "trace_id", label: "Trace", placeholder: "Trace ID" },
    { key: "keyword", label: "关键词", placeholder: "日志内容、插件 key 或 Trace ID" },
    { key: "date", label: "记录时间", type: "date" },
  ],
  "admin-logins": [
    { key: "keyword", label: "关键词", placeholder: "账号、昵称、角色或 IP", width: 220 },
    { key: "date", label: "登录时间", type: "date" },
  ],
  api: [
    { key: "keyword", label: "关键词", placeholder: "路径、模块、请求号或 IP", width: 220 },
    { key: "method", label: "请求方法", type: "select", options: methodOptions, width: 120 },
    { key: "module", label: "模块", placeholder: "模块", width: 140 },
    { key: "user_type", label: "调用端", type: "select", options: userTypeOptions, width: 110 },
    { key: "status", label: "状态码", type: "select", placeholder: "全部状态码", options: httpStatusOptions, width: 120 },
    { key: "date", label: "记录时间", type: "date" },
  ],
  sms: [
    { key: "phone", label: "手机号", placeholder: "输入接收手机号", width: 150 },
    { key: "plugin_id", label: "插件 ID", placeholder: "插件 ID", width: 130 },
    { key: "driver_key", label: "驱动 key", placeholder: "驱动 key" },
    { key: "trace_id", label: "Trace", placeholder: "Trace ID" },
    { key: "keyword", label: "关键词", placeholder: "搜索模板编号、请求号或内容" },
    { key: "status", label: "状态", type: "select", placeholder: "全部发送状态", options: notifyStatusOptions, width: 128 },
  ],
  email: [
    { key: "email", label: "收件邮箱", placeholder: "输入收件邮箱" },
    { key: "plugin_id", label: "插件 ID", placeholder: "插件 ID", width: 130 },
    { key: "driver_key", label: "驱动 key", placeholder: "驱动 key" },
    { key: "trace_id", label: "Trace", placeholder: "Trace ID" },
    { key: "keyword", label: "关键词", placeholder: "搜索模板编号、主题或正文关键词" },
    { key: "status", label: "状态", type: "select", placeholder: "全部发送状态", options: notifyStatusOptions, width: 128 },
  ],
  tasks: [
    { key: "task_key", label: "任务名称", type: "select", options: taskLogOptions, width: 180 },
    { key: "status", label: "状态", type: "select", placeholder: "全部任务状态", options: taskStatusOptions, width: 128 },
    { key: "level", label: "级别", type: "select", options: logLevelOptions, width: 120 },
    { key: "keyword", label: "关键词", placeholder: "任务名称或日志内容" },
    { key: "date", label: "记录时间", type: "date" },
  ],
  gateway: [
    { key: "keyword", label: "关键词", placeholder: "交易号、网关名、Trace ID 或错误信息" },
    { key: "gateway", label: "支付网关", type: "select", options: gatewayOptions, width: 150 },
    { key: "gateway_key", label: "业务 key", placeholder: "业务网关 key" },
    { key: "plugin_id", label: "插件 ID", placeholder: "插件 ID", width: 130 },
    { key: "trace_id", label: "Trace", placeholder: "Trace ID" },
    { key: "action", label: "网关操作", type: "select", options: gatewayActionOptions, width: 128 },
    { key: "result_status", label: "结果状态", type: "select", options: gatewayResultOptions, width: 120 },
    { key: "date", label: "记录时间", type: "date" },
  ],
  upstream: [
    { key: "keyword", label: "关键词", placeholder: "工单号、原因或日志内容" },
    { key: "ticket_id", label: "工单 ID", placeholder: "工单 ID", width: 120 },
    { key: "ticket_reply_id", label: "回复 ID", placeholder: "回复 ID", width: 120 },
    { key: "status", label: "状态", type: "select", placeholder: "全部转发状态", options: upstreamStatusOptions, width: 128 },
    { key: "operation", label: "操作", placeholder: "操作，例如 ticket.create" },
    { key: "event", label: "事件", placeholder: "事件，例如 failed", width: 140 },
    { key: "reason_code", label: "原因码", placeholder: "原因码", width: 140 },
    { key: "provider_key", label: "Provider", placeholder: "Provider key", width: 140 },
    { key: "supplier_id", label: "供应商 ID", placeholder: "供应商 ID", width: 120 },
    { key: "date", label: "发生时间", type: "date" },
  ],
  "upstream-uploads": [
    { key: "level", label: "级别", type: "select", options: logLevelOptions, width: 120 },
    { key: "keyword", label: "关键词", placeholder: "上传、清理或拒绝原因" },
    { key: "date", label: "记录时间", type: "date" },
  ],
};

/** 列定义取自 v3 baseLogColumns：时间列定宽单行，内容列按 min-width 均摊 */
const tableColumns: Record<LogTab, ColumnDef[]> = {
  system: [
    { key: "time", label: "时间", width: 170 },
    { key: "primary", label: "操作人", minWidth: 180 },
    { key: "actor_type", label: "操作人类型", width: 120 },
    { key: "message", label: "描述", minWidth: 320 },
    { key: "ip_address", label: "IP 地址", width: 150 },
    { key: "subject_type", label: "关联对象", width: 140 },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
  runtime: [
    { key: "time", label: "记录时间", width: 170 },
    { key: "level", label: "级别", width: 100, align: "center" },
    { key: "plugin_key", label: "插件 key", minWidth: 120, tooltip: true },
    { key: "trace_id", label: "Trace ID", minWidth: 180, tooltip: true },
    { key: "message", label: "日志内容", minWidth: 520 },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
  "admin-logins": [
    { key: "primary", label: "账号信息", minWidth: 230 },
    { key: "role_name", label: "角色", minWidth: 140 },
    { key: "ip_address", label: "登录 IP", minWidth: 150 },
    { key: "time", label: "登录时间", width: 170 },
    { key: "status", label: "来源", width: 120, align: "center" },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
  api: [
    { key: "request", label: "请求", minWidth: 320 },
    { key: "httpStatus", label: "状态码", width: 100, align: "center" },
    { key: "module", label: "模块", minWidth: 120 },
    { key: "primary", label: "调用端", minWidth: 160 },
    { key: "ip_address", label: "IP", minWidth: 140 },
    { key: "time", label: "记录时间", width: 170 },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
  sms: [
    { key: "id", label: "ID", width: 72 },
    { key: "primary", label: "接收信息", minWidth: 200 },
    { key: "template_code", label: "模板编号", width: 116, tooltip: true },
    { key: "message", label: "内容摘要", minWidth: 240 },
    { key: "status", label: "状态", width: 100, align: "center" },
    { key: "driver_key", label: "驱动 key", minWidth: 112, tooltip: true },
    { key: "trace_id", label: "Trace ID", minWidth: 150, tooltip: true },
    { key: "request_id", label: "请求号", minWidth: 150, tooltip: true },
    { key: "error", label: "错误信息", minWidth: 190 },
    { key: "time", label: "创建时间", width: 156 },
    { key: "actions", label: "操作", width: 80, fixed: "right", align: "center" },
  ],
  email: [
    { key: "id", label: "ID", width: 72 },
    { key: "primary", label: "收件信息", minWidth: 200 },
    { key: "template_code", label: "模板编号", width: 116, tooltip: true },
    { key: "subject", label: "主题", minWidth: 200, tooltip: true },
    { key: "message", label: "正文摘要", minWidth: 240 },
    { key: "status", label: "状态", width: 100, align: "center" },
    { key: "driver_key", label: "驱动 key", minWidth: 112, tooltip: true },
    { key: "trace_id", label: "Trace ID", minWidth: 150, tooltip: true },
    { key: "error", label: "错误信息", minWidth: 190 },
    { key: "time", label: "创建时间", width: 156 },
    { key: "actions", label: "操作", width: 80, fixed: "right", align: "center" },
  ],
  tasks: [
    { key: "time", label: "记录时间", width: 170 },
    { key: "primary", label: "任务", minWidth: 220 },
    { key: "status", label: "状态", width: 110, align: "center" },
    { key: "level", label: "级别", width: 100, align: "center" },
    { key: "duration_ms", label: "耗时(ms)", width: 110 },
    { key: "message", label: "摘要", minWidth: 360 },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
  gateway: [
    { key: "time", label: "记录时间", width: 170 },
    { key: "gateway", label: "网关", width: 110 },
    { key: "gateway_key", label: "业务 key", minWidth: 120, tooltip: true },
    { key: "action", label: "动作", width: 110 },
    { key: "out_trade_no", label: "商户单号", minWidth: 180, tooltip: true },
    { key: "trade_no", label: "交易号", minWidth: 180, tooltip: true },
    { key: "trace_id", label: "Trace ID", minWidth: 170, tooltip: true },
    { key: "result_status", label: "结果", width: 90, align: "center" },
    { key: "error_msg", label: "错误信息", minWidth: 150, tooltip: true },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
  upstream: [
    { key: "time", label: "发生时间", width: 170 },
    { key: "ticket_id", label: "工单号", width: 130 },
    { key: "operation", label: "动作", width: 130 },
    { key: "event", label: "事件", width: 110 },
    { key: "status", label: "状态", width: 100, align: "center" },
    { key: "reason_code", label: "原因码", minWidth: 170, tooltip: true },
    { key: "message", label: "结果说明", minWidth: 320 },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
  "upstream-uploads": [
    { key: "time", label: "记录时间", width: 170 },
    { key: "level", label: "级别", width: 100, align: "center" },
    { key: "message", label: "日志内容", minWidth: 520 },
    { key: "actions", label: "操作", width: 90, fixed: "right", align: "center" },
  ],
};

/** 后端只在部分通道提供独立汇总（api / gateway / admin-logins 走 legacy 回退，口径不可靠，不展示汇总卡） */
const SUMMARY_CHANNELS: LogTab[] = [
  "system",
  "runtime",
  "sms",
  "email",
  "tasks",
  "upstream",
  "upstream-uploads",
];

const SUMMARY_LABELS: Record<string, string> = {
  total: "总数",
  success: "成功",
  failed: "失败",
  pending: "待发送",
  sending: "发送中",
  delivered: "已送达",
  skipped: "已跳过",
  errors: "错误",
  warnings: "警告",
  infos: "信息",
  tasks: "任务数",
  modules: "模块数",
};

const currentFilters = computed<FilterDef[]>(() =>
  isLogTab(activeTab.value) ? filterDefs[activeTab.value] : [],
);
const currentColumns = computed<ColumnDef[]>(() =>
  isLogTab(activeTab.value) ? tableColumns[activeTab.value] : [],
);
const isUpstreamChannel = computed(() => activeTab.value === "upstream");
const isTextLog = computed(
  () =>
    activeTab.value === "system" ||
    activeTab.value === "runtime" ||
    activeTab.value === "tasks" ||
    activeTab.value === "upstream-uploads",
);
const summaryCards = computed(() =>
  Object.entries(summary.value)
    .filter(([key, value]) => key in SUMMARY_LABELS && value !== null && typeof value !== "object")
    .map(([key, value]) => ({ key, label: SUMMARY_LABELS[key], value: numberText(value) })),
);

const { rows, total, loading, pagination, load: loadLogs } = useListPage<Row>(
  (params) => logApi.list(activeTab.value as LogTab, params as LogListParams),
  { pageSize: 15, params: buildLogParams },
);

/** 上游日志按工单聚合：后端可能已按工单分组（带 logs），否则前端按 ticket_id 归并 */
const displayRows = computed<Row[]>(() => {
  if (!isUpstreamChannel.value) return rows.value;
  if (rows.value.some((row) => Array.isArray(row.logs))) {
    return rows.value.map((row) => {
      const logs = Array.isArray(row.logs) ? (row.logs as Row[]) : [row];
      return { ...row, logs, log_count: Number(row.log_count || logs.length) };
    });
  }

  const groups = new Map<string, Row>();
  for (const row of rows.value) {
    const ticketId = String(row.ticket_id || row.id || "unknown");
    const groupKey = `ticket-${ticketId}`;
    const current = groups.get(groupKey);
    if (current) {
      (current.logs as Row[]).push(row);
      current.log_count = Number(current.log_count || 0) + 1;
      continue;
    }
    groups.set(groupKey, { ...row, id: groupKey, group_key: groupKey, logs: [row], log_count: 1 });
  }
  return [...groups.values()];
});

const canViewSchedules = computed(() => hasPerm(LogPermissions.SCHEDULE_VIEW));
const canTriggerSchedules = computed(() => hasPerm(LogPermissions.SCHEDULE_TRIGGER));
const canManageQueueJobs = computed(() => hasPerm(LogPermissions.SCHEDULE_QUEUE_MANAGE));
const canManageLogCleanup = computed(() => hasPerm(LogPermissions.LOG_MANAGE));
const scheduleLoading = ref(false);
const cleanupLoading = ref(false);

const scheduleTasks = computed(() => asArray(scheduleOverview.value.tasks));
const scheduleSystemTasks = computed(() =>
  scheduleTasks.value.filter((task) => scheduleTaskSourceType(task) === "system"),
);
const scheduleThirdPartyTasks = computed(() =>
  scheduleTasks.value.filter((task) => scheduleTaskSourceType(task) === "third_party"),
);
const scheduleSourceOptions = computed(() => [
  { label: `全部 ${scheduleTasks.value.length}`, value: "all" },
  { label: `系统 ${scheduleSystemTasks.value.length}`, value: "system" },
  { label: `第三方 ${scheduleThirdPartyTasks.value.length}`, value: "third_party" },
]);
const scheduleTaskGroups = computed(() => [
  {
    key: "system",
    title: "系统任务",
    description: "核心自动化",
    theme: "primary" as TagType,
    tasks: scheduleSystemTasks.value,
  },
  {
    key: "third_party",
    title: "第三方任务",
    description: "插件 / Addon / Hook",
    theme: "warning" as TagType,
    tasks: scheduleThirdPartyTasks.value,
  },
]);
const visibleScheduleTaskGroups = computed(() => {
  if (scheduleSourceFilter.value === "all") return scheduleTaskGroups.value;
  return scheduleTaskGroups.value.filter((group) => group.key === scheduleSourceFilter.value);
});
const scheduleEnvironment = computed(() => toRecord(scheduleOverview.value.environment));
const scheduleMutex = computed(() => toRecord(scheduleEnvironment.value.schedule_mutex));
const scheduleAutomationConfig = computed(() => toRecord(scheduleEnvironment.value.automation_config));
const scheduleEnvAlerts = computed(() => {
  const env = scheduleEnvironment.value;
  if (Object.keys(env).length === 0) return [];
  const alerts: Array<{ key: string; label: string; value: string; detail?: string; theme: TagType }> = [];

  const mutex = scheduleMutex.value;
  const mutexEnabled = Boolean(mutex.enabled);
  alerts.push({
    key: "mutex",
    label: "调度互斥",
    value: mutexEnabled ? "已启用" : "降级中",
    detail: mutexEnabled
      ? String(mutex.mode || "without_overlapping")
      : `${String(mutex.reason || "未知原因")}（${String(mutex.cache_store || "未知缓存")}/${String(
          mutex.os_family || "未知系统",
        )}）`,
    theme: mutexEnabled ? "success" : "warning",
  });

  const businessQueue = String(env.business_queue || "");
  const automationQueue = String(env.automation_queue || "");
  if (businessQueue && automationQueue) {
    alerts.push({
      key: "queue_isolation",
      label: "队列隔离",
      value: "业务与定时已分离",
      detail: `业务：${businessQueue}；定时：${automationQueue}`,
      theme: "success",
    });
  }

  const pendingJobs = env.pending_jobs;
  if (typeof pendingJobs === "number") {
    alerts.push({
      key: "pending_jobs",
      label: "待处理任务",
      value: String(pendingJobs),
      detail: env.queue_runtime_mode ? `队列模式：${String(env.queue_runtime_mode)}` : undefined,
      theme: pendingJobs > 50 ? "danger" : pendingJobs > 10 ? "warning" : "success",
    });
  }

  const failedJobs = env.failed_jobs;
  if (typeof failedJobs === "number") {
    alerts.push({
      key: "failed_jobs",
      label: "失败队列任务",
      value: String(failedJobs),
      detail: failedJobs > 0 ? "failed_jobs 表累计失败记录，建议排查后重试或清理" : undefined,
      theme: failedJobs > 0 ? "danger" : "success",
    });
  }

  const automationStatus = String(scheduleAutomationConfig.value.status || "loaded");
  if (automationStatus !== "loaded") {
    alerts.push({
      key: "automation_config",
      label: "自动化配置",
      value: automationStatus === "fallback_default" ? "回退默认" : automationStatus,
      detail: String(scheduleAutomationConfig.value.fallback_reason || "配置读取失败"),
      theme: "warning",
    });
  }

  return alerts;
});

const cleanupTypes = computed(() => asArray(cleanupOverview.value.supported_cleanup_types));
const databaseCards = computed(() => {
  const database = toRecord(cleanupOverview.value.database);
  return [
    { key: "sms", label: "短信日志", value: numberText(database.sms) },
    { key: "email", label: "邮件日志", value: numberText(database.email) },
    { key: "api", label: "API 日志", value: numberText(database.api) },
    { key: "admin_login", label: "管理员登录日志", value: numberText(database.admin_login) },
    { key: "schedule_run", label: "调度执行日志", value: numberText(database.schedule_run) },
    { key: "ticket_upstream", label: "工单推送日志", value: numberText(database.ticket_upstream) },
  ];
});
const fileCards = computed(() => {
  const file = toRecord(cleanupOverview.value.file);
  return [
    { key: "exists", label: "日志文件状态", value: file.exists ? "存在" : "缺失" },
    { key: "size_bytes", label: "文件大小", value: formatBytes(file.size_bytes) },
    { key: "task_log_count", label: "自动任务日志条数", value: numberText(file.task_log_count) },
    {
      key: "runtime_log_count",
      label: "运行日志条数",
      value: numberText(file.runtime_log_count ?? file.system_log_count),
    },
  ];
});
const affectedCountText = computed(() => {
  const affected = Object.values(toRecord(lastCleanupResult.value?.affected));
  return affected.reduce((sum: number, value) => sum + Number(value || 0), 0);
});
const cleanupSubmitDisabled = computed(
  () =>
    cleanupSubmitting.value ||
    !canManageLogCleanup.value ||
    !cleanupForm.type ||
    !Number.isFinite(Number(cleanupForm.keep_days)) ||
    Number(cleanupForm.keep_days) < 1 ||
    cleanupForm.confirm_text.trim() !== "立即清理",
);

function isLogTab(value: LogsTab): value is LogTab {
  return LOG_TABS.includes(value as LogTab);
}

/** v4 路由没有 logTab meta，按路径末段判定通道（/admin/logs/system 等），缺省 system */
function resolveRouteTab(): LogsTab {
  const segment = route.path.replace(/\/+$/, "").split("/").pop() || "";
  const candidate = tabOptions.find((tab) => tab.value === segment);
  return candidate ? candidate.value : "system";
}

function buildLogParams(): Record<string, unknown> {
  if (!isLogTab(activeTab.value)) return {};
  const params: Record<string, unknown> = {};
  for (const item of currentFilters.value) {
    if (item.type === "date") continue;
    const value = filters[item.key];
    if (value !== "" && value !== null && value !== undefined) {
      (params as Record<string, unknown>)[item.key] = value.trim();
    }
  }
  if (dateRange.value?.[0]) params.start_date = dateRange.value[0];
  if (dateRange.value?.[1]) params.end_date = dateRange.value[1];
  return params;
}

/** 从路由 query 带筛选进来（如从订单页跳日志并预置关键词） */
function applyRouteQuery(): void {
  for (const item of currentFilters.value) {
    const queryValue = route.query[item.key];
    if (queryValue === undefined) continue;
    filters[item.key] = String(Array.isArray(queryValue) ? queryValue[0] : queryValue);
  }
  const startDate = route.query.start_date;
  const endDate = route.query.end_date;
  if (startDate && endDate) {
    dateRange.value = [String(startDate), String(endDate)];
  }
}

function fetchLogs(): void {
  void loadLogs();
}

let summarySeq = 0;

async function loadSummary(): Promise<void> {
  if (!isLogTab(activeTab.value) || !SUMMARY_CHANNELS.includes(activeTab.value)) {
    summary.value = {};
    return;
  }
  const seq = ++summarySeq;
  try {
    const result = await logApi.summary(activeTab.value, buildLogParams() as LogListParams);
    if (seq !== summarySeq) return;
    summary.value = result || {};
  } catch {
    if (seq === summarySeq) summary.value = {};
  }
}

function handleSearch(): void {
  if (!isLogTab(activeTab.value)) return;
  pagination.pageNum = 1;
  void loadLogs();
  void loadSummary();
}

function handleReset(): void {
  for (const key of Object.keys(filters)) filters[key] = "";
  dateRange.value = null;
  pagination.pageNum = 1;
  void loadLogs();
  void loadSummary();
}

function handleTabChange(name: string | number): void {
  const next = String(name) as LogsTab;
  if (!isLogsTab(next) || next === activeTab.value) return;

  activeTab.value = next;
  // 通道即路由：刷新/分享后仍停在同一通道
  void router.replace(`/admin/logs/${next}`);
  rows.value = [];
  summary.value = {};
  pagination.pageNum = 1;
  resetFiltersSilently();
  applyRouteQuery();
  refreshCurrentTab();
}

function isLogsTab(value: string): value is LogsTab {
  return tabOptions.some((tab) => tab.value === value);
}

function resetFiltersSilently(): void {
  for (const key of Object.keys(filters)) filters[key] = "";
  dateRange.value = null;
}

function refreshCurrentTab(): void {
  if (isLogTab(activeTab.value)) {
    void loadLogs();
    void loadSummary();
    return;
  }
  if (activeTab.value === "schedules") {
    void loadScheduleOverview();
    return;
  }
  void loadCleanupOverview();
}

async function loadScheduleOverview(): Promise<void> {
  if (!canViewSchedules.value) return;
  scheduleLoading.value = true;
  try {
    scheduleOverview.value = { ...(await logApi.schedules.overview()) };
  } catch {
    scheduleOverview.value = { tasks: [], recent_logs: [] };
  } finally {
    scheduleLoading.value = false;
  }
}

async function triggerTask(row: Row): Promise<void> {
  if (!canTriggerSchedules.value) {
    ElMessage.warning("当前账号缺少 schedule.trigger 权限");
    return;
  }

  const task = String(row.key || "");
  if (!task) return;
  triggeringKey.value = task;
  try {
    const response = await logApi.schedules.trigger({ task });
    const modeText =
      {
        sync: "同步执行",
        after_response: "后台立即执行",
        queue: "已进入队列",
      }[String(response.execution_mode || "").toLowerCase()] || "已提交执行";
    ElMessage.success(`${fieldValue(row.title || row.key)}${modeText}`);
    ElMessage.info("自动化任务通常需要 1 分钟左右执行完成，请稍候查看状态。");
    await loadScheduleOverview();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    triggeringKey.value = "";
  }
}

async function loadCleanupOverview(): Promise<void> {
  cleanupLoading.value = true;
  try {
    cleanupOverview.value = (await logApi.cleanupOverview()) || {};
    if (!cleanupForm.type) cleanupForm.type = String(cleanupTypes.value[0]?.value || "sms");
  } catch {
    cleanupOverview.value = { database: {}, file: {}, supported_cleanup_types: [] };
  } finally {
    cleanupLoading.value = false;
  }
}

async function handleCleanup(): Promise<void> {
  if (!canManageLogCleanup.value) {
    ElMessage.warning("当前账号缺少 log.manage 权限");
    return;
  }
  if (!cleanupForm.type) {
    ElMessage.warning("请选择清理类型");
    return;
  }
  if (!Number.isFinite(Number(cleanupForm.keep_days)) || Number(cleanupForm.keep_days) < 1) {
    ElMessage.warning("保留天数必须大于 0");
    return;
  }
  if (cleanupForm.confirm_text.trim() !== "立即清理") {
    ElMessage.warning("确认文本必须为 立即清理");
    return;
  }

  cleanupSubmitting.value = true;
  try {
    lastCleanupResult.value = await logApi.cleanup({
      type: cleanupForm.type,
      keep_days: Number(cleanupForm.keep_days),
      confirm_text: cleanupForm.confirm_text.trim(),
    });
    cleanupForm.confirm_text = "";
    await loadCleanupOverview();
    ElMessage.success("日志清理完成");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    cleanupSubmitting.value = false;
  }
}

function openDetail(row: Row): void {
  currentLog.value = isUpstreamChannel.value && Array.isArray(row.logs) ? groupLogs(row)[0] : row;
  detailVisible.value = true;
}

function closeDetailDrawer(): void {
  detailVisible.value = false;
  currentLog.value = null;
}

function groupLogs(row: Row): Row[] {
  return Array.isArray(row.logs) ? (row.logs as Row[]) : [row];
}

function timeOf(row: Row): unknown {
  return row.occurred_at || row.time || row.created_at || row.sent_at;
}

function primaryTitle(row: Row): string {
  if (activeTab.value === "system") return fieldValue(row.actor_name || "系统");
  if (activeTab.value === "admin-logins") return fieldValue(row.admin_username);
  if (activeTab.value === "api") return fieldValue(row.actor_name || userTypeLabel(row.user_type));
  if (activeTab.value === "sms") return fieldValue(row.phone);
  if (activeTab.value === "email") return fieldValue(row.to_email);
  if (activeTab.value === "tasks") return fieldValue(row.task_title || row.task_key);
  if (activeTab.value === "upstream") return `工单 #${fieldValue(row.ticket_id)}`;
  return fieldValue(row.id);
}

function primarySubText(row: Row): string {
  if (activeTab.value === "system")
    return fieldValue(row.actor_type === "system" ? "系统操作" : `ID: ${row.actor_id || "-"}`);
  if (activeTab.value === "admin-logins") return fieldValue(row.admin_nickname || row.actor_name || "未设置昵称");
  if (activeTab.value === "api") return userTypeLabel(row.user_type);
  if (activeTab.value === "sms" || activeTab.value === "email")
    return `发送时间：${formatDateTime(row.sent_at)}`;
  if (activeTab.value === "tasks") return fieldValue(row.task_key);
  if (activeTab.value === "upstream")
    return `${fieldValue(row.operation)} · ${fieldValue(row.event)}`;
  return "";
}

function messageText(row: Row): string {
  if (activeTab.value === "email") return contentPreview(row.content);
  if (activeTab.value === "system") return fieldValue(row.description);
  return fieldValue(row.message || row.content || row.reason_code);
}

function subjectText(row: Row): string {
  const type = fieldValue(row.subject_type);
  const id = fieldValue(row.subject_id);
  if (type === "-" && id === "-") return "-";
  if (id === "-") return type;
  if (type === "-") return id;
  return `${type} #${id}`;
}

function messageTag(row: Row): string {
  const match = messageText(row).match(/^\[([^\]]+)\]/);
  return match ? match[1] : "";
}

function messageBody(row: Row): string {
  return messageText(row).replace(/^\[[^\]]+\]\s*/, "");
}

type MessageSegment = { type: "text"; text: string } | { type: "id"; label: string; id: string };

const ID_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "Invoice ID", regex: /Invoice\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Order ID", regex: /Order\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Host ID", regex: /Host\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "User ID", regex: /User\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Service ID", regex: /Service\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Ticket ID", regex: /Ticket\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Payment ID", regex: /Payment\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Product ID", regex: /Product\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Supplier ID", regex: /Supplier\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Admin ID", regex: /Admin\s*ID\s*[:：]\s*(\d+)/gi },
  { label: "Transaction ID", regex: /Transaction\s*ID\s*[:：]\s*(\d+)/gi },
];

/** 把「Order ID: 123」切成可点击片段，点击复制并按类型跳转 */
function parseMessageSegments(row: Row): MessageSegment[] {
  const text = messageBody(row);
  if (!text) return [{ type: "text", text: "-" }];

  const matches: Array<{ index: number; end: number; label: string; id: string }> = [];
  for (const pattern of ID_PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match = pattern.regex.exec(text);
    while (match !== null) {
      matches.push({
        index: match.index,
        end: match.index + match[0].length,
        label: pattern.label,
        id: match[1],
      });
      match = pattern.regex.exec(text);
    }
  }

  if (matches.length === 0) return [{ type: "text", text }];
  matches.sort((a, b) => a.index - b.index);

  const segments: MessageSegment[] = [];
  let cursor = 0;
  for (const item of matches) {
    if (item.index > cursor) segments.push({ type: "text", text: text.slice(cursor, item.index) });
    segments.push({ type: "id", label: item.label, id: item.id });
    cursor = item.end;
  }
  if (cursor < text.length) segments.push({ type: "text", text: text.slice(cursor) });
  return segments;
}

function copyId(label: string, id: string): void {
  const value = `${label}:${id}`;
  navigator.clipboard.writeText(value).then(
    () => ElMessage.success(`已复制 ${value}`),
    () => ElMessage.warning("复制失败，请手动选择"),
  );
  const routePath = routeForIdSegment(label, id);
  if (routePath) void router.push(routePath);
}

function idSegmentTitle(seg: Extract<MessageSegment, { type: "id" }>): string {
  const value = `${seg.label}:${seg.id}`;
  return routeForIdSegment(seg.label, seg.id) ? `点击复制并跳转 ${value}` : `点击复制 ${value}`;
}

function routeForIdSegment(label: string, id: string): string {
  const cleanId = String(id || "").trim();
  if (!cleanId) return "";
  const routes: Record<string, string> = {
    "Order ID": `/admin/finance/orders/${cleanId}`,
    "User ID": `/admin/users/list/${cleanId}`,
    "Ticket ID": `/admin/tickets/conversations/${cleanId}`,
    "Host ID": `/admin/services/list?id=${encodeURIComponent(cleanId)}`,
    "Service ID": `/admin/services/list?id=${encodeURIComponent(cleanId)}`,
    "Product ID": `/admin/products/list?product_id=${encodeURIComponent(cleanId)}`,
  };
  return routes[label] || "";
}

function goTicket(ticketId: unknown): void {
  if (!isEntityId(ticketId)) return;
  void router.push(`/admin/tickets/conversations/${String(ticketId)}`);
}

function isEntityId(value: unknown): boolean {
  return value !== null && value !== undefined && value !== "" && String(value) !== "0";
}

function statusLabel(status: unknown): string {
  if (activeTab.value === "admin-logins") return sourceLabel(status);
  const statusKey = String(status || "").toLowerCase();
  if (activeTab.value === "tasks") {
    return String(
      { success: "成功", failed: "失败", skipped: "跳过" }[statusKey] || fieldValue(status),
    );
  }
  if (activeTab.value === "upstream") {
    return String(
      {
        pending: "等待发送",
        sending: "发送中",
        delivered: "已转发",
        failed: "转发失败",
        skipped: "未转发",
      }[statusKey] || fieldValue(status),
    );
  }
  return String(
    { success: "发送成功", failed: "发送失败", pending: "待发送" }[statusKey] || fieldValue(status),
  );
}

function statusValue(row: Row): unknown {
  return activeTab.value === "admin-logins" ? row.source : row.status;
}

function statusTheme(status: unknown): TagType {
  if (activeTab.value === "admin-logins") return String(status) === "operation_log" ? "success" : "warning";
  const themes: Record<string, TagType> = {
    success: "success",
    failed: "danger",
    pending: "warning",
    skipped: "warning",
    delivered: "success",
    sending: "warning",
  };
  return themes[String(status || "").toLowerCase()] || "info";
}

function levelTheme(level: unknown): TagType {
  const themes: Record<string, TagType> = {
    DEBUG: "info",
    INFO: "success",
    NOTICE: "primary",
    WARNING: "warning",
    ERROR: "danger",
    CRITICAL: "danger",
    ALERT: "danger",
    EMERGENCY: "danger",
    SUCCESS: "success",
  };
  return themes[String(level || "").toUpperCase()] || "info";
}

function httpStatusTheme(status: unknown): TagType {
  const code = Number(status || 0);
  if (code >= 500) return "danger";
  if (code >= 400) return "warning";
  if (code >= 200) return "success";
  return "info";
}

function userTypeLabel(value: unknown): string {
  return (
    { admin: "管理员", client: "客户", guest: "访客" }[String(value || "").toLowerCase()] || "系统"
  );
}

function sourceLabel(value: unknown): string {
  return (
    { operation_log: "操作日志", admin_snapshot: "账号快照" }[String(value || "").toLowerCase()] ||
    "未知来源"
  );
}

function gatewayResultStatusLabel(value: unknown): string {
  return (
    { success: "成功", failed: "失败", pending: "处理中" }[String(value || "").toLowerCase()] ||
    fieldValue(value) ||
    "未知"
  );
}

function gatewayResultStatusTheme(value: unknown): TagType {
  const themes: Record<string, TagType> = { success: "success", failed: "danger", pending: "warning" };
  return themes[String(value || "").toLowerCase()] || "info";
}

function gatewayLabel(value: unknown): string {
  const key = String(value || "").toLowerCase();
  return gatewayOptions.find((item) => item.value === key)?.label || fieldValue(value);
}

function formatScheduleCycle(row: Row): string {
  const expression = String(row.expression || "").trim();
  if (!expression) return "--";
  if (expression === "* * * * *") return "每 1 分钟";
  if (expression === "0 * * * *") return "每 1 小时";
  const everyMinutesMatch = expression.match(/^\*\/(\d+) \* \* \* \*$/);
  if (everyMinutesMatch) return `每 ${everyMinutesMatch[1]} 分钟`;
  const fixedMinuteHourlyMatch = expression.match(/^(\d{1,2}) \* \* \* \*$/);
  if (fixedMinuteHourlyMatch) return `每小时第 ${fixedMinuteHourlyMatch[1]} 分钟`;
  const dailyMatch = expression.match(/^(\d{1,2}) (\d{1,2}) \* \* \*$/);
  if (dailyMatch) {
    return `每天 ${String(dailyMatch[2]).padStart(2, "0")}:${String(dailyMatch[1]).padStart(2, "0")}`;
  }
  return "自定义周期";
}

function isQueueEnvKey(key: string): boolean {
  return key === "pending_jobs" || key === "failed_jobs";
}

function openQueueDrawer(target: "pending" | "failed"): void {
  queueDrawerQueue.value = target;
  queueDrawerVisible.value = true;
}

function openQueueDrawerFromEnv(key: string): void {
  if (!canManageQueueJobs.value || !isQueueEnvKey(key)) return;
  openQueueDrawer(key === "pending_jobs" ? "pending" : "failed");
}

function scheduleTaskSourceType(row: Row): "system" | "third_party" {
  return String(row.source_type || "").trim() === "third_party" ? "third_party" : "system";
}

function scheduleTaskSourceTheme(row: Row): TagType {
  return scheduleTaskSourceType(row) === "third_party" ? "warning" : "primary";
}

function asArray(value: unknown): Row[] {
  return Array.isArray(value) ? (value as Row[]) : [];
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function numberText(value: unknown): string {
  return Number(value || 0).toLocaleString("zh-CN");
}

function formatJson(value: unknown, fallback = "-"): string {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return fallback;
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return fallback;
  }
}

function contentPreview(value: unknown): string {
  const text = String(value ?? "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "-";
  return text.length > 96 ? `${text.slice(0, 96)}...` : text;
}

function formatBytes(value: unknown): string {
  const size = Number(value || 0);
  if (!Number.isFinite(size) || size <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let current = size;
  let unitIndex = 0;
  while (current >= 1024 && unitIndex < units.length - 1) {
    current /= 1024;
    unitIndex += 1;
  }
  return `${current.toFixed(current >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

watch(
  () => route.path,
  () => {
    const next = resolveRouteTab();
    if (next === activeTab.value) return;
    activeTab.value = next;
    resetFiltersSilently();
    applyRouteQuery();
    summary.value = {};
    pagination.pageNum = 1;
    refreshCurrentTab();
  },
);

onMounted(() => {
  applyRouteQuery();
  refreshCurrentTab();
});
</script>

<style lang="scss" scoped>
.page-container .logs-card :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding: 12px 20px 16px;
  overflow: hidden;
}

// 表格区吃满剩余高度，否则 el-table 的 height="100%" 拿不到确定高度
.logs-card :deep(.page-table-wrapper) {
  flex: 1 1 auto;
  min-height: 0;
}

.logs-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}

.logs-tabs :deep(.el-tabs__nav-wrap::after) {
  height: 1px;
}

.logs-filter {
  padding-bottom: 12px;
  margin-bottom: 0;
}

// 筛选条内搜索/重置固定在最右，条件多时自动换行
.logs-filter :deep(.filter-actions) {
  flex-shrink: 0;
  margin-right: 0;
  margin-left: auto;
}

.logs-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.summary-row {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px;
}

.summary-card {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 32px;
  padding: 4px 12px;
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 6px;
}

.summary-card__label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.summary-card__value {
  font-size: 16px;
  line-height: 1.25;
  color: var(--el-text-color-primary);
}

.log-time {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.request-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.request-cell__head {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    color: var(--el-text-color-primary);
    white-space: nowrap;
  }
}

.request-cell span {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.line-clamp {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  line-height: 1.6;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
}

.log-message {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.log-message__tag {
  flex-shrink: 0;
  margin-top: 2px;
  font-weight: 600;
}

.log-message__body {
  flex: 1;
  min-width: 0;
  white-space: pre-wrap;
}

.log-message__id-tag {
  font-family: Consolas, "Courier New", monospace;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s;

  &:hover {
    opacity: 0.75;
  }
}

.danger-text {
  display: block;
  line-height: 1.5;
  color: var(--el-color-danger);
  overflow-wrap: anywhere;
}

.upstream-log-group {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  padding: 4px 12px;
  overflow: hidden;
}

.upstream-log-group__title {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.upstream-log-group__item {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 12px;
  min-width: 0;
  max-width: 100%;
  padding: 10px 12px;
  overflow: hidden;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-left: 3px solid var(--el-color-primary-light-5);
  border-radius: 6px;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;

  &:hover {
    background: var(--el-color-primary-light-9);
    border-left-color: var(--el-color-primary);
  }
}

.upstream-log-group__meta {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  gap: 8px;
  align-items: center;
  min-width: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  time {
    flex-basis: 100%;
    color: var(--el-text-color-placeholder);
    overflow-wrap: anywhere;
  }
}

.upstream-log-group__message {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}

.logs-scroll {
  flex: 1 1 auto;
  min-height: 0;
  padding-right: 4px;
  overflow-y: auto;
}

.section-title h2 {
  margin: 4px 0 6px;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--el-text-color-primary);
}

.section-title p {
  margin: 0;
  line-height: 1.7;
  color: var(--el-text-color-secondary);
}

.schedule-env-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.schedule-env-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 12px 14px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.schedule-env-item__head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  strong {
    font-size: 16px;
    color: var(--el-text-color-primary);
  }
}

.schedule-env-item__detail {
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
  overflow-wrap: anywhere;
}

.schedule-env-item--warning {
  background: var(--el-color-warning-light-9);
  border-color: var(--el-color-warning-light-5);
}

.schedule-env-item--danger {
  background: var(--el-color-danger-light-9);
  border-color: var(--el-color-danger-light-5);
}

// 待执行/失败任务计数同时是队列弹窗入口，可点时给出可点击的观感
.schedule-env-item--clickable {
  cursor: pointer;
  transition:
    box-shadow 0.15s ease,
    transform 0.15s ease;

  &:hover {
    box-shadow: var(--el-box-shadow-light);
    transform: translateY(-1px);
  }
}

.schedule-execution-tip {
  margin-bottom: 12px;
}

.schedule-task-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.schedule-task-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.schedule-task-stat {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 32px;
  padding: 4px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-secondary);
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 6px;

  strong {
    font-size: 16px;
    line-height: 1.25;
    color: var(--el-text-color-primary);
  }
}

.schedule-task-stat--third-party {
  background: var(--el-color-warning-light-9);
  border-color: var(--el-color-warning-light-5);
}

.schedule-task-groups {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.schedule-task-group {
  min-width: 0;
}

.schedule-task-group + .schedule-task-group {
  padding-top: 18px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.schedule-task-group__head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;

  h3 {
    margin: 0 0 4px;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 0;
    font-size: 12px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
  }
}

.schedule-task-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.schedule-task-cell__name {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;

  strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.cleanup-alert {
  margin-top: 8px;
}

.cleanup-section {
  margin-top: 22px;
}

.cleanup-card-grid,
.file-meta-grid {
  display: grid;
  gap: 12px;
  margin-top: 12px;
}

.cleanup-card-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.file-meta-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.cleanup-card-grid article,
.file-meta-grid article {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 12px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.cleanup-card-grid span,
.file-meta-grid span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.cleanup-card-grid strong,
.file-meta-grid strong {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 16px;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.cleanup-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
  gap: 12px;
  align-items: end;
  margin-top: 12px;
}

.cleanup-form :deep(.el-form-item) {
  margin-bottom: 0;
}

.cleanup-actions {
  display: flex;
  gap: 8px;
  padding-bottom: 2px;
}

.json-block {
  max-height: 420px;
  padding: 14px;
  margin: 12px 0 0;
  overflow: auto;
  font-family: Consolas, "Courier New", monospace;
  font-size: 12px;
  line-height: 1.7;
  color: #f8fafc;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  background: #101828;
  border-radius: 8px;
}

@media (width <= 1024px) {
  .cleanup-card-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cleanup-form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 768px) {
  .cleanup-card-grid,
  .file-meta-grid,
  .cleanup-form,
  .schedule-env-grid {
    grid-template-columns: 1fr;
  }

  .schedule-task-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .cleanup-actions {
    flex-direction: column;
  }
}
</style>
