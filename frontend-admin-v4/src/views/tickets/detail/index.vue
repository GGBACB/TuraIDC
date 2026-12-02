<template>
  <div class="page-container ticket-page">
    <div class="page-toolbar">
      <div class="page-toolbar__left">
        <div class="page-head-inline">
          <span class="page-header__title">工单交流</span>
          <span class="page-head-inline__meta">#{{ ticketId }}</span>
          <span v-if="ticket?.subject" class="page-head-inline__meta">
            <span class="page-head-inline__sep">·</span>
            {{ ticket.subject }}
          </span>
        </div>
      </div>
      <div class="page-toolbar__right">
        <StatusTag v-if="ticket" :status="ticket.status" :map="TICKET_STATUS_MAP" />
        <el-button
          v-if="ticket && !isClosed"
          type="danger"
          plain
          :loading="closeLoading"
          @click="handleClose"
        >
          关闭工单
        </el-button>
        <el-button
          v-else-if="ticket"
          type="primary"
          plain
          :loading="reopenLoading"
          @click="handleReopen"
        >
          重新打开
        </el-button>
        <el-button @click="goBack">返回工单列表</el-button>
      </div>
    </div>

    <div v-if="!ticket" v-loading="detailLoading" class="ticket-missing">
      <el-empty
        v-if="!detailLoading"
        :description="loadFailed ? '加载工单详情失败' : '工单不存在'"
        :image-size="110"
      >
        <el-button type="primary" @click="goBack">返回工单列表</el-button>
      </el-empty>
    </div>

    <template v-else>
      <!-- 摘要条：关键信息一屏之内就能看到，不用去右栏翻 -->
      <div class="ticket-summary">
        <div class="ticket-summary__item">
          <span>用户</span>
          <el-button link type="primary" @click="goUserDetail">{{ userName }}</el-button>
        </div>
        <div class="ticket-summary__item">
          <span>分类</span>
          <strong>{{ departmentLabel }}</strong>
        </div>
        <div class="ticket-summary__item">
          <span>优先级</span>
          <el-tag :type="priorityTagType(ticket.priority)" effect="light" size="small">
            {{ priorityLabel(ticket.priority) }}
          </el-tag>
        </div>
        <div class="ticket-summary__item">
          <span>处理人</span>
          <strong>{{ assigneeName }}</strong>
        </div>
        <div class="ticket-summary__item">
          <span>关联实例</span>
          <strong>{{ linkedServiceId }}</strong>
        </div>
        <div class="ticket-summary__item">
          <span>创建</span>
          <strong>{{ formatDateTime(ticket.created_at) }}</strong>
        </div>
      </div>

      <div class="conversation-layout">
        <el-card v-loading="detailLoading" class="conversation-card" shadow="never">
          <template #header>
            <div class="card-headline">
              <span>沟通记录</span>
              <small>{{ messages.length }} 条消息</small>
            </div>
          </template>

          <div ref="messageListRef" class="message-list">
            <article
              v-for="message in messages"
              :key="message.id"
              class="message-item"
              :class="message.is_staff ? 'is-staff' : 'is-client'"
            >
              <div class="message-item__body">
                <div class="message-meta">
                  <span>{{ messageSenderName(message) }}</span>
                  <time>{{ formatDateTime(message.created_at) }}</time>
                </div>

                <div class="message-bubble">
                  <div v-if="message.recalled" class="recalled-text">消息已撤回</div>
                  <template v-else>
                    <div v-if="message.quote" class="quote-box">
                      <span>{{ message.quote.sender_name || "用户" }}：</span>
                      <strong>
                        {{ message.quote.recalled ? "消息已撤回" : message.quote.content || "-" }}
                      </strong>
                    </div>
                    <div class="message-content">{{ message.content || "无文字内容" }}</div>
                    <div v-if="attachmentsOf(message).length" class="attachment-list">
                      <button
                        v-for="(attachment, index) in attachmentsOf(message)"
                        :key="attachment.id || index"
                        type="button"
                        class="attachment-thumb"
                        :class="{ 'is-deleted': attachment.deleted || !attachment.url }"
                        @click="previewAttachment(attachment)"
                      >
                        <img
                          v-if="attachment.url"
                          :src="attachment.url"
                          :alt="attachment.name || '附件'"
                        />
                        <span v-else>已删除</span>
                      </button>
                    </div>
                  </template>
                </div>

                <div v-if="!message.recalled" class="message-actions">
                  <el-button link type="primary" size="small" @click="handleQuote(message)">
                    引用
                  </el-button>
                  <el-button
                    v-if="canRecall(message)"
                    link
                    type="danger"
                    size="small"
                    :loading="recallLoading === message.id"
                    @click="handleRecall(message.id)"
                  >
                    撤回
                  </el-button>
                </div>
              </div>
            </article>

            <el-empty v-if="messages.length === 0" description="暂无沟通记录" :image-size="80" />
          </div>

          <section v-if="!isClosed" class="reply-composer">
            <div v-if="quoteReply" class="composer-quote">
              <div>
                <span>回复 {{ quoteReply.sender_name }}</span>
                <strong>{{ quoteReply.content || "无文字内容" }}</strong>
              </div>
              <el-button link size="small" @click="cancelQuote">取消引用</el-button>
            </div>

            <div v-if="uploadFiles.length" class="composer-thumbs">
              <div v-for="file in uploadFiles" :key="file.uid" class="composer-thumb">
                <img v-if="thumbUrl(file)" :src="thumbUrl(file)" :alt="file.name || '附件'" />
                <button
                  type="button"
                  class="composer-thumb__remove"
                  @click="handleUploadRemove(file)"
                >
                  <el-icon><Close /></el-icon>
                </button>
              </div>
            </div>

            <div class="composer-row">
              <el-input
                v-model="replyForm.content"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 6 }"
                :maxlength="10000"
                placeholder="输入回复内容，或只上传图片后发送"
                class="composer-input"
                @keydown.enter.ctrl.prevent="handleReply"
              />

              <div class="composer-actions">
                <el-upload
                  v-model:file-list="uploadFiles"
                  class="composer-upload"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  :show-file-list="false"
                  :limit="MAX_TICKET_IMAGES"
                  :http-request="handleUpload"
                  :before-upload="beforeUpload"
                  :on-remove="handleUploadRemove"
                  :on-preview="handleUploadPreview"
                >
                  <el-button :disabled="uploadFiles.length >= MAX_TICKET_IMAGES" title="添加图片">
                    <el-icon><Picture /></el-icon>
                  </el-button>
                </el-upload>
                <span class="composer-hint">Ctrl + Enter 发送</span>
                <el-button
                  type="primary"
                  :loading="replyLoading"
                  :disabled="replySubmitDisabled"
                  @click="handleReply"
                >
                  发送
                </el-button>
              </div>
            </div>
          </section>

          <el-alert
            v-else
            class="closed-alert"
            type="warning"
            show-icon
            :closable="false"
            title="此工单已关闭，不能继续回复。"
          />
        </el-card>

        <aside class="conversation-side">
          <el-card class="side-card" shadow="never">
            <!-- 工单信息已在顶部摘要条展示，这里只放动作与次要信息 -->
            <section v-if="!isClosed" class="side-section">
              <div class="side-section__title">指派处理人</div>
              <div class="assign-box">
                <el-select
                  v-model="assignForm.assigneeId"
                  placeholder="选择处理人"
                  clearable
                  filterable
                  class="assign-box__select"
                >
                  <el-option
                    v-for="admin in adminUsers"
                    :key="admin.id"
                    :label="adminOptionLabel(admin)"
                    :value="admin.id"
                  />
                </el-select>
                <el-button type="primary" :loading="assignLoading" @click="handleAssign">
                  保存指派
                </el-button>
              </div>
            </section>

            <section v-if="isClosed && ticket.close_reason_label" class="side-section">
              <div class="side-section__title">关闭信息</div>
              <el-descriptions :column="1" border size="small">
                <el-descriptions-item label="关闭原因">
                  {{ ticket.close_reason_label }}
                </el-descriptions-item>
              </el-descriptions>
            </section>

            <section class="side-section">
              <div class="side-section__title">自动转发</div>
              <div class="upstream-delivery-head">
                <el-tag :type="upstreamDeliveryTheme" effect="light" size="small">
                  {{ upstreamDelivery?.status_label || "未配置" }}
                </el-tag>
                <div class="upstream-delivery-actions">
                  <el-button
                    v-if="upstreamDelivery?.upstream_ticket_id"
                    link
                    type="primary"
                    size="small"
                    :loading="callbackRegistrationLoading"
                    @click="registerUpstreamCallback"
                  >
                    重新注册回调
                  </el-button>
                  <el-button link type="primary" size="small" @click="openDeliveryLogs">
                    查看转发日志
                  </el-button>
                </div>
              </div>

              <el-descriptions :column="1" border size="small">
                <el-descriptions-item label="上游工单号">
                  {{ upstreamDelivery?.upstream_ticket_id || "--" }}
                </el-descriptions-item>
                <el-descriptions-item label="尝试次数">
                  {{ upstreamDelivery?.attempts ?? 0 }}
                </el-descriptions-item>
                <el-descriptions-item label="最近尝试">
                  {{ upstreamDelivery?.last_attempt_at || "--" }}
                </el-descriptions-item>
                <el-descriptions-item v-if="upstreamFailureMessage" label="最近结果">
                  <span class="upstream-delivery-error">{{ upstreamFailureMessage }}</span>
                </el-descriptions-item>
              </el-descriptions>
              <p class="side-hint" title="自动化转发通常需要 1 分钟左右执行完成，请稍候查看状态">
                自动化转发约需 1 分钟，稍后查看状态
              </p>
            </section>

            <section class="side-section">
              <div class="side-section__title">关联实例</div>
              <div class="service-grid">
                <div>
                  <span>商品名称</span>
                  <el-button
                    link
                    type="primary"
                    :disabled="!hasLinkedService"
                    @click="goLinkedService"
                  >
                    {{ linkedServiceDisplayName }}
                  </el-button>
                </div>
                <div>
                  <span>公网 IP</span>
                  <button
                    type="button"
                    class="copy-cell"
                    @click="copyText(linkedServiceConnection.dedicated_ip)"
                  >
                    {{ linkedServiceConnection.dedicated_ip || "--" }}
                  </button>
                </div>
                <div>
                  <span>登录账号</span>
                  <button
                    type="button"
                    class="copy-cell"
                    @click="copyText(linkedServiceConnection.username)"
                  >
                    {{ linkedServiceConnection.username || "--" }}
                  </button>
                </div>
                <div>
                  <span>登录密码</span>
                  <button type="button" class="copy-cell" @click="toggleLinkedServicePassword">
                    {{ linkedServicePassword }}
                  </button>
                </div>
                <div>
                  <span>登录端口</span>
                  <strong>{{ linkedServiceConnection.port || "--" }}</strong>
                </div>
                <div>
                  <span>到期时间</span>
                  <strong>{{ ticket.service?.expires_at || "--" }}</strong>
                </div>
              </div>

              <div v-if="linkedServiceSpecs.length" class="service-specs">
                <div v-for="item in linkedServiceSpecs" :key="item.label" class="service-spec">
                  <span>{{ item.label }}</span>
                  <strong>{{ item.value }}</strong>
                </div>
              </div>
              <p v-else class="side-hint">暂无规格信息</p>
            </section>
          </el-card>
        </aside>
      </div>
    </template>

    <el-drawer v-model="deliveryLogsVisible" title="工单转发日志" size="620px">
      <div v-loading="deliveryLogsLoading" class="delivery-log-list">
        <el-empty
          v-if="!deliveryLogs.length && !deliveryLogsLoading"
          description="暂无转发日志"
          :image-size="80"
        />
        <article v-for="log in deliveryLogs" :key="log.id" class="delivery-log-item">
          <div class="delivery-log-meta">
            <el-tag :type="deliveryLogTagType(log.status)" effect="light" size="small">
              {{ log.status_label || log.status }}
            </el-tag>
            <span>{{ log.operation || "--" }}</span>
            <time>{{ log.occurred_at || "--" }}</time>
          </div>
          <strong>{{ log.message || log.reason_code || "状态已更新" }}</strong>
          <small v-if="log.attempt">第 {{ log.attempt }} 次尝试</small>
        </article>
      </div>
    </el-drawer>

    <el-dialog v-model="previewVisible" title="图片预览" width="720px">
      <img v-if="previewUrl" class="preview-image" :src="previewUrl" alt="图片预览" />
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Close, Picture } from "@element-plus/icons-vue";
import type { UploadFile, UploadRawFile, UploadRequestOptions, UploadUserFile } from "element-plus";
import { useRoute, useRouter } from "vue-router";
import {
  ticketApi,
  type TicketAdminUser,
  type TicketAttachment,
  type TicketDetail,
  type TicketReply,
  type TicketUpstreamDeliveryLog,
} from "@/api/tickets";
import { TICKET_STATUS_MAP } from "@/shared/statusConfig";
import { formatDateTime } from "@/utils/format";

