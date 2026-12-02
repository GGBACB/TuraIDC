<template>
  <div class="page-container template-detail">
    <div class="page-toolbar">
      <div class="template-head">
        <el-button link type="primary" :icon="ArrowLeft" @click="goBack">返回列表</el-button>
        <div v-if="template" class="page-head-inline">
          <span class="page-header__title">{{ template.name }}</span>
          <span class="page-head-inline__meta">
            {{ channel === "sms" ? "短信模板" : "邮件模板" }}
          </span>
          <span class="page-head-inline__meta">{{ template.code }}</span>
          <span class="page-head-inline__meta">{{ enabled ? "启用" : "停用" }}</span>
        </div>
      </div>
      <div class="page-toolbar__right">
        <el-button :disabled="!template" @click="openTestSend">测试发送</el-button>
        <el-button :disabled="!template" @click="resetTemplate">恢复默认</el-button>
        <el-button
          type="primary"
          :loading="saving"
          :disabled="!template || !canManage"
          @click="saveTemplate"
        >
          保存模板
        </el-button>
      </div>
    </div>

    <template v-if="template">
      <el-card class="variables-card" shadow="never">
        <div class="variables-card__head">
          <span class="variables-card__title">可用变量</span>
          <span class="variables-card__hint">{{ VARIABLE_SYNTAX_HINT }}</span>
        </div>
        <div class="variables-card__tags">
          <el-tag
            v-for="name in template.variables"
            :key="name"
            size="small"
            type="info"
            effect="light"
          >
            {{ name }}
          </el-tag>
          <span v-if="!template.variables.length" class="cell-sub">该模板不需要变量</span>
        </div>
        <div v-if="template.variables.length" class="variables-card__samples">
          <div v-for="name in template.variables" :key="`${name}-sample`" class="sample-item">
            <span class="sample-item__key">{{ name }}</span>
            <span class="sample-item__value">{{ previewValue(name) }}</span>
          </div>
        </div>
      </el-card>

      <el-card v-loading="loading" class="editor-card" shadow="never">
        <div class="editor-form">
          <div class="editor-field editor-field--switch">
            <span class="editor-field__label">发送状态</span>
            <el-switch v-model="enabled" active-text="启用" inactive-text="停用" inline-prompt />
          </div>

          <div v-if="channel === 'email'" class="editor-field">
            <span class="editor-field__label">邮件主题</span>
            <el-input
              v-model="subject"
              placeholder="收件箱里显示的主题，可写变量，例如「登录验证码」"
            />
          </div>

          <div v-if="channel === 'sms'" class="editor-field editor-field--medium">
            <span class="editor-field__label">供应商模板 ID</span>
            <el-input
              v-model="providerTemplateId"
              placeholder="运营商审核通过的模板 ID，例如 SMS_123456789"
            />
          </div>

          <div v-if="channel === 'email'" class="subject-preview">
            <span>主题预览</span>
            <strong>{{ renderSubject() }}</strong>
          </div>

          <div class="editor-grid">
            <section class="editor-pane">
              <div class="editor-pane__head">
                <strong>{{ channel === "sms" ? "短信正文" : "HTML 正文" }}</strong>
                <span>
                  {{
                    channel === "sms"
                      ? "业务层会先渲染正文，再连同供应商模板 ID 一起交给短信插件发送。"
                      : "可填写完整 HTML 文档或正文 HTML。"
                  }}
                </span>
              </div>
              <el-input
                v-model="content"
                type="textarea"
                class="editor-textarea"
                :autosize="{ minRows: channel === 'sms' ? 18 : 14, maxRows: 26 }"
                :placeholder="
                  channel === 'sms'
                    ? '例如：您的验证码是 482915，10 分钟内有效'
                    : '可粘贴完整 HTML 源码，或直接写正文文字'
                "
              />
            </section>

            <section class="editor-pane editor-pane--preview">
              <div class="editor-pane__head">
                <strong>实时预览</strong>
                <span>{{ channel === "sms" ? "短信内容" : "按真实发送结构渲染" }}</span>
              </div>
              <iframe
                v-if="channel === 'email'"
                class="preview-frame"
                :srcdoc="previewDocument"
                sandbox="allow-same-origin"
                title="邮件模板预览"
              />
              <div v-else class="sms-preview">{{ renderSms() }}</div>
            </section>
          </div>
        </div>
      </el-card>
    </template>

    <el-card v-else-if="!loading" shadow="never">
      <el-empty description="当前模板编号不在系统通知模板目录中。" :image-size="90">
        <el-button type="primary" @click="goBack">返回模板列表</el-button>
      </el-empty>
    </el-card>

    <el-dialog v-model="testSendVisible" :title="testSendTitle" width="560px" destroy-on-close>
      <div v-if="template" class="test-dialog">
        <div class="test-dialog__target">
          <strong>{{ template.name }}</strong>
          <span>{{ channel === "sms" ? "短信模板" : "邮件模板" }} · {{ template.code }}</span>
        </div>

        <div class="test-dialog__field">
          <span class="test-dialog__label">
            {{ channel === "sms" ? "接收手机号" : "接收邮箱地址" }}
          </span>
          <el-input
            v-model="testSendRecipient"
            :placeholder="
              channel === 'sms'
                ? '接收手机号，例如：13900001234'
                : '接收邮箱，例如：tester@example.com'
            "
            clearable
            :type="channel === 'sms' ? 'tel' : 'text'"
            @input="testSendResult = null"
          />
        </div>

        <div
          v-if="testSendResult"
          class="test-dialog__feedback"
          :class="`is-${testSendResult.status || 'failed'}`"
        >
          <strong>{{ testSendSummary }}</strong>
          <span>
            成功 {{ testSendResult.success_count || 0 }} 条，失败
            {{ testSendResult.failed_count || 0 }} 条
          </span>
        </div>

        <div v-if="testSendResult?.results?.length" class="test-dialog__results">
          <div
            v-for="(item, index) in testSendResult.results"
            :key="`${item.recipient}-${index}`"
            class="test-result"
          >
            <span class="test-result__recipient">{{ item.recipient }}</span>
            <StatusTag :status="item.status" :map="NOTIFY_STATUS_MAP" />
            <span v-if="item.error" class="test-result__error">{{ item.error }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="testSendVisible = false">取消</el-button>
        <el-button type="primary" :loading="testSending" @click="submitTestSend">
          确认发送
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft } from "@element-plus/icons-vue";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import {
  buildTemplateSettings,
  notificationApi,
  type NotificationChannel,
  type NotificationTemplateItem,
  type NotificationTemplateTestSendResult,
} from "@/api/notifications";
import { settingsApi, SettingsPermissions, type SettingItem } from "@/api/settings";
import { NOTIFY_STATUS_MAP } from "@/shared/statusConfig";
import { hasPerm } from "@/utils/permission";

