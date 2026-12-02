<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <!-- 待审列表与费用设置同属「实名审核」：一个菜单入口 + 页内两页签 -->
      <el-tabs v-model="activePane" class="verify-tabs">
        <el-tab-pane label="实名审核" name="list">
          <div class="page-filter">
            <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
              <el-form-item label="关键词">
                <el-input
                  v-model="filters.keyword"
                  placeholder="输入关键字"
                  clearable
                  style="width: 240px"
                  @keyup.enter="handleSearch"
                  @clear="handleSearch"
                />
              </el-form-item>
              <el-form-item label="状态">
                <el-select
                  v-model="filters.quickStatus"
                  style="width: 130px"
                  @change="handleSearch"
                >
                  <el-option label="全部" value="all" />
                  <el-option label="待认证" value="pending" />
                  <el-option label="成功" value="success" />
                  <el-option label="失败" value="failed" />
                </el-select>
              </el-form-item>
              <el-form-item class="filter-right">
                <el-button type="primary" @click="handleSearch">搜索</el-button>
                <el-button @click="handleReset">重置</el-button>
              </el-form-item>
            </el-form>
          </div>

          <div class="page-table-wrapper">
            <el-table
              v-loading="list.loading.value"
              class="page-table"
              :data="list.rows.value"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="ID" width="80" fixed="left">
                <template #default="scope">{{ fieldValue(scope.row.id) }}</template>
              </el-table-column>
              <el-table-column label="姓名" min-width="130">
                <template #default="scope">{{ fieldValue(scope.row.display_name) }}</template>
              </el-table-column>
              <el-table-column label="实名认证名称" min-width="140">
                <template #default="scope">{{ fieldValue(scope.row.real_name) }}</template>
              </el-table-column>
              <el-table-column label="身份证号码" min-width="170">
                <template #default="scope">{{ fieldValue(scope.row.id_card_masked) }}</template>
              </el-table-column>
              <el-table-column label="认证方式" min-width="110">
                <template #default="scope">{{ methodLabel(scope.row) }}</template>
              </el-table-column>
              <el-table-column label="认证类型" min-width="110">
                <template #default="scope">
                  {{ fieldValue(scope.row.verification_type_label) }}
                </template>
              </el-table-column>
              <el-table-column label="状态/原因" min-width="200">
                <template #default="scope">
                  <div class="status-cell">
                    <StatusTag
                      :status="scope.row.verification_status"
                      :map="VERIFICATION_STATUS_MAP"
                    />
                    <span v-if="statusMessage(scope.row)" class="status-cell__reason">
                      {{ statusMessage(scope.row) }}
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="提交时间" width="180">
                <template #default="scope">{{ formatDateTime(scope.row.created_at) }}</template>
              </el-table-column>
              <el-table-column label="操作" width="250" fixed="right" align="center">
                <template #default="scope">
                  <el-button link type="primary" @click="openDetail(scope.row)">查看</el-button>
                  <el-button link type="primary" @click="openHistory(scope.row)">
                    历史记录
                  </el-button>
                  <el-button
                    v-if="canManageVerification"
                    link
                    type="primary"
                    @click="openEdit(scope.row)"
                  >
                    编辑
                  </el-button>
                  <el-button
                    v-if="canApprove(scope.row)"
                    link
                    type="success"
                    @click="handleApprove(scope.row)"
                  >
                    通过
                  </el-button>
                  <el-button
                    v-if="canReject(scope.row)"
                    link
                    type="danger"
                    :loading="actionLoadingId === scope.row.id"
                    @click="openReject(scope.row)"
                  >
                    驳回
                  </el-button>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="没有符合条件的实名记录" :image-size="90" />
              </template>
            </el-table>
          </div>

          <Pagination
            v-model:page="list.pagination.pageNum"
            v-model:limit="list.pagination.pageSize"
            :total="list.total.value"
            :page-sizes="[20, 50, 100]"
            class="page-pagination"
            @pagination="fetchList"
          />
        </el-tab-pane>

        <el-tab-pane label="实名管理" name="manage">
          <div class="manage-pane">
            <el-form
              ref="feeFormRef"
              :model="feeForm"
              :rules="feeRules"
              label-position="top"
              class="fee-form"
            >
              <el-form-item label="免费认证次数" prop="free_attempts">
                <el-input-number v-model="feeForm.free_attempts" :min="0" :max="10" />
                <p class="verification-help">每个用户可免费进行实名认证的次数。</p>
              </el-form-item>
              <el-form-item label="失败后再次认证费用" prop="retry_fee">
                <el-input-number v-model="feeForm.retry_fee" :min="0" :precision="2" :step="0.5" />
                <p class="verification-help">超过免费次数后，每次再次认证收取的费用。</p>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" :loading="feeLoading" @click="saveFeeSettings">
                  保存费用设置
                </el-button>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-drawer v-model="detailVisible" title="实名认证详情" size="560px" @close="closeDetail">
      <div v-loading="detailLoading">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="用户名称">
            {{ detailValue(detail.display_name) }}
          </el-descriptions-item>
          <el-descriptions-item label="真实姓名">
            {{ detailValue(detail.real_name) }}
          </el-descriptions-item>
          <el-descriptions-item label="认证方式">
            {{ detailValue(detail.verification_method_label || methodLabel(detail)) }}
          </el-descriptions-item>
          <el-descriptions-item label="认证类型">
            {{ detailValue(detail.verification_type_label) }}
          </el-descriptions-item>
          <el-descriptions-item label="证件类型">
            {{ detailValue(detail.document_type_label) }}
          </el-descriptions-item>
          <el-descriptions-item label="身份地区">
            {{ detailValue(detail.identity_region_label) }}
          </el-descriptions-item>
          <el-descriptions-item label="证件号码">
            {{ detailValue(detail.id_card || detail.id_card_masked) }}
          </el-descriptions-item>
          <el-descriptions-item label="接口单号">
            {{ detailValue(detail.verification_certify_id) }}
          </el-descriptions-item>
          <el-descriptions-item label="状态说明">
            {{ detailValue(detail.verification_message) }}
          </el-descriptions-item>
        </el-descriptions>

        <div v-if="detailImages.length" class="detail-images">
          <div class="detail-images__title">证件影像</div>
          <div class="detail-images__grid">
            <el-image
              v-for="image in detailImages"
              :key="image"
              :src="image"
              :preview-src-list="detailImages"
              fit="cover"
              class="detail-images__item"
              preview-teleported
            />
          </div>
        </div>
        <el-alert
          v-else-if="detailLoaded"
          class="detail-images__empty"
          type="info"
          :closable="false"
          show-icon
          title="后端未返回证件影像地址，无法预览"
        />
      </div>
      <template #footer>
        <el-button @click="closeDetail">返回</el-button>
      </template>
    </el-drawer>

    <el-drawer v-model="historyVisible" :title="historyTitle" size="620px" @close="closeHistory">
      <el-table v-loading="historyLoading" :data="historyList" row-key="id" border>
        <el-table-column label="真实姓名" min-width="130">
          <template #default="scope">{{ fieldValue(scope.row.real_name) }}</template>
        </el-table-column>
        <el-table-column label="身份证号码" min-width="170">
          <template #default="scope">{{ fieldValue(scope.row.id_card_masked) }}</template>
        </el-table-column>
        <el-table-column label="状态" min-width="130">
          <template #default="scope">
            <StatusTag :status="scope.row.verification_status" :map="VERIFICATION_STATUS_MAP" />
          </template>
        </el-table-column>
        <el-table-column label="提交时间" width="180">
          <template #default="scope">
            {{ formatDateTime(scope.row.submitted_at || scope.row.created_at) }}
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无历史记录" :image-size="80" />
        </template>
      </el-table>
      <template #footer>
        <el-button @click="closeHistory">返回</el-button>
      </template>
    </el-drawer>

    <el-dialog v-model="rejectVisible" title="驳回实名" width="460px" destroy-on-close>
      <p class="verification-help">请输入驳回原因，提交后会解除当前实名认证状态。</p>
      <el-input
        v-model="rejectReason"
        type="textarea"
        :rows="3"
        maxlength="255"
        show-word-limit
        placeholder="请输入驳回原因"
      />
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="Boolean(actionLoadingId)" @click="handleReject">
          确认驳回
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="editVisible" title="修改实名认证信息" width="520px" destroy-on-close>
      <div class="edit-subject">{{ editSubject }}</div>
      <el-form :model="editForm" label-position="top">
        <el-form-item label="实名状态">
          <el-select v-model="editForm.verification_status" style="width: 100%">
            <el-option
              v-for="item in verificationStatusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <p class="verification-help">
            标记为“已认证”时系统将同步把该用户视为已实名（is_verified=1），操作前请先确认资料真实有效。
          </p>
        </el-form-item>
        <el-form-item label="真实姓名">
          <el-input v-model="editForm.real_name" placeholder="留空则不修改" maxlength="50" />
          <p class="verification-help">
            仅用于人工修正/补录。当前值不在此回显，留空表示沿用原有姓名。
          </p>
        </el-form-item>
        <el-form-item label="证件号码">
          <el-input v-model="editForm.id_card" placeholder="留空则不修改" maxlength="24" />
          <p class="verification-help">仅用于人工修正/补录。留空表示沿用原有证件号码。</p>
        </el-form-item>
        <el-form-item label="状态说明">
          <el-input
            v-model="editForm.verification_message"
            type="textarea"
            :rows="2"
            maxlength="255"
            show-word-limit
            placeholder="填写状态说明，可留空"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="editSubmitting" @click="handleEditSubmit">
          保存修改
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import type { FormInstance, FormRules } from "element-plus";
import { useRoute } from "vue-router";
import { pluginsApi } from "@/api/system";
import {
  verificationApi,
  type VerificationListParams,
  type VerificationRecord,
  type VerificationUpdatePayload,
} from "@/api/verification";
import { VERIFICATION_STATUS_MAP } from "@/shared/statusConfig";
import { useListPage } from "@/composables/useListPage";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