const MAX_TICKET_IMAGES = 9;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** 详情页静默轮询间隔：与列表页保持一致 */
const DETAIL_POLL_INTERVAL_MS = 30_000;

const PRIORITY_OPTIONS: Array<{ label: string; value: number }> = [
  { label: "低", value: 1 },
  { label: "中", value: 2 },
  { label: "高", value: 3 },
  { label: "紧急", value: 4 },
];

const DEPARTMENT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: "销售", value: "sales" },
  { label: "技术支持", value: "support" },
  { label: "财务", value: "billing" },
  { label: "投诉", value: "abuse" },
];

const route = useRoute();
const router = useRouter();

const ticketId = computed(() => String(route.params.id || ""));
const detailLoading = ref(false);
const loadFailed = ref(false);
const ticket = ref<TicketDetail | null>(null);
const adminUsers = ref<TicketAdminUser[]>([]);
const assignForm = reactive<{ assigneeId: number | string }>({ assigneeId: "" });
const assignLoading = ref(false);
const closeLoading = ref(false);
const reopenLoading = ref(false);
const recallLoading = ref<number | string | null>(null);
const replyLoading = ref(false);
const uploadFiles = ref<UploadUserFile[]>([]);
const replyAttachments = ref<TicketAttachment[]>([]);
const quoteReply = ref<{ id: number | string; sender_name: string; content: string } | null>(null);
const replyForm = reactive({ content: "" });
const linkedServicePasswordVisible = ref(false);
const deliveryLogsVisible = ref(false);
const deliveryLogsLoading = ref(false);
const callbackRegistrationLoading = ref(false);
const deliveryLogs = ref<TicketUpstreamDeliveryLog[]>([]);
const previewVisible = ref(false);
const previewUrl = ref("");
const messageListRef = ref<HTMLElement>();

