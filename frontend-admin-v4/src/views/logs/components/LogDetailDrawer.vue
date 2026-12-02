<template>
  <el-dialog
    :model-value="visible"
    :title="headerTitle"
    width="min(720px, 96vw)"
    top="6vh"
    destroy-on-close
    append-to-body
    class="log-detail-dialog"
    @close="emit('close')"
  >
    <div v-loading="detailLoading" class="log-detail">
      <div class="detail-grid">
        <article v-for="item in detailFields" :key="item.label" class="detail-grid__item">
          <span class="detail-grid__label">{{ item.label }}</span>
          <div class="detail-grid__value">
            <strong>{{ item.value }}</strong>
            <el-button
              v-if="item.value && item.value !== '-'"
              link
              type="primary"
              :icon="CopyDocument"
              class="detail-grid__copy"
              title="复制该字段"
              @click="copyText(item.label, item.value)"
            />
          </div>
        </article>
      </div>

      <div v-for="item in detailBlocks" :key="item.label" class="detail-block">
        <div class="detail-block__head">
          <h3>{{ item.label }}</h3>
          <el-button
            v-if="item.value && item.value !== '-'"
            link
            type="primary"
            :icon="CopyDocument"
            @click="copyText(item.label, item.value)"
          >
            复制
          </el-button>
        </div>
        <iframe
          v-if="item.html"
          class="mail-preview-frame"
          :srcdoc="item.value"
          sandbox="allow-same-origin"
          title="邮件正文预览"
        />
        <pre v-else class="json-block">{{ item.value }}</pre>
      </div>
    </div>

    <template #footer>
      <el-button @click="emit('close')">
        <el-icon><ArrowLeft /></el-icon>
        返回
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ArrowLeft, CopyDocument } from "@element-plus/icons-vue";
import { logApi } from "@/api/logs";
import { useDetail } from "@/composables/useDetail";
import { fieldValue, formatDateTime } from "@/utils/format";

type RecordRow = Record<string, unknown>;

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