type Pane = "list" | "manage";
/** 表格插槽给的是宽泛行类型；补上接口字段用于函数签名，避免模板里到处断言 */
type Row = Record<string, unknown>;

const route = useRoute();

/**
 * 「实名审核」一个菜单入口，待审列表与费用设置是页内两页签；
 * 旧地址 /admin/users/verification/manage 与 ?tab=manage 仍然落到「实名管理」。
 */
function resolveInitialPane(): Pane {
  if (route.path.endsWith("/manage")) return "manage";
  const tab = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab;
  return tab === "manage" ? "manage" : "list";
}

const activePane = ref<Pane>(resolveInitialPane());

/**
 * 权限码集中在此：AdminPermissions 尚未收录 verification.*，
 * 公共常量表不在本次可改范围，先在本页收口，避免字符串散落。
 */
const VERIFICATION_PERMISSION_MANAGE = "verification.unbind";
const canManageVerification = computed(() => hasPerm(VERIFICATION_PERMISSION_MANAGE));

const filters = reactive({
  keyword: "",
  quickStatus: "all" as "all" | "pending" | "success" | "failed",
});

/** v3 把四个快捷状态翻译成后端参数，success 还要带 is_verified=1 */
function filterParams(): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  const keyword = filters.keyword.trim();
  if (keyword) params.keyword = keyword;
  if (filters.quickStatus === "success") {
    params.verification_status = 2;
    params.is_verified = 1;
  } else if (filters.quickStatus === "pending") {
    params.verification_status = 1;
  } else if (filters.quickStatus === "failed") {
    params.verification_status = 3;
  }
  return params;
}