const messages = computed<TicketReply[]>(() => ticket.value?.replies || []);
const isClosed = computed(() => Number(ticket.value?.status) === 3);
const currentAssigneeId = computed(() =>
  ticket.value?.assignee_id ? String(ticket.value.assignee_id) : "",
);
const upstreamDelivery = computed(() => ticket.value?.upstream_delivery || null);
const upstreamFailureMessage = computed(
  () => upstreamDelivery.value?.last_error || upstreamDelivery.value?.last_event?.message || "",
);
const upstreamDeliveryTheme = computed<"primary" | "success" | "warning" | "danger" | "info">(
  () => {
    const status = upstreamDelivery.value?.status;
    if (status === "delivered") return "success";
    if (status === "failed") return "danger";
    if (status === "pending" || status === "sending") return "warning";
    return "info";
  },
);

const userName = computed(() => {
  const user = ticket.value?.user || {};
  return String(
    user.display_name || user.nickname || user.email || `用户 #${ticket.value?.user_id ?? "--"}`,
  );
});
const assigneeName = computed(() => {
  const assignee = ticket.value?.assignee || {};
  return String(assignee.nickname || assignee.username || "未指派");
});
const departmentLabel = computed(() => {
  const value = ticket.value?.department || "";
  return (
    ticket.value?.department_label ||
    DEPARTMENT_OPTIONS.find((option) => option.value === value)?.label ||
    value ||
    "--"
  );
});
const linkedServiceId = computed(() => ticket.value?.service?.id ?? "--");
const hasLinkedService = computed(() => Boolean(Number(ticket.value?.service?.id || 0)));
const linkedServiceDisplayName = computed(() => {
  const service = ticket.value?.service;
  return service?.display_name || service?.name || "--";
});
const linkedServiceConnection = computed(() => ({
  dedicated_ip: "",
  username: "",
  password: "",
  has_password: false,
  port: "",
  ...(ticket.value?.service?.connection || {}),
}));
const linkedServicePassword = computed(() => {
  if (!linkedServiceConnection.value.has_password) return "--";
  return linkedServicePasswordVisible.value
    ? linkedServiceConnection.value.password || "******"
    : "******";
});
const linkedServiceSpecs = computed(() =>
  (ticket.value?.service?.specs || [])
    .filter((item) => item && item.label)
    .map((item) => ({ label: String(item.label), value: String(item.value || "--") })),
);
const replySubmitDisabled = computed(
  () => replyLoading.value || (!replyForm.content.trim() && replyAttachments.value.length === 0),
);