const props = defineProps<{
  visible: boolean;
  currentLog: RecordRow | null;
  activeTab: LogsTab;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const detail = useDetail((id) => logApi.detail(props.activeTab as LogTab, id));

const detailLoading = detail.loading;

// 列表行只有摘录字段，打开弹窗后按 id 拉完整详情再覆盖；旧的详情数据先清掉，避免闪上一个工单的字段
watch(
  () => props.visible,
  (visible) => {
    if (!visible) return;
    detail.data.value = {};
    const id = props.currentLog?.id;
    if (id !== undefined && id !== null && id !== "") void detail.load(id as string | number);
  },
);

const row = computed<RecordRow>(() => ({ ...(props.currentLog || {}), ...detail.data.value }));

const headerTitle = computed(() => {
  const current = row.value;
  const detailText = "详情";
  if (props.activeTab === "admin-logins") return `管理员登录 · ${fieldValue(current.admin_username) || detailText}`;
  if (props.activeTab === "api") return `API 日志 · ${fieldValue(current.request_id) || detailText}`;
  if (props.activeTab === "sms") return `短信日志 · ${fieldValue(current.phone) || detailText}`;
  if (props.activeTab === "email") return `邮件日志 · ${fieldValue(current.to_email) || detailText}`;
  if (props.activeTab === "tasks") return `自动任务日志 · ${fieldValue(current.task_key) || detailText}`;
  if (props.activeTab === "gateway") {
    return `网关日志 · ${fieldValue(current.gateway)} ${fieldValue(current.action)}`;
  }
  if (props.activeTab === "system") return `系统日志 · ${fieldValue(current.actor_name) || detailText}`;
  if (props.activeTab === "runtime") return `运行日志 · ${fieldValue(current.id) || detailText}`;
  if (props.activeTab === "upstream") return `工单推送日志 · 工单 ${fieldValue(current.ticket_id) || detailText}`;
  if (props.activeTab === "upstream-uploads") return `上传日志 · ${fieldValue(current.id) || detailText}`;
  return `系统日志 · ${fieldValue(current.id) || detailText}`;
});

const detailFields = computed<Array<{ label: string; value: string }>>(() => {
  const current = row.value;
  if (props.activeTab === "api") {
    return [
      { label: "请求方法", value: fieldValue(current.method) },
      { label: "状态码", value: fieldValue(current.status) },
      { label: "请求路径", value: fieldValue(current.path) },
      { label: "模块", value: fieldValue(current.module) },
      { label: "请求号", value: fieldValue(current.request_id) },
      { label: "记录时间", value: formatDate(current.created_at) },
      { label: "调用端", value: userTypeLabel(current.user_type) },
      { label: "IP 地址", value: fieldValue(current.ip_address) },
    ];
  }
  if (props.activeTab === "admin-logins") {
    return [
      { label: "登录账号", value: fieldValue(current.admin_username) },
      { label: "昵称", value: fieldValue(current.admin_nickname || current.actor_name) },
      { label: "角色", value: fieldValue(current.role_name) },
      { label: "登录时间", value: formatDate(current.created_at) },
      { label: "IP 地址", value: fieldValue(current.ip_address) },
      { label: "数据来源", value: sourceLabel(current.source) },
    ];
  }
  if (props.activeTab === "sms") {
    return [
      { label: "手机号", value: fieldValue(current.phone) },
      { label: "发送状态", value: statusLabel(current.status) },
      { label: "模板编号", value: fieldValue(current.template_code) },
      { label: "供应商", value: fieldValue(current.provider) },
      { label: "插件 ID", value: fieldValue(current.plugin_id) },
      { label: "驱动 key", value: fieldValue(current.driver_key) },
      { label: "Trace ID", value: fieldValue(current.trace_id) },
      { label: "请求号", value: fieldValue(current.request_id) },
      { label: "发送时间", value: formatDate(current.sent_at) },
      { label: "创建时间", value: formatDate(current.created_at) },
      { label: "错误信息", value: fieldValue(current.error_msg) },
    ];
  }
  if (props.activeTab === "email") {
    return [
      { label: "收件邮箱", value: fieldValue(current.to_email) },
      { label: "发送状态", value: statusLabel(current.status) },
      { label: "主题", value: fieldValue(current.subject) },
      { label: "模板编号", value: fieldValue(current.template_code) },
      { label: "插件 ID", value: fieldValue(current.plugin_id) },
      { label: "驱动 key", value: fieldValue(current.driver_key) },
      { label: "Trace ID", value: fieldValue(current.trace_id) },
      { label: "发送时间", value: formatDate(current.sent_at) },
      { label: "创建时间", value: formatDate(current.created_at) },
      { label: "错误信息", value: fieldValue(current.error_msg) },
    ];
  }
  if (props.activeTab === "tasks") {
    return [
      { label: "任务名称", value: fieldValue(current.task_title || current.task_key) },
      { label: "任务键", value: fieldValue(current.task_key) },
      { label: "状态", value: taskStatusLabel(current.status) },
      { label: "日志级别", value: fieldValue(current.level) },
      { label: "开始时间", value: formatDate(current.started_at || current.time) },
      { label: "结束时间", value: formatDate(current.finished_at) },
      { label: "耗时(ms)", value: fieldValue(current.duration_ms) },
      { label: "数据来源", value: taskSourceLabel(current.source) },
    ];
  }
  if (props.activeTab === "gateway") {
    return [
      { label: "网关", value: gatewayLabel(current.gateway) },
      { label: "动作", value: fieldValue(current.action) },
      { label: "结果状态", value: fieldValue(current.result_status) },
      { label: "插件 ID", value: fieldValue(current.plugin_id) },
      { label: "业务 key", value: fieldValue(current.gateway_key) },
      { label: "Trace ID", value: fieldValue(current.trace_id) },
      { label: "商户单号", value: fieldValue(current.out_trade_no) },
      { label: "交易号", value: fieldValue(current.trade_no) },
      { label: "账单 ID", value: fieldValue(current.invoice_id) },
      { label: "记录时间", value: formatDate(current.created_at) },
    ];
  }
  if (props.activeTab === "upstream") {
    return [
      { label: "工单 ID", value: fieldValue(current.ticket_id) },
      { label: "回复 ID", value: fieldValue(current.ticket_reply_id) },
      { label: "方向", value: fieldValue(current.direction) },
      { label: "动作", value: fieldValue(current.operation) },
      { label: "事件", value: fieldValue(current.event) },
      { label: "状态", value: statusLabel(current.status) },
      { label: "原因码", value: fieldValue(current.reason_code) },
      { label: "供应商", value: fieldValue(current.supplier_name || current.provider_key) },
      { label: "供应商 ID", value: fieldValue(current.supplier_id) },
      { label: "尝试次数", value: fieldValue(current.attempt) },
      { label: "HTTP 状态", value: fieldValue(current.http_status) },
      { label: "耗时(ms)", value: fieldValue(current.duration_ms) },
      { label: "发生时间", value: formatDate(current.occurred_at || current.created_at) },
    ];
  }
  if (props.activeTab === "system") {
    return [
      { label: "操作人", value: fieldValue(current.actor_name) },
      { label: "操作人类型", value: fieldValue(current.actor_type) },
      { label: "模块", value: fieldValue(current.module) },
      { label: "动作", value: fieldValue(current.action) },
      { label: "关联类型", value: fieldValue(current.subject_type) },
      { label: "关联 ID", value: fieldValue(current.subject_id) },
      { label: "记录时间", value: formatDate(current.created_at) },
      { label: "IP 地址", value: fieldValue(current.ip_address) },
      { label: "数据来源", value: activitySourceLabel(current.source) },
    ];
  }
  return [
    { label: "日志级别", value: fieldValue(current.level) },
    { label: "插件 ID", value: fieldValue(current.plugin_id) },
    { label: "插件 key", value: fieldValue(current.plugin_key) },
    { label: "Trace ID", value: fieldValue(current.trace_id) },
    { label: "记录时间", value: formatDate(current.time) },
  ];
});

const detailBlocks = computed<Array<{ label: string; value: string; html?: boolean }>>(() => {
  const current = row.value;
  if (props.activeTab === "api") {
    return [
      { label: "请求参数", value: formatJson(current.params) },
      { label: "完整上下文", value: formatJson(current.detail) },
      { label: "User-Agent", value: formatJson(current.user_agent) },
    ];
  }
  if (props.activeTab === "admin-logins") {
    return [{ label: "上下文详情", value: formatJson(current.detail) }];
  }
  if (props.activeTab === "sms") {
    return [
      { label: "模板参数", value: formatJson(current.params, "暂无模板参数") },
      { label: "短信内容", value: fieldValue(current.content) },
    ];
  }
  if (props.activeTab === "email") {
    return [
      { label: "邮件正文预览", value: buildContentPreviewDoc(current.content), html: true },
      { label: "HTML 源码", value: fieldValue(current.content) },
    ];
  }
  if (props.activeTab === "gateway") {
    return [
      { label: "请求数据", value: formatJson(current.request_data) },
      { label: "响应数据", value: formatJson(current.response_data) },
      { label: "错误信息", value: fieldValue(current.error_msg) },
    ];
  }
  if (props.activeTab === "upstream") {
    return [
      { label: "结果说明", value: fieldValue(current.message) },
      { label: "原因码", value: fieldValue(current.reason_code) },
    ];
  }
  if (props.activeTab === "tasks") {
    return [
      { label: "摘要 JSON", value: formatJson(current.summary) },
      { label: "错误信息", value: fieldValue(current.error_msg) },
      { label: "原始日志", value: fieldValue(current.raw || current.message) },
    ];
  }
  if (props.activeTab === "system") {
    return [
      { label: "描述", value: fieldValue(current.description) },
      { label: "上下文", value: formatJson(current.context) },
    ];
  }
  return [
    { label: "格式化内容", value: fieldValue(current.message) },
    { label: "请求上下文", value: formatJson(current.request_meta) },
    { label: "响应上下文", value: formatJson(current.response_meta) },
    { label: "原始日志", value: fieldValue(current.raw) },
  ];
});

function copyText(label: string, value: string): void {
  navigator.clipboard.writeText(value).then(
    () => ElMessage.success(`已复制${label}`),
    () => ElMessage.warning("复制失败，请手动选择"),
  );
}

function formatDate(value: unknown): string {
  return formatDateTime(value);
}

function statusLabel(status: unknown): string {
  if (props.activeTab === "admin-logins") return sourceLabel(status);
  if (props.activeTab === "tasks") return taskStatusLabel(status);
  const statusKey = String(status || "").toLowerCase();
  if (props.activeTab === "upstream") {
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

function taskStatusLabel(status: unknown): string {
  return (
    { success: "成功", failed: "失败", skipped: "跳过" }[String(status || "").toLowerCase()] ||
    fieldValue(status)
  );
}

function taskSourceLabel(value: unknown): string {
  return (
    {
      schedule_run_logs: "调度执行日志",
      activity_logs: "活动日志",
      laravel_log: "运行日志",
    }[String(value || "").toLowerCase()] || fieldValue(value)
  );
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

function activitySourceLabel(value: unknown): string {
  return (
    {
      activity_log: "活动日志",
      activity_logs: "活动日志",
      operation_log: "操作日志",
      operation_logs: "操作日志",
    }[String(value || "").toLowerCase()] || fieldValue(value)
  );
}

function gatewayLabel(value: unknown): string {
  return (
    {
      alipay: "支付宝",
      wechat: "微信支付",
      stripe: "Stripe",
      alipay_f2f: "支付宝当面付（历史）",
    }[String(value || "").toLowerCase()] || fieldValue(value)
  );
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

/** 邮件正文可能是完整文档、HTML 片段或纯文本，统一包成带 CSP 的预览文档 */
function buildContentPreviewDoc(value: unknown): string {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    return `<!doctype html><html lang="zh-CN"><body style="margin:0;padding:24px;color:#86909c;">暂无正文内容</body></html>`;
  }
  if (/<!doctype\s+html|<html\b|<body\b/i.test(normalized)) return sanitizeHtmlDoc(normalized);
  if (/<[a-z][a-z0-9]*(?:\s|>)/i.test(normalized)) {
    const sanitized = sanitizeHtml(normalized);
    return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;"><style>body{margin:0;padding:24px;background:#f5f7fa;font-family:Arial,sans-serif;color:#1f2329}.mail-preview{max-width:680px;margin:0 auto;padding:24px;border:1px solid #dce7ff;border-radius:12px;background:#fff}</style></head><body><div class="mail-preview">${sanitized}</div></body></html>`;
  }
  return `<!doctype html><html lang="zh-CN"><body style="margin:0;padding:24px;font-family:Arial,sans-serif;background:#f8fafc;color:#1f2329;"><pre style="margin:0;white-space:pre-wrap;line-height:1.75;">${escapeHtml(normalized)}</pre></body></html>`;
}

/** 消毒 HTML 片段：移除 script/iframe/object/embed 标签、事件处理器、javascript: 协议 */
function sanitizeHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*>/gi, "")
    .replace(/\bon\w+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/\bon\w+\s*=\s*[^\s>]+/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/<link\b[^>]*>/gi, "");
}

/** 消毒完整 HTML 文档：注入 CSP 头部 */
function sanitizeHtmlDoc(doc: string): string {
  const csp =
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:;">';
  if (/<head\b/i.test(doc)) {
    return doc.replace(/<head\b[^>]*>/i, `$&${csp}`);
  }
  if (/<html\b/i.test(doc)) {
    return doc.replace(/<html\b[^>]*>/i, `$&<head>${csp}</head>`);
  }
  return `<!doctype html><html lang="zh-CN"><head>${csp}</head><body>${doc}</body></html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
</script>

<style lang="scss" scoped>
.log-detail {
  max-height: min(70vh, 680px);
  padding-right: 4px;
  overflow-y: auto;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.detail-grid__item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 12px;
  background: var(--el-fill-color-light);
  border-radius: 8px;
}

.detail-grid__label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.detail-grid__value {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;

  strong {
    font-weight: 500;
    color: var(--el-text-color-primary);
    overflow-wrap: anywhere;
  }
}

.detail-grid__copy {
  flex-shrink: 0;
  padding: 0;
}

.detail-block {
  margin-top: 18px;
}

.detail-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;

  h3 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
}

.json-block {
  max-height: 420px;
  padding: 14px;
  margin: 0;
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

.mail-preview-frame {
  width: 100%;
  min-height: 420px;
  background: var(--el-bg-color-page);
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
}

@media (width <= 768px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