const list = useListPage<VerificationRecord>(
  (params) => verificationApi.list(params as unknown as VerificationListParams),
  { pageSize: 20, params: filterParams },
);

function fetchList(): void {
  void list.load();
}

function handleSearch(): void {
  void list.search();
}

function handleReset(): void {
  filters.keyword = "";
  filters.quickStatus = "all";
  void list.search();
}

// ── 实名配置（免费次数 / 重试费用） ──
const feeFormRef = ref<FormInstance>();
const feeLoading = ref(false);
const feeForm = reactive({ free_attempts: 0, retry_fee: 0 });
const feeRules: FormRules = {
  // 0 是合法值，不能用 required 直接判空
  free_attempts: [
    {
      validator: (_rule, value, callback) => {
        if (value === null || value === undefined || value === "")
          callback(new Error("请输入免费认证次数"));
        else callback();
      },
      trigger: "blur",
    },
  ],
  retry_fee: [
    {
      validator: (_rule, value, callback) => {
        if (value === null || value === undefined || value === "")
          callback(new Error("请输入再次认证费用"));
        else callback();
      },
      trigger: "blur",
    },
  ],
};

const summaryConfig = ref<Record<string, unknown>>({});

async function loadSummary(): Promise<void> {
  try {
    const response = await verificationApi.summary();
    const config = (response?.config || {}) as Record<string, unknown>;
    summaryConfig.value = config;
    feeForm.free_attempts = Number(config.free_attempts ?? 0);
    feeForm.retry_fee = Number(config.retry_fee ?? config.amount ?? 0);
  } catch {
    // 摘要只影响费用表单回显，失败时保留上次值，不阻塞实名列表
    summaryConfig.value = {};
  }
}