function priorityLabel(value: unknown): string {
  return PRIORITY_OPTIONS.find((item) => item.value === Number(value))?.label || "—";
}

function priorityTagType(value: unknown): "info" | "success" | "warning" | "danger" {
  const number = Number(value);
  if (number === 2) return "success";
  if (number === 3) return "warning";
  if (number === 4) return "danger";
  // 低优先级用灰色，与 v3 的 default 主题一致
  return "info";
}

function deliveryLogTagType(
  status?: string,
): "primary" | "success" | "warning" | "danger" | "info" {
  if (status === "delivered") return "success";
  if (status === "failed") return "danger";
  if (status === "pending" || status === "sending") return "warning";
  return "info";
}

function messageSenderName(message: TicketReply): string {
  if (
    message.sender_type === "upstream_admin" ||
    (Number(message.user_id) === 0 && Number(message.is_staff) === 1)
  ) {
    return "上游客服";
  }
  return message.sender_name || (message.is_staff ? "客服" : "客户");
}

function adminOptionLabel(admin: TicketAdminUser): string {
  const name = admin.nickname || admin.username || `管理员 #${admin.id}`;
  return admin.email ? `${name}（${admin.email}）` : name;
}

function attachmentsOf(message: TicketReply): TicketAttachment[] {
  return (message.attachments || []).filter(Boolean);
}