interface TemplateState {
  code: string;
  channel: NotificationChannel;
  name: string;
  audience: string;
  variables: string[];
  defaultSubject: string;
  defaultContent: string;
  defaultProviderTemplateId: string;
  defaultEnabled: boolean;
}

type PreviewParams = Record<string, string>;

const VARIABLE_SYNTAX_HINT =
  "双层大括号包住变量名即替换；条件块写成 {{#变量}}…{{/变量}}，变量为空时整块消失。";

const DEFAULT_SITE_NAME = "图拉云";
const DEFAULT_SITE_LOGO = "/branding/logo.png";

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const saving = ref(false);
const template = ref<TemplateState | null>(null);
const subject = ref("");
const content = ref("");
const providerTemplateId = ref("");
const enabled = ref(true);
const siteName = ref(DEFAULT_SITE_NAME);
const siteLogo = ref(DEFAULT_SITE_LOGO);

const testSendVisible = ref(false);
const testSending = ref(false);
const testSendRecipient = ref("");
const testSendResult = ref<NotificationTemplateTestSendResult | null>(null);

const code = computed(() => String(route.params.code || "").trim());
const channel = computed<NotificationChannel>(() =>
  route.path.includes("/sms-templates/") ? "sms" : "email",
);
const audience = computed(() => {
  const value = Array.isArray(route.query.audience)
    ? route.query.audience[0]
    : route.query.audience;
  if (value === "admin" || value === "user") return value;
  return template.value?.audience === "admin" ? "admin" : "user";
});
const canManage = computed(() => hasPerm(SettingsPermissions.MANAGE));
const testSendTitle = computed(() => (channel.value === "sms" ? "测试发送短信" : "测试发送邮件"));
const testSendSummary = computed(() => {
  const status = testSendResult.value?.status;
  if (status === "success") return "测试发送成功";
  if (status === "partial_failed") return "测试发送部分失败";
  return "测试发送失败";
});
const previewParams = computed<PreviewParams>(() => ({
  ...sampleParams(),
  site_name: siteName.value,
  site_logo: siteLogo.value,
}));
const previewDocument = computed(() => {
  const params = fullPreviewParams();
  const renderedSubject = renderSubject();
  const rendered = renderContent(content.value, params);
  if (looksLikeFullHtmlDocument(rendered)) return rendered;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escapeHtml(
    renderedSubject,
  )}</title></head><body>${rendered}</body></html>`;
});

/** 示例值取自 v3 同一份对照表，改模板时看到的占位效果与线上一致 */
function sampleParams(): PreviewParams {
  return {
    display_name: "张三",
    username: "zhangsan",
    recipient_name: "运维管理员",
    email: "demo@example.com",
    client_email: "client@example.com",
    client_name: "测试用户",
    login_at: "2026-04-01 14:30:00",
    ip: "203.0.113.25",
    device: "Windows / Chrome",
    code: "482915",
    expire_minutes: "10",
    min: "5",
    service_name: "香港云服务器 CSP-2G",
    days_left: "3",
    expires_at: "2026-04-10 23:59:59",
    billing_cycle_label: "月付",
    urgency_message: "您的实例将在 3 天后到期，请提前完成续费。",
    invoice_no: "INV202604011430004821",
    order_no: "ORD202604011430004821",
    order_id: "ORD202604011430004821",
    product_name: "ecs.g9i.2c2g 2 vCPU 2G",
    product_main_ip: "203.0.113.18",
    product_username: "administrator",
    operating_system: "Ubuntu 22.04",
    addon_ip: "203.0.113.19",
    activated_at: "2026-04-01 14:36:00",
    hostname: "hk-node-01",
    amount: "199.00",
    due_date: "2026-04-05",
    due_at: "2026-04-05 23:59:59",
    paid_at: "2026-04-01 10:12:33",
    refunded_at: "2026-04-02 09:10:00",
    payment_method: "支付宝",
    trade_no: "2026040100001001",
    notice_title: "账单提醒",
    notice_message: "请在到期前完成支付，以免影响关联实例。",
    status_label: "待支付",
    paid_amount: "199.00",
    order_total_fee: "199.00",
    remark: "人工核账通过",
    ticket_id: "1024",
    ticket_subject: "实例网络不通",
    ticket_created_at: "2026-04-01 14:40:00",
    ticket_closed_at: "2026-04-04 14:40:00",
    department: "技术支持",
    priority: "高",
    status: "处理中",
    message_preview: "您好，实例无法 SSH 登录，请协助排查。",
    staff_name: "技术支持 A",
    tickets_url: "/client/tickets",
    login_tip: "如您尚未登录，请先登录后查看工单详情。",
    bind_type: "手机",
    bind_account: "138****8000",
    registered_at: "2026-04-01 09:00:00",
    terminated_at: "2026-05-10 03:00:00",
    resumed_at: "2026-04-02 12:00:00",
    approved_at: "2026-04-03 16:00:00",
    bound_at: "2026-04-01 09:30:00",
  };
}

function fullPreviewParams(): PreviewParams {
  const params = previewParams.value;
  (template.value?.variables || []).forEach((name) => {
    if (!(name in params)) params[name] = `示例${name}`;
  });
  return params;
}

function previewValue(name: string): string {
  return String(fullPreviewParams()[name] ?? "-");
}

function settingMap(items: SettingItem[]): Record<string, unknown> {
  return Object.fromEntries(items.map((item) => [item.key, item.value]));
}

function toBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true;
  return ["1", "true", "on", "yes"].includes(
    String(value ?? "")
      .trim()
      .toLowerCase(),
  );
}

/** 站点 Logo 可能是站内相对路径，预览里要按站点根拼成可访问地址 */
function resolveLogo(raw: unknown): string {
  const logo = String(raw || "").trim() || DEFAULT_SITE_LOGO;
  if (/^(?:https?:)?\/\//i.test(logo) || logo.startsWith("data:")) return logo;
  if (logo.startsWith("/")) return logo;
  return `/${logo}`;
}

async function load(): Promise<void> {
  if (!code.value) return;
  loading.value = true;
  try {
    // 目录接口给出的是当前生效值（正文/主题/开关已由后端从设置键落到模板行）；
    // basic 分组只用于把 {{site_name}} / {{site_logo}} 渲染成真实品牌
    const [templateResponse, basicSettings] = await Promise.all([
      notificationApi.templates(channel.value),
      settingsApi.list("basic"),
    ]);
    const basic = settingMap(basicSettings.list || []);
    siteName.value = String(basic.site_name || DEFAULT_SITE_NAME);
    siteLogo.value = resolveLogo(basic.site_logo);

    const found = (templateResponse.list || []).find((item) => item.code === code.value);
    if (!found) {
      template.value = null;
      return;
    }
    applyTemplate(found);
  } catch {
    template.value = null;
  } finally {
    loading.value = false;
  }
}

function applyTemplate(item: NotificationTemplateItem): void {
  const defaultSubject = String(item.subject || "");
  const defaultContent = String(item.content || "");
  const defaultProviderTemplateId = String(item.provider_template_id || "");
  const defaultEnabled = toBoolean(item.is_enabled ?? true);

  template.value = {
    code: item.code,
    channel: item.channel === "sms" ? "sms" : "email",
    name: String(item.name || ""),
    audience: String(item.audience || "user"),
    variables: item.variables || [],
    defaultSubject,
    defaultContent,
    defaultProviderTemplateId,
    defaultEnabled,
  };
  subject.value = defaultSubject;
  content.value = defaultContent;
  providerTemplateId.value = defaultProviderTemplateId;
  enabled.value = defaultEnabled;
}

function renderSubject(): string {
  return renderText(subject.value, fullPreviewParams()) || "未设置主题";
}

function renderSms(): string {
  return renderText(content.value, fullPreviewParams()) || "未设置短信正文";
}

function looksLikeHtml(template: string): boolean {
  return /<[a-z][a-z0-9]*(?:\s|>)/i.test(String(template || "").trim());
}

function looksLikeFullHtmlDocument(template: string): boolean {
  return /^(?:<!doctype\s+html|<html\b)/i.test(String(template || "").trim());
}

function hasValue(value: unknown): boolean {
  return ![null, undefined, "", false].includes(value as null | undefined | string | boolean);
}

function renderContent(template: string, params: PreviewParams): string {
  if (looksLikeHtml(template)) {
    return renderWithResolver(template, params, (key) => escapeHtml(params[key] ?? ""), true);
  }
  return String(renderText(template, params) || "")
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function renderText(template: string, params: PreviewParams): string {
  return renderWithResolver(template, params, (key) => String(params[key] ?? ""));
}

/**
 * 模板渲染：与后端 NotificationTemplateService 同一套规则
 *
 * 先处理条件块再替换普通变量，否则条件块里的变量会先被替换、导致空值判断失效。
 */
function renderWithResolver(
  template: string,
  params: PreviewParams,
  resolver: (key: string) => string,
  htmlMode = false,
): string {
  let rendered = String(template || "").replace(
    /\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
    (_match, key: string, inner: string) => (hasValue(params[key]) ? inner : ""),
  );
  rendered = rendered.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) => resolver(key));
  return htmlMode
    ? rendered.trim()
    : rendered
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resetTemplate(): void {
  const current = template.value;
  if (!current) return;
  subject.value = current.defaultSubject;
  content.value = current.defaultContent;
  providerTemplateId.value = current.defaultProviderTemplateId;
  enabled.value = current.defaultEnabled;
}

async function saveTemplate(): Promise<void> {
  const current = template.value;
  if (!current) return;
  if (!canManage.value) {
    ElMessage.warning("当前账号无保存权限");
    return;
  }
  saving.value = true;
  try {
    const settings = buildTemplateSettings(
      { channel: current.channel, code: current.code },
      {
        content: content.value,
        enabled: enabled.value,
        subject: subject.value,
        providerTemplateId: providerTemplateId.value,
      },
    );
    await notificationApi.saveTemplate(settings);
    ElMessage.success("模板已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

function openTestSend(): void {
  testSendRecipient.value = "";
  testSendResult.value = null;
  testSendVisible.value = true;
}

async function submitTestSend(): Promise<void> {
  const current = template.value;
  if (!current) return;

  const raw = testSendRecipient.value.trim();
  const recipient = current.channel === "sms" ? raw.replace(/[\s-]+/g, "") : raw;
  if (!recipient) {
    ElMessage.warning(current.channel === "sms" ? "请输入接收手机号" : "请输入接收邮箱地址");
    return;
  }

  testSending.value = true;
  try {
    const result = await notificationApi.testSend({
      channel: current.channel,
      code: current.code,
      recipient,
    });
    testSendResult.value = result;
    if (Number(result.failed_count || 0) > 0) {
      ElMessage.warning(result.status === "partial_failed" ? "测试发送部分失败" : "测试发送失败");
    } else {
      ElMessage.success("测试发送成功");
    }
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    testSending.value = false;
  }
}

function goBack(): void {
  // 逐个 tab 在路由表里是独立记录，回列表用对应路径才能命中同一个菜单项
  if (channel.value === "sms") {
    void router.push({ path: "/admin/system/notifications/sms-templates" });
    return;
  }
  void router.push({ path: "/admin/system/notifications", query: { audience: audience.value } });
}

onMounted(load);
</script>

<style lang="scss" scoped>
.template-detail {
  overflow: hidden;
}

.template-head {
  display: flex;
  gap: 12px;
  align-items: center;
  min-width: 0;

  &__text {
    min-width: 0;
  }
}

.variables-card {
  flex-shrink: 0;

  :deep(.el-card__body) {
    padding: 14px 20px;
  }

  &__head {
    display: flex;
    gap: 12px;
    align-items: baseline;
    margin-bottom: 10px;
  }

  &__title {
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__hint {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__samples {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px 16px;
    padding-top: 12px;
    margin-top: 12px;
    border-top: 1px dashed var(--el-border-color-lighter);
  }
}

.sample-item {
  display: flex;
  gap: 8px;
  align-items: baseline;
  min-width: 0;
  font-size: 12px;

  &__key {
    flex-shrink: 0;
    font-family: var(--el-font-family);
    color: var(--el-text-color-secondary);
  }

  &__value {
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--el-text-color-regular);
    white-space: nowrap;
  }
}

.editor-card {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 16px 20px;
    overflow: auto;
  }
}

.editor-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.editor-field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &--medium {
    max-width: 320px;
  }

  &--switch {
    flex-direction: row;
    gap: 12px;
    align-items: center;
  }

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-regular);
  }
}

.subject-preview {
  display: flex;
  gap: 10px;
  align-items: baseline;
  padding: 8px 12px;
  font-size: 12px;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;

  span {
    flex-shrink: 0;
    color: var(--el-text-color-secondary);
  }

  strong {
    font-size: 13px;
    color: var(--el-text-color-primary);
  }
}

.editor-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  min-height: 0;
}

.editor-pane {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;

  &__head {
    display: flex;
    flex-direction: column;
    gap: 2px;

    strong {
      font-size: 13px;
      color: var(--el-text-color-primary);
    }

    span {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  &--preview {
    min-height: 320px;
  }
}

.editor-textarea {
  :deep(.el-textarea__inner) {
    font-family: var(--el-font-family);
    font-size: 12px;
    line-height: 1.6;
  }
}

.preview-frame {
  flex: 1 1 auto;
  width: 100%;
  min-height: 320px;
  background: #fff;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.sms-preview {
  flex: 1 1 auto;
  min-height: 320px;
  padding: 14px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--el-text-color-regular);
  white-space: pre-wrap;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
}

.test-dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;

  &__target {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 6px;

    span {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-regular);
  }

  &__feedback {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    font-size: 12px;
    border-radius: 6px;

    strong {
      font-size: 13px;
    }

    &.is-success {
      color: var(--el-color-success);
      background: var(--el-color-success-light-9);
    }

    &.is-partial_failed,
    &.is-failed {
      color: var(--el-color-danger);
      background: var(--el-color-danger-light-9);
    }
  }

  &__results {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
}

.test-result {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;

  &__recipient {
    min-width: 160px;
    color: var(--el-text-color-regular);
  }

  &__error {
    color: var(--el-color-danger);
  }
}

@media (width <= 1200px) {
  .editor-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .variables-card__samples {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