async function resolveVerificationPluginId(): Promise<number | string | null> {
  const summaryPluginId = Number(summaryConfig.value.plugin_id || 0);
  if (summaryPluginId > 0) return summaryPluginId;
  const response = await pluginsApi.list({ domain: "verification" });
  const plugin = (response.list || []).find((item) => item.is_enabled && item.id);
  return plugin?.id ?? null;
}

async function saveFeeSettings(): Promise<void> {
  const valid = await feeFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  feeLoading.value = true;
  try {
    const pluginId = await resolveVerificationPluginId();
    if (!pluginId) {
      ElMessage.error("请先在插件管理中安装并启用实名认证插件");
      return;
    }
    const detail = await pluginsApi.detail(pluginId);
    const retryFee = Math.max(0, Number(feeForm.retry_fee || 0));
    // 只覆盖费用三项，其余插件配置（密钥、业务码）原样带回，避免保存时被清空
    await pluginsApi.updateConfig(pluginId, {
      ...(detail.config || {}),
      free_times: Math.max(0, Number(feeForm.free_attempts || 0)),
      amount: retryFee,
      charge_enabled: retryFee > 0,
    });
    ElMessage.success("费用设置已保存");
    await loadSummary();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    feeLoading.value = false;
  }
}

// ── 列表展示 ──
const METHOD_LABELS: Record<string, string> = {
  FACE: "人脸识别",
  CERT_PHOTO: "证照认证",
  CERT_PHOTO_FACE: "证照+人脸",
  SMART_FACE: "快捷认证",
};

function hasVerificationRecord(row: Row): boolean {
  return (
    Number(row.verification_status || 0) > 0 ||
    Boolean(row.real_name) ||
    Boolean(row.id_card_masked)
  );
}

function methodLabel(row: Row): string {
  if (!hasVerificationRecord(row)) return "-";
  const label = String(row.verification_method_label || "").trim();
  if (label) return label;
  const bizCode = String(summaryConfig.value.verification_biz_code || "FACE");
  return METHOD_LABELS[bizCode] || METHOD_LABELS.FACE;
}

/** 后端偶尔把 "0" / "null" / "等待认证" 当状态说明下发，这些不是有效原因；成功态不展示备注 */
function statusMessage(row: Row): string {
  // v3 对「未提交(0)」也用 message 兜底文案，历史脏数据里常见
  if (![0, 3, 5].includes(Number(row.verification_status || 0))) return "";
  const message = String(row.verification_message || "").trim();
  if (!message || ["0", "1", "等待认证", "待认证"].includes(message)) return "";
  return message.toLowerCase() === "null" ? "" : message;
}

// ── 详情 / 历史 ──
const detailVisible = ref(false);
const detailLoading = ref(false);
const detailLoaded = ref(false);
const detail = ref<VerificationRecord>({ id: 0 });