/** 撤回窗口与后端一致：仅客服自己的消息、2 分钟内 */
function canRecall(message: TicketReply): boolean {
  if (!message || message.recalled || !message.is_staff || !message.created_at) return false;
  const created = new Date(String(message.created_at).replace(/-/g, "/")).getTime();
  return !Number.isNaN(created) && Date.now() - created <= 120_000;
}

function goBack(): void {
  void router.push("/admin/tickets/list");
}

function goUserDetail(): void {
  const userId = ticket.value?.user?.id ?? ticket.value?.user_id;
  if (!userId) return;
  void router.push(`/admin/users/list/${userId}`);
}

function goLinkedService(): void {
  if (!hasLinkedService.value) return;
  void router.push({
    path: `/admin/services/list/${linkedServiceId.value}`,
    query: { user: String(ticket.value?.user_id || "") },
  });
}

async function copyText(text: unknown): Promise<void> {
  const value = String(text || "").trim();
  if (!value || value === "--" || !navigator?.clipboard) return;
  try {
    await navigator.clipboard.writeText(value);
    ElMessage.success("已复制");
  } catch {
    // 非 HTTPS 或权限被拒时 writeText 会 reject，别让它变成 unhandled rejection
    ElMessage.warning("复制失败，请手动选择文本");
  }
}

async function loadAdmins(): Promise<void> {
  try {
    const response = await ticketApi.adminUsers();
    adminUsers.value = Array.isArray(response?.list) ? response.list : [];
  } catch {
    adminUsers.value = [];
  }
}

async function loadDetail(): Promise<void> {
  if (!ticketId.value) {
    void router.replace("/admin/tickets/list");
    return;
  }

  detailLoading.value = true;
  loadFailed.value = false;
  try {
    const response = await ticketApi.detail(ticketId.value);
    ticket.value = response;
    assignForm.assigneeId = response.assignee_id || "";
  } catch {
    ticket.value = null;
    loadFailed.value = true;
  } finally {
    detailLoading.value = false;
  }
}

