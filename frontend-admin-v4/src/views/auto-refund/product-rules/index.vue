<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="搜索商品 ID / 商品名称 / 一级分组"
              clearable
              style="width: 240px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="配置状态">
            <el-select v-model="filters.status" style="width: 130px" @change="handleSearch">
              <el-option
                v-for="option in statusOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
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
          v-loading="loading"
          class="page-table"
          :data="rules"
          row-key="product_id"
          height="100%"
          border
        >
          <el-table-column label="商品 ID" min-width="90" fixed="left">
            <template #default="scope">
              <span class="cell-mono">{{ fieldValue(scope.row.product_id) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="商品名称" min-width="180" show-overflow-tooltip>
            <template #default="scope">
              <el-button
                link
                type="primary"
                @click="openEditor(scope.row as AutoRefundProductRule)"
              >
                {{ fieldValue(scope.row.product_name) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="一级分组" min-width="130" show-overflow-tooltip>
            <template #default="scope">{{ fieldValue(scope.row.group_name) }}</template>
          </el-table-column>
          <el-table-column label="退款类型" min-width="110">
            <template #default="scope">
              <el-tag type="primary" effect="light" size="small">
                {{ refundTypeLabel(scope.row.refund_type) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="退款规则" min-width="110">
            <template #default="scope">{{ refundRuleLabel(scope.row.refund_rule) }}</template>
          </el-table-column>
          <el-table-column label="退款要求" min-width="120">
            <template #default="scope">{{ requirementLabel(scope.row.requirement) }}</template>
          </el-table-column>
          <el-table-column label="时间窗口（小时）" min-width="130">
            <template #default="scope">
              {{ windowHoursText(scope.row as AutoRefundProductRule) }}
            </template>
          </el-table-column>
          <el-table-column label="状态" min-width="100" align="center">
            <template #default="scope">
              <StatusTag
                :status="productRuleStatusOf(scope.row as AutoRefundProductRule)"
                :map="PRODUCT_RULE_STATUS_MAP"
              />
            </template>
          </el-table-column>
          <el-table-column label="最后修改时间" min-width="165">
            <template #default="scope">
              <span class="cell-sub cell-nowrap">
                {{ scope.row.configured ? formatDateTime(scope.row.updated_at) : "-" }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" fixed="right" align="center">
            <template #default="scope">
              <el-button
                v-if="canManage"
                link
                type="primary"
                @click="openEditor(scope.row as AutoRefundProductRule)"
              >
                编辑
              </el-button>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无商品策略" :image-size="90" />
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

    <!-- 策略编辑器：分区 + 选项卡片（标题在上、说明在下），比原来「label 左对齐 + 说明右漂」好读 -->
    <el-drawer
      v-model="editor.visible"
      :size="drawerSize"
      :title="`退款策略 · ${fieldValue(editor.row?.product_name)}`"
      @closed="closeEditor"
    >
      <el-form ref="editorFormRef" :model="editor.form" :rules="editorRules" label-position="top">
        <div class="rule-target">{{ editorTargetText }}</div>

        <section class="form-section">
          <div class="form-section__title">退款类型</div>
          <el-radio-group v-model="editor.form.refund_type" class="rule-options">
            <el-radio
              v-for="option in refundTypeChoices"
              :key="option.value"
              :value="option.value"
              class="rule-option"
              :class="{ 'is-active': editor.form.refund_type === option.value }"
              border
            >
              <span class="rule-option__label">{{ option.label }}</span>
              <span class="rule-option__hint">{{ option.hint }}</span>
            </el-radio>
          </el-radio-group>
        </section>

        <section class="form-section">
          <div class="form-section__title">退款规则</div>
          <el-radio-group v-model="editor.form.refund_rule" class="rule-options">
            <el-radio
              v-for="option in refundRuleChoices"
              :key="option.value"
              :value="option.value"
              class="rule-option"
              :class="{ 'is-active': editor.form.refund_rule === option.value }"
              border
            >
              <span class="rule-option__label">{{ option.label }}</span>
              <span class="rule-option__hint">{{ option.hint }}</span>
            </el-radio>
          </el-radio-group>
        </section>

        <section class="form-section">
          <div class="form-section__title">退款要求</div>
          <el-radio-group v-model="editor.form.requirement" class="rule-options">
            <el-radio
              v-for="option in requirementChoices"
              :key="option.value"
              :value="option.value"
              class="rule-option"
              :class="{ 'is-active': editor.form.requirement === option.value }"
              border
            >
              <span class="rule-option__label">{{ option.label }}</span>
              <span class="rule-option__hint">{{ option.hint }}</span>
            </el-radio>
          </el-radio-group>
        </section>

        <!-- 只有「指定时间内」才需要小时数：联动由 requirement 决定，不自造一套开关 -->
        <section class="form-section">
          <div class="form-section__title">时间窗口</div>
          <div class="rule-window">
            <el-input-number
              v-model="editor.form.window_hours"
              :min="1"
              :step="1"
              :precision="0"
              :controls="false"
              :disabled="!windowHoursEditable"
              placeholder="例如 72"
              style="width: 160px"
            />
            <span class="rule-window__unit">小时</span>
          </div>
          <div v-if="windowHoursHint" class="rule-help">{{ windowHoursHint }}</div>
        </section>

        <section class="form-section form-section--switch">
          <div class="rule-switch">
            <div>
              <div class="rule-switch__title">启用</div>
              <div class="rule-help">关闭后该商品不参与自助退款，用户看不到它</div>
            </div>
            <el-switch v-model="editor.form.enabled" />
          </div>
        </section>
      </el-form>

      <template #footer>
        <div class="dialog-footer">
          <el-button @click="editor.visible = false">取消</el-button>
          <el-button type="primary" :loading="editor.saving" @click="submitEditor">保存</el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import type { Ref } from "vue";
import { useMediaQuery } from "@vueuse/core";
import type { FormInstance, FormRules } from "element-plus";
import {
  autoRefundApi,
  PRODUCT_RULE_STATUS_MAP,
  productRuleStatusOf,
  refundRuleLabel,
  refundRuleOptions,
  refundTypeLabel,
  refundTypeOptions,
  requirementLabel,
  requirementOptions,
  type AutoRefundProductRule,
  type AutoRefundProductRulePayload,
} from "@/api/autoRefund";
import { useListPage } from "@/composables/useListPage";
import { AdminPermissions } from "@/api/auth";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

/**
 * 退款商品策略（按商品复刻上游 AutoRefund 的 type / rules / request 三项配置）。
 * 查询走 `invoice.list`（能看账单就能看策略），保存走 `invoice.manage`——
 * 插件不能自注册权限码，所以不引入 `auto_refund.*`。
 */
interface EditorForm {
  refund_type: string;
  refund_rule: string;
  requirement: string;
  window_hours: number | undefined;
  enabled: boolean;
}

const isMobile = useMediaQuery("(max-width: 768px)");
const drawerSize = computed(() => (isMobile.value ? "100%" : "560px"));

const canManage = computed(() => hasPerm(AdminPermissions.INVOICE_MANAGE));

const filters = reactive({ keyword: "", status: "all" });

const statusOptions = [
  { value: "all", label: "全部" },
  { value: "configured", label: "已配置" },
  { value: "unconfigured", label: "未配置" },
];

const list = useListPage<AutoRefundProductRule>((params) =>
  autoRefundApi.productRules({
    page: Number(params.page),
    page_size: Number(params.page_size),
    ...(filters.keyword.trim() ? { keyword: filters.keyword.trim() } : {}),
    status: filters.status || "all",
  }),
);

// useListPage 的 rows 是内部规避深层解包的 { value } 形态，这里按 Ref 声明：
// 模板里才能按数组用（运行时就是同一个 ref 对象，不会多包一层）
const rules = list.rows as unknown as Ref<AutoRefundProductRule[]>;
const { total, loading, pagination, load, search } = list;

const refundTypeChoices = refundTypeOptions();
const refundRuleChoices = refundRuleOptions();
const requirementChoices = requirementOptions();

const editorFormRef = ref<FormInstance>();
const editor = reactive({
  visible: false,
  saving: false,
  row: null as AutoRefundProductRule | null,
  form: createForm(),
});

const windowHoursEditable = computed(() => editor.form.requirement === "within_hours");

const windowHoursHint = computed(() =>
  windowHoursEditable.value
    ? "开通后多少小时内可以申请退款，必须大于 0"
    : "只有「指定时间内」才需要填小时数",
);

const editorTargetText = computed(() => {
  const row = editor.row;
  if (!row) return "";
  // 商品没有一级分组时不要把 '-' 拼进句子
  const group = row.group_name ? ` · ${row.group_name}` : "";
  return `目标商品：${fieldValue(row.product_id)} · ${fieldValue(row.product_name)}${group}`;
});

/** 未配置的商品按后端建表默认值预填，省得运营每次从零选一遍 */
function createForm(): EditorForm {
  return {
    refund_type: "manual",
    refund_rule: "duration",
    requirement: "product_first",
    window_hours: undefined,
    enabled: true,
  };
}

const editorRules = computed<FormRules>(() => {
  // 只有「指定时间内」才校验小时数：其它要求下输入框是禁用态，校验它只会挡住保存
  if (!windowHoursEditable.value) return {};

  return {
    window_hours: [
      { required: true, message: "请填写时间窗口", trigger: "blur" },
      {
        validator: (_rule, value, callback) => {
          if (Number(value) > 0) callback();
          else callback(new Error("时间窗口必须大于 0"));
        },
        trigger: "blur",
      },
    ],
  };
});

/** 时间窗口只对「指定时间内」有意义：其它要求下窗口值不参与判定，显示 '-' 免得被误读 */
function windowHoursText(row: AutoRefundProductRule): string {
  if (row.requirement !== "within_hours") return "-";
  if (!row.window_hours) return "-";
  return String(row.window_hours);
}

function fetchList(): void {
  void load();
}

function handleSearch() {
  void search();
}

function handleReset() {
  filters.keyword = "";
  filters.status = "all";
  void search();
}

function openEditor(row: AutoRefundProductRule) {
  if (!canManage.value) {
    ElMessage.warning("没有商品策略的修改权限");
    return;
  }

  editor.row = row;
  editor.form = row.configured
    ? {
        refund_type: row.refund_type || "manual",
        refund_rule: row.refund_rule || "duration",
        requirement: row.requirement || "product_first",
        window_hours: row.window_hours ?? undefined,
        enabled: row.enabled,
      }
    : createForm();
  editor.visible = true;
  void nextTick(() => editorFormRef.value?.clearValidate());
}

function closeEditor() {
  editor.visible = false;
  editor.row = null;
}

async function submitEditor() {
  const row = editor.row;
  if (!row) return;
  if (!canManage.value) {
    ElMessage.warning("没有商品策略的修改权限");
    return;
  }

  const valid = await editorFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  const payload: AutoRefundProductRulePayload = {
    refund_type: editor.form.refund_type,
    refund_rule: editor.form.refund_rule,
    requirement: editor.form.requirement,
    // 非「指定时间内」一律写 0：窗口值只在 within_hours 下生效，留着旧数字会误导对账
    window_hours: windowHoursEditable.value ? Number(editor.form.window_hours ?? 0) : 0,
    enabled: editor.form.enabled,
  };

  editor.saving = true;
  try {
    await autoRefundApi.saveProductRule(row.product_id, payload);
    ElMessage.success("策略已保存");
    editor.visible = false;
    editor.row = null;
    await load();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    editor.saving = false;
  }
}

onMounted(() => {
  void load();
});
</script>

<style lang="scss" scoped>
.page-filter :deep(.el-form--inline) {
  flex-wrap: nowrap;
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

.rule-target {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
  background: var(--el-fill-color-lighter);
  border-radius: 8px;
}

.form-section + .form-section {
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--el-border-color-extra-light);
}

.form-section__title {
  margin-bottom: 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  letter-spacing: 0.04em;
}

.rule-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

/* 选项做成整行卡片：标题一行、说明一行，选中时主色描边 */
.rule-option {
  display: flex;
  width: 100%;
  height: auto;
  padding: 8px 12px;
  margin-right: 0;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 8px;
  transition:
    border-color 0.15s,
    background-color 0.15s;

  :deep(.el-radio__label) {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding-left: 8px;
    line-height: 1.5;
    white-space: normal;
  }

  &.is-active {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-7);
  }
}

.rule-option__label {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.rule-option__hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.rule-window {
  display: flex;
  gap: 8px;
  align-items: center;
}

.rule-window__unit {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.rule-help {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.rule-switch {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
}

.rule-switch__title {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.form-section--switch .rule-help {
  margin-top: 2px;
}
</style>