const detailImages = computed<string[]>(() => {
  const row = detail.value;
  const candidates = [
    row.id_card_front_url,
    row.id_card_back_url,
    row.handheld_url,
    row.photo_url,
    ...(Array.isArray(row.verification_images) ? row.verification_images : []),
  ];
  return candidates.filter((item): item is string => typeof item === "string" && item.length > 0);
});

function detailValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "-";
  return String(value);
}

async function openDetail(row: Row): Promise<void> {
  detailVisible.value = true;
  detailLoading.value = true;
  detailLoaded.value = false;
  detail.value = { ...(row as VerificationRecord) };
  try {
    const result = await verificationApi.detail(row.id as string | number);
    detail.value = (result || row) as VerificationRecord;
    detailLoaded.value = true;
  } catch {
    // 失败时保留列表行数据，详情仍可读；不展示「无影像」提示，避免与加载失败混淆
  } finally {
    detailLoading.value = false;
  }
}

function closeDetail(): void {
  detailVisible.value = false;
  detailLoaded.value = false;
  detail.value = { id: 0 };
}

const historyVisible = ref(false);
const historyLoading = ref(false);
const historyTitle = ref("历史记录");
const historyList = ref<VerificationRecord[]>([]);

async function openHistory(row: Row): Promise<void> {
  historyVisible.value = true;
  historyLoading.value = true;
  historyTitle.value = row.display_name ? `历史记录(${row.display_name})` : "历史记录";
  historyList.value = [];
  try {
    const response = await verificationApi.history(row.id as string | number);
    if (response?.user_name) historyTitle.value = `历史记录(${response.user_name})`;
    // 后端历史为空时至少把当前记录作为一条展示，避免抽屉空白
    historyList.value = response?.list?.length ? response.list : [row as VerificationRecord];
  } catch {
    historyList.value = [row as VerificationRecord];
  } finally {
    historyLoading.value = false;
  }
}

function closeHistory(): void {
  historyVisible.value = false;
  historyList.value = [];
}

// ── 审核通过 / 驳回 ──
function canApprove(row: Row): boolean {
  const status = Number(row.verification_status || 0);
  return canManageVerification.value && (status === 1 || status === 4);
}

function canReject(row: Row): boolean {
  return canManageVerification.value && Number(row.verification_status || 0) === 2;
}