/** 重载保留输入框与引用：回复成功后只清草稿，不重置整页滚动 */
async function reloadDetail(): Promise<void> {
  if (!ticketId.value) return;
  const response = await ticketApi.detail(ticketId.value);
  ticket.value = response;
  linkedServicePasswordVisible.value = false;
  assignForm.assigneeId = response.assignee_id || "";
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

/**
 * 客户在客服开着详情页时回复消息，此前必须手刷才看得到。
 * 只在新消息数变化或状态变化时替换详情，避免无谓重渲染打断阅读和输入。
 */
let polling = false;
let pendingRefresh = false;

async function pollDetailQuietly(): Promise<void> {
  const current = ticket.value;
  if (!current?.id || document.visibilityState !== "visible") return;
  // 在飞时不排队第二次请求，只记一笔"结束后补一次"，避免定时器与前台切回叠在一起
  if (polling) {
    pendingRefresh = true;
    return;
  }
  polling = true;

  try {
    // 两段式：先只探详情（1 个请求）看回复总数/状态变没变，变了才拉全量回复
    const probe = await ticketApi.probe(String(current.id));
    const snapshot = (probe?.ticket || {}) as Record<string, unknown>;
    const summary = (snapshot.replies_summary || {}) as Record<string, unknown>;
    const nextTotal = Number(summary.total ?? Number.NaN);
    const previousCount = (current.replies || []).length;
    const statusChanged = Number(current.status) !== Number(snapshot.status);
    if (!statusChanged && Number.isFinite(nextTotal) && nextTotal === previousCount) return;

    const response = await ticketApi.detail(String(current.id), { retry: false });
    if (document.visibilityState !== "visible") return;
    const nextCount = (response.replies || []).length;
    ticket.value = response;
    linkedServicePasswordVisible.value = false;
    assignForm.assigneeId = response.assignee_id || "";
    if (nextCount > previousCount) ElMessage.info("客户有新回复，会话已自动同步");
  } catch {
    // 静默失败：下一轮轮询会再试，不打扰正在处理的客服
  } finally {
    polling = false;
    if (pendingRefresh) {
      pendingRefresh = false;
      void pollDetailQuietly();
    }
  }
}

function startPolling(): void {
  stopPolling();
  pollTimer = setInterval(() => {
    void pollDetailQuietly();
  }, DETAIL_POLL_INTERVAL_MS);
}

function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

function handleVisibilityChange(): void {
  if (document.visibilityState === "visible") void pollDetailQuietly();
}

async function handleAssign(): Promise<void> {
  if (!ticket.value?.id) return;
  if (!assignForm.assigneeId) {
    ElMessage.warning("请选择处理人");
    return;
  }
  if (String(assignForm.assigneeId) === currentAssigneeId.value) {
    ElMessage.warning("处理人未发生变化");
    return;
  }

  assignLoading.value = true;
  try {
    await ticketApi.assign(ticket.value.id, assignForm.assigneeId);
    ElMessage.success("指派成功");
    await reloadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    assignLoading.value = false;
  }
}

async function handleReply(): Promise<void> {
  if (!ticket.value?.id) return;
  if (!replyForm.content.trim() && replyAttachments.value.length === 0) {
    ElMessage.warning("请输入回复内容或上传图片");
    return;
  }

  replyLoading.value = true;
  try {
    await ticketApi.reply(ticket.value.id, {
      content: replyForm.content.trim(),
      attachments: replyAttachments.value
        .map((item) => item.path)
        .filter((path): path is string => typeof path === "string" && path.trim() !== ""),
      quote_reply_id: quoteReply.value?.id,
    });
    resetReplyDraft();
    ElMessage.success("回复成功");
    await reloadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    replyLoading.value = false;
  }
}

async function handleClose(): Promise<void> {
  if (!ticket.value?.id) return;
  const confirmed = await ElMessageBox.confirm(
    "确认关闭该工单吗？关闭后图片会被物理删除。",
    "关闭工单",
    {
      type: "warning",
      confirmButtonText: "确认关闭",
      cancelButtonText: "取消",
      confirmButtonClass: "el-button--danger",
    },
  ).catch(() => false);
  if (!confirmed) return;

  closeLoading.value = true;
  try {
    await ticketApi.close(ticket.value.id);
    ElMessage.success("工单已关闭");
    await reloadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    closeLoading.value = false;
  }
}

/** 客服误关、或客户在已关闭工单下补充新信息时使用 */
async function handleReopen(): Promise<void> {
  if (!ticket.value?.id || reopenLoading.value) return;
  reopenLoading.value = true;
  try {
    await ticketApi.reopen(ticket.value.id);
    ElMessage.success("工单已重新打开");
    await reloadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    reopenLoading.value = false;
  }
}

async function handleRecall(replyId: number | string): Promise<void> {
  if (!ticket.value?.id) return;
  recallLoading.value = replyId;
  try {
    await ticketApi.recall(ticket.value.id, replyId);
    ElMessage.success("消息已撤回");
    await reloadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    recallLoading.value = null;
  }
}

function handleQuote(message: TicketReply): void {
  if (!message || message.recalled) return;
  quoteReply.value = {
    id: message.id,
    sender_name: message.sender_name || "用户",
    content: message.content || "",
  };
}

function cancelQuote(): void {
  quoteReply.value = null;
}

function resetReplyDraft(): void {
  replyForm.content = "";
  quoteReply.value = null;
  replyAttachments.value = [];
  uploadFiles.value = [];
}

async function registerUpstreamCallback(): Promise<void> {
  if (!ticket.value?.id || callbackRegistrationLoading.value) return;
  callbackRegistrationLoading.value = true;
  try {
    await ticketApi.registerUpstreamCallback(ticket.value.id);
    ElMessage.success("上游工单回调已重新注册");
    await reloadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    callbackRegistrationLoading.value = false;
  }
}

async function openDeliveryLogs(): Promise<void> {
  if (!ticket.value?.id) return;
  deliveryLogsVisible.value = true;
  deliveryLogsLoading.value = true;
  try {
    const response = await ticketApi.upstreamDeliveryLogs(ticket.value.id, {
      page: 1,
      page_size: 100,
    });
    deliveryLogs.value = Array.isArray(response?.list) ? response.list : [];
  } catch {
    deliveryLogs.value = [];
  } finally {
    deliveryLogsLoading.value = false;
  }
}

function toggleLinkedServicePassword(): void {
  if (!linkedServiceConnection.value.has_password) return;
  linkedServicePasswordVisible.value = true;
}

function previewAttachment(attachment: TicketAttachment): void {
  if (!attachment.url) return;
  previewUrl.value = attachment.url;
  previewVisible.value = true;
}

function beforeUpload(rawFile: UploadRawFile): boolean {
  if (replyAttachments.value.length >= MAX_TICKET_IMAGES) {
    ElMessage.warning(`最多上传 ${MAX_TICKET_IMAGES} 张图片`);
    return false;
  }
  if (rawFile.type && !IMAGE_TYPES.includes(rawFile.type)) {
    ElMessage.warning("仅支持 jpg、png、webp 图片");
    return false;
  }
  if (rawFile.size > 5 * 1024 * 1024) {
    ElMessage.warning("单张图片不能超过 5MB");
    return false;
  }
  return true;
}

/** el-upload 自定义上传：图片先落到 /upload-images，回复时只提交返回的 path */
async function handleUpload(options: UploadRequestOptions): Promise<void> {
  const formData = new FormData();
  formData.append("file", options.file, options.file.name);

  try {
    const attachment = await ticketApi.uploadImage(formData, (percent) =>
      options.onProgress({ percent } as Parameters<typeof options.onProgress>[0]),
    );
    replyAttachments.value = [...replyAttachments.value, attachment].slice(0, MAX_TICKET_IMAGES);
    options.onSuccess(attachment);
  } catch (error) {
    // 请求层已提示过的错误不再重复弹，只补"接口没返回附件"这类自己抛的错
    if (!(error as { handled?: boolean })?.handled) {
      ElMessage.error(error instanceof Error ? error.message : "图片上传失败");
    }
    options.onError(error as Parameters<typeof options.onError>[0]);
  }
}

/** 已选图片的缩略图地址：本地预览优先，其次用上传接口返回的 url */
function thumbUrl(file: UploadUserFile): string {
  const response = (file as { response?: TicketAttachment }).response;
  return file.url || response?.url || "";
}
function handleUploadRemove(file: UploadFile | UploadUserFile): void {
  const response = (file as { response?: TicketAttachment }).response;
  const path = response?.path;
  if (path) {
    replyAttachments.value = replyAttachments.value.filter((item) => item.path !== path);
    return;
  }
  const index = uploadFiles.value.findIndex((item) => item.uid === file.uid);
  if (index >= 0) replyAttachments.value.splice(index, 1);
}

function handleUploadPreview(file: UploadFile): void {
  const response = (file as { response?: TicketAttachment }).response;
  const url = response?.url || file.url;
  if (!url) return;
  previewUrl.value = url;
  previewVisible.value = true;
}

/** 新消息到达后滚到底部，客服不必手动找最新一条 */
function scrollToBottom(): void {
  const element = messageListRef.value;
  if (element) element.scrollTop = element.scrollHeight;
}

watch(
  () => messages.value.length,
  () => nextTick(scrollToBottom),
);

onMounted(async () => {
  await Promise.allSettled([loadAdmins(), loadDetail()]);
  scrollToBottom();
  startPolling();
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onBeforeUnmount(() => {
  stopPolling();
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});
</script>

<style lang="scss" scoped>
.ticket-missing {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

.conversation-layout {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: var(--page-gap);
  align-items: start;
  min-height: 0;
  overflow: visible;

  @media (width <= 1100px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.conversation-card {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 268px);
  min-height: 420px;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    overflow: hidden;
  }
}

.card-headline {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;

  span {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  small {
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }
}

.message-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  padding: 4px 6px;
  overflow-y: auto;
}

.message-item {
  display: flex;
  width: fit-content;
  max-width: min(72%, 680px);

  &.is-staff {
    align-self: flex-end;
    justify-content: flex-end;
  }

  &.is-client {
    align-self: flex-start;
  }
}

.message-item__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;

  .is-staff & {
    align-items: flex-end;
  }
}

.message-meta {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);

  .is-staff & {
    justify-content: flex-end;
  }
}

.message-bubble {
  width: fit-content;
  max-width: 100%;
  padding: 10px 14px;
  line-height: 22px;
  color: var(--el-text-color-primary);
  overflow-wrap: break-word;
  white-space: pre-wrap;
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;

  .is-staff & {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-7);
    border-top-right-radius: 2px;
  }

  .is-client & {
    background: var(--el-bg-color);
    border-top-left-radius: 2px;
  }
}

.recalled-text {
  font-style: italic;
  color: var(--el-text-color-placeholder);
}

.quote-box {
  display: flex;
  gap: 4px;
  max-width: 320px;
  padding: 6px 8px;
  margin-bottom: 8px;
  overflow: hidden;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background: rgb(0 0 0 / 4%);
  border-left: 3px solid var(--el-color-primary);
  border-radius: 4px;

  span {
    flex: 0 0 auto;
    font-weight: 600;
  }

  strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 400;
    white-space: nowrap;
  }
}

.message-actions {
  display: flex;
  gap: 4px;
  margin-top: 2px;

  .is-staff & {
    justify-content: flex-end;
  }
}

.attachment-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.attachment-thumb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 74px;
  height: 74px;
  padding: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  cursor: pointer;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &.is-deleted {
    cursor: default;
    border-style: dashed;
  }
}

.reply-composer {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.composer-quote {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background: var(--el-color-primary-light-9);
  border-left: 3px solid var(--el-color-primary);
  border-radius: 6px;

  div {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  span {
    font-size: 12px;
    font-weight: 600;
    color: var(--el-color-primary);
  }

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    font-weight: 400;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }
}

.composer-actions {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
}

.composer-upload {
  display: flex;

  :deep(.el-upload) {
    display: flex;
  }

  /* 图标按钮：与发送同高，方形不占宽 */
  :deep(.el-button) {
    width: 34px;
    padding: 0;
  }
}

.closed-alert {
  flex: 0 0 auto;
}

.conversation-side {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: visible;
}

.upstream-delivery-tip {
  margin-bottom: 12px;
}

.upstream-delivery-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.upstream-delivery-actions {
  display: flex;
  gap: 4px;
  align-items: center;
}

.upstream-delivery-error {
  color: var(--el-color-danger);
  overflow-wrap: anywhere;
}

.assign-box {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
  margin-top: 12px;
}

.service-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;

  div {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    min-height: 62px;
    padding: 8px 12px;
    border-right: 1px solid var(--el-border-color-light);
    border-bottom: 1px solid var(--el-border-color-light);

    &:nth-child(2n) {
      border-right: 0;
    }

    &:nth-last-child(-n + 2) {
      border-bottom: 0;
    }
  }

  span {
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    color: var(--el-text-color-primary);
    white-space: nowrap;
  }
}