async function handleApprove(row: Row): Promise<void> {
  // 后端要求姓名与证件号齐全；是否齐全以服务端快照为准（列表可能脱敏），
  // 资料不全时接口会返回可读错误，再用「编辑」补录。
  try {
    await ElMessageBox.confirm(
      "确认通过该用户的实名认证吗？通过后该用户将被标记为已实名；若提示资料不全，请用「编辑」补录姓名与证件号。",
      "审核通过",
      { type: "warning", confirmButtonText: "确认通过", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  actionLoadingId.value = row.id as string | number;
  try {
    await verificationApi.update(row.id as string | number, { verification_status: 2 });
    ElMessage.success("已通过实名认证");
    await refreshAfterAction();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    actionLoadingId.value = null;
  }
}

const rejectVisible = ref(false);
const rejectRow = ref<VerificationRecord | null>(null);
const rejectReason = ref("");
const actionLoadingId = ref<string | number | null>(null);

function openReject(row: Row): void {
  rejectRow.value = row as VerificationRecord;
  rejectReason.value = "";
  rejectVisible.value = true;
}

async function handleReject(): Promise<void> {
  const row = rejectRow.value;
  if (!row) return;
  const reason = rejectReason.value.trim();
  if (!reason) {
    ElMessage.error("请输入驳回原因");
    return;
  }

  actionLoadingId.value = row.id;
  try {
    await verificationApi.unbind(row.id, { reject_reason: reason });
    ElMessage.success("操作成功");
    rejectVisible.value = false;
    // 驳回已经写入，刷新失败不能回退成「驳回失败」，否则会重复操作
    await refreshAfterAction();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    actionLoadingId.value = null;
  }
}

async function refreshAfterAction(): Promise<void> {
  try {
    await Promise.all([list.load(), loadSummary()]);
  } catch {
    ElMessage.warning("操作已成功，但列表刷新失败，请手动刷新查看");
  }
}

// ── 编辑实名信息 ──
const editVisible = ref(false);
const editSubmitting = ref(false);
const editRow = ref<VerificationRecord | null>(null);
const originalEditStatus = ref(0);
const originalEditMessage = ref("");
const editForm = reactive({
  verification_status: 2 as number,
  real_name: "",
  id_card: "",
  verification_message: "",
});
const verificationStatusOptions = [
  { value: 2, label: "已认证" },
  { value: 3, label: "认证失败" },
  { value: 5, label: "已驳回" },
  { value: 0, label: "未认证" },
];

const editSubject = computed(() => {
  const row = editRow.value;
  if (!row) return "";
  return row.display_name || row.email || row.real_name || `用户 #${row.id}`;
});

function openEdit(row: Row, approve = false): void {
  editRow.value = row as VerificationRecord;
  originalEditStatus.value = Number(row.verification_status || 0);
  originalEditMessage.value = String(row.verification_message || "").trim();
  editForm.verification_status = approve ? 2 : originalEditStatus.value;
  editForm.real_name = "";
  editForm.id_card = "";
  editForm.verification_message = "";
  editVisible.value = true;
}

async function handleEditSubmit(): Promise<void> {
  const row = editRow.value;
  if (!row) return;
  const realName = editForm.real_name.trim();
  const idCard = editForm.id_card.trim();
  const message = editForm.verification_message.trim();
  const status = Number(editForm.verification_status);

  // 姓名/证件号回显是脱敏值，原样提交会写坏数据
  if (/[*＊]/.test(`${realName}${idCard}`)) {
    ElMessage.error("姓名与证件号码中不能包含脱敏符号（*），请填写完整真实资料");
    return;
  }

  const payload: VerificationUpdatePayload = {};
  if (realName) payload.real_name = realName;
  if (idCard) payload.id_card = idCard;
  if (status !== originalEditStatus.value) payload.verification_status = status;
  if (message && message !== originalEditMessage.value) payload.verification_message = message;

  if (!Object.keys(payload).length) {
    ElMessage.warning("没有需要变更的实名认证信息，请先修改实名状态、姓名、证件号码或状态说明");
    return;
  }

  editSubmitting.value = true;
  try {
    await verificationApi.update(row.id, payload);
    ElMessage.success("实名认证信息已更新");
    editVisible.value = false;
    await refreshAfterAction();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    editSubmitting.value = false;
  }
}

onMounted(() => {
  void list.load();
  void loadSummary();
});
</script>

<style lang="scss" scoped>
// 页面主体是一个页签容器，筛选 / 表格 / 分页的撑满改由页签内容区负责
// 卡体只有一个子元素（页签），把原本的「三行 grid」收成一行，否则页签内容高 0
.page-content :deep(.el-card__body) {
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
}

.verify-tabs {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;

  :deep(.el-tabs__header) {
    flex-shrink: 0;
    margin-bottom: 12px;
  }

  :deep(.el-tabs__content) {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  :deep(.el-tab-pane) {
    display: flex;
    flex-direction: column;
    min-width: 0;
    height: 100%;
    min-height: 0;
  }

  :deep(.page-table-wrapper) {
    flex: 1 1 auto;
    min-width: 0;
  }

  /* Pagination 内部是 el-scrollbar，默认 height:100% 会把整列吃完，这里收回内容高度 */
  :deep(.page-pagination) {
    flex: 0 0 auto;
    height: auto;
  }
}

// 筛选条单行：搜索/重置顶到最右，与列表页口径一致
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

.status-cell {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.status-cell__reason {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.manage-pane {
  min-height: 0;
  overflow: auto;
}

.fee-form {
  max-width: 460px;
  padding-top: 4px;
}

.verification-help {
  width: 100%;
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--el-text-color-secondary);
}

.edit-subject {
  padding: 10px 12px;
  margin-bottom: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  background: var(--el-fill-color-light);
  border-radius: 4px;
}

.detail-images {
  margin-top: 16px;

  &__title {
    margin-bottom: 8px;
    font-weight: 600;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  &__item {
    width: 100%;
    height: 140px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 4px;
  }
}

.detail-images__empty {
  margin-top: 16px;
}
</style>