.copy-cell {
  padding: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font: inherit;
  font-weight: 600;
  color: var(--el-text-color-primary);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.service-specs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 12px;
}

.service-spec {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  padding: 6px 8px;
  background: var(--el-fill-color-lighter);
  border: 1px dashed var(--el-border-color-light);
  border-radius: 6px;

  span {
    flex: 0 0 auto;
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    font-weight: 500;
    text-align: right;
    white-space: nowrap;
  }
}

.delivery-log-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 120px;
}

.delivery-log-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;

  strong {
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  small {
    color: var(--el-text-color-placeholder);
  }
}

.delivery-log-meta {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  time {
    margin-left: auto;
    color: var(--el-text-color-placeholder);
  }
}

.preview-image {
  display: block;
  max-width: 100%;
  margin: 0 auto;
  border-radius: 6px;
}

@media (width <= 1200px) {
  .conversation-layout {
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }

  .conversation-side {
    overflow: visible;
  }
}

/* 页面级滚动：右栏内容长时整页往下滚，而不是挤在窄列里滚 */
.ticket-page {
  overflow-y: auto;
}

/* 摘要条 */
.ticket-summary {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px 28px;
  padding: 10px 16px;
  background: var(--content-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);
}

.ticket-summary__item {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;

  > span {
    color: var(--el-text-color-secondary);
  }

  strong {
    font-weight: 500;
    color: var(--el-text-color-primary);
  }
}

/* 右栏：一张卡 + 内部三段 */
.side-card {
  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 16px;
  }
}

.side-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.side-section + .side-section {
  padding-top: 14px;
  border-top: 1px solid var(--el-border-color-extra-light);
}

.side-section__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  letter-spacing: 0.04em;
}

.side-hint {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  white-space: nowrap;
}

/* 输入区：附件一行、输入框 + 发送一行 */
.composer-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.composer-input {
  width: 100%;
}

/* 动作行：附件按钮在最左、发送在最右，与输入框同宽 */
.composer-actions {
  display: flex;
  gap: 8px;
  align-items: center;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.composer-hint {
  margin-left: auto;
  font-size: 11px;
  color: var(--el-text-color-placeholder);
}

/* 已选图片：48 的缩略图，右上角小叉删除 */
.composer-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.composer-thumb {
  position: relative;
  width: 48px;
  height: 48px;
  overflow: hidden;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.composer-thumb__remove {
  position: absolute;
  top: 2px;
  right: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  color: #fff;
  cursor: pointer;
  background: rgb(0 0 0 / 55%);
  border: 0;
  border-radius: 50%;

  .el-icon {
    font-size: 11px;
  }
}
/* 右栏窄，长标签（上游工单号）不换行 */
.side-card :deep(.el-descriptions__label) {
  width: 92px;
  white-space: nowrap;
}
</style>
