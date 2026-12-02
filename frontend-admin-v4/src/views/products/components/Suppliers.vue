<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="名称 / 接口地址"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option label="启用" :value="1" />
              <el-option label="停用" :value="0" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
          <el-form-item class="filter-right">
            <el-button v-if="canManage" type="primary" @click="openSupplierDialog()">
              <el-icon><Plus /></el-icon>
              新增上游提供商
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div v-loading="loading" class="supplier-grid">
        <article v-for="row in suppliers" :key="row.id" class="supplier-card">
          <header class="supplier-card__head">
            <span class="supplier-card__logo">{{ cardInitial(row) }}</span>
            <div class="supplier-card__id">
              <div class="supplier-card__name-row">
                <strong class="supplier-card__name" :title="cardTitle(row)">
                  {{ cardTitle(row) }}
                </strong>
                <el-tag
                  v-if="cardStatus(row).label"
                  size="small"
                  round
                  :type="cardStatus(row).type"
                  effect="light"
                >
                  {{ cardStatus(row).label }}
                </el-tag>
              </div>
              <span class="supplier-card__type">{{ cardSubtitle(row) || "未设置接口类型" }}</span>
            </div>
          </header>

          <dl v-if="cardFields(row).length" class="supplier-card__fields">
            <div
              v-for="field in cardFields(row)"
              :key="field.key || field.label"
              class="supplier-card__field"
            >
              <dt>{{ field.label }}</dt>
              <dd :title="cardFieldValue(field)">{{ cardFieldValue(field) }}</dd>
            </div>
          </dl>
          <div v-else class="supplier-card__empty">
            <el-icon><InfoFilled /></el-icon>
            <span>{{ cardEmptyText(row) || "该接口插件未提供展示字段" }}</span>
          </div>

          <footer class="supplier-card__foot">
            <div class="supplier-card__primary">
              <el-button size="small" @click="openSupplierDialog(row)">
                {{ canManage ? "编辑" : "查看" }}
              </el-button>
              <el-button
                v-if="primaryCardAction(row)"
                size="small"
                type="primary"
                plain
                :loading="cardActionLoading === `${row.id}:${primaryCardAction(row)?.key}`"
                :disabled="primaryCardAction(row)?.disabled"
                @click="handlePrimaryCardAction(row)"
              >
                {{ primaryCardAction(row)?.label }}
              </el-button>
            </div>
            <el-dropdown
              v-if="cardMenuCommands(row).length"
              trigger="click"
              @command="(cmd: string) => handleCardCommand(cmd, row)"
            >
              <el-button size="small" text>
                更多
                <el-icon class="el-icon--right"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-for="item in cardMenuCommands(row)"
                    :key="item.key"
                    :command="item.key"
                    :disabled="item.disabled"
                    :divided="item.divided"
                    :class="{ 'is-danger': item.danger }"
                  >
                    {{ item.label }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </footer>
        </article>
        <el-empty
          v-if="!loading && !suppliers.length"
          description="还没有上游提供商"
          :image-size="90"
        />
      </div>

      <Pagination
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="fetchSuppliers"
      />
    </el-card>

    <!-- 供应商表单：接口 / 凭证 / 告警三组，长表单在弹窗内滚动 -->
    <el-dialog
      v-model="supplierDialogVisible"
      :title="editingSupplierId ? '编辑上游提供商' : '新增上游提供商'"
      width="560px"
      class="supplier-dialog"
      destroy-on-close
    >
      <el-form
        ref="supplierFormRef"
        :model="supplierForm"
        :rules="supplierRules"
        label-position="top"
        class="supplier-form"
        :disabled="!canManage"
      >
        <section class="form-section">
          <div class="form-section__title">接口</div>
          <el-form-item label="插件/接口类型" prop="provider_key">
            <div class="field-stack">
              <el-select
                v-model="supplierForm.provider_key"
                filterable
                style="width: 100%"
                @change="handleProviderChange"
              >
                <el-option
                  v-for="item in providerTypeOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
              <span v-if="formHelp" class="form-hint" :title="formHelp">{{ formHelp }}</span>
            </div>
          </el-form-item>
          <div class="form-grid">
            <el-form-item label="接口名称" prop="name">
              <el-input v-model="supplierForm.name" placeholder="例如：测试上游" />
            </el-form-item>
            <el-form-item label="状态">
              <el-radio-group v-model="supplierForm.status">
                <el-radio-button :value="1">启用</el-radio-button>
                <el-radio-button :value="0">停用</el-radio-button>
              </el-radio-group>
            </el-form-item>
          </div>
        </section>

        <section v-if="credentialFields.length" class="form-section">
          <div class="form-section__title">凭证</div>
          <div class="form-grid">
            <el-form-item
              v-for="field in credentialFields"
              :key="field.key"
              :label="field.label"
              :required="field.required"
              :class="{ 'is-full': isFullWidthField(field) }"
            >
              <el-select
                v-if="field.type === 'select'"
                v-model="credentialValues[field.key]"
                clearable
                filterable
                :placeholder="field.placeholder || `请选择${field.label}`"
                style="width: 100%"
              >
                <el-option
                  v-for="option in field.options || []"
                  :key="String(option.value)"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
              <el-switch
                v-else-if="field.type === 'switch' || field.type === 'boolean'"
                v-model="credentialValues[field.key]"
              />
              <el-input-number
                v-else-if="field.type === 'number'"
                v-model="credentialValues[field.key]"
                :controls="false"
                style="width: 100%"
                :placeholder="field.placeholder || `请输入${field.label}`"
              />
              <el-input
                v-else-if="field.type === 'textarea'"
                v-model="credentialValues[field.key]"
                type="textarea"
                :rows="3"
                :placeholder="field.placeholder || `请输入${field.label}`"
              />
              <el-input
                v-else
                v-model="credentialValues[field.key]"
                :type="field.secret ? 'password' : 'text'"
                :show-password="true"
                clearable
                :placeholder="secretPlaceholder(field)"
              />
              <div v-if="hasFieldExtra(field)" class="field-extra">
                <el-button
                  v-if="field.secret && existingSecrets[field.key] && canRevealSecret"
                  link
                  type="primary"
                  :loading="revealingKey === field.key"
                  @click="revealSecretValue(field)"
                >
                  显示已保存值
                </el-button>
                <span v-if="field.description" class="form-hint" :title="field.description">
                  {{ field.description }}
                </span>
              </div>
            </el-form-item>
          </div>
        </section>

        <section class="form-section">
          <div class="form-section__title">告警</div>
          <div class="form-grid">
            <el-form-item label="余额不足告警">
              <el-switch v-model="supplierForm.low_balance_alert_enabled" />
            </el-form-item>
            <el-form-item v-if="supplierForm.low_balance_alert_enabled" label="告警阈值（元）">
              <el-input-number
                v-model="supplierForm.low_balance_threshold"
                :min="0"
                :max="99999999"
                :precision="2"
                style="width: 100%"
              />
            </el-form-item>
          </div>
        </section>
      </el-form>
      <template #footer>
        <el-button @click="supplierDialogVisible = false">取消</el-button>
        <el-button v-if="canManage" type="primary" :loading="submitting" @click="submitSupplier">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- 批量对接上游商品：一个上游分组一个目标三级分类，逐行可见、可单独覆盖 -->
    <el-dialog
      v-model="batchDialogVisible"
      :title="`批量对接上游商品${batchSupplierName ? ` · ${batchSupplierName}` : ''}`"
      width="1040px"
      class="batch-dialog"
    >
      <div class="batch-settings">
        <el-form :inline="true">
          <el-form-item label="默认上架">
            <el-switch v-model="batchForm.default_status" :active-value="1" :inactive-value="0" />
          </el-form-item>
          <el-form-item label="默认自动开通">
            <el-switch
              v-model="batchForm.default_auto_setup"
              :active-value="1"
              :inactive-value="0"
            />
          </el-form-item>
          <el-form-item label="同步配置项">
            <el-switch
              v-model="batchForm.sync_config_options"
              :active-value="1"
              :inactive-value="0"
            />
          </el-form-item>
        </el-form>
        <el-button size="small" plain :loading="batchLoading" @click="loadBatchProducts">
          刷新上游商品
        </el-button>
      </div>

      <div class="batch-layout">
        <!-- 左：上游分组。上游商品天然按分组聚集，分组就是对接的最小单位 -->
        <aside class="batch-groups">
          <button
            v-for="item in batchGroupList"
            :key="item.key"
            type="button"
            class="batch-group"
            :class="{ 'is-active': batchActiveGroup === item.key }"
            @click="batchActiveGroup = item.key"
          >
            <span class="batch-group__name">{{ item.label }}</span>
            <span class="batch-group__count">{{ item.pending }}/{{ item.total }}</span>
            <span v-if="batchGroupTargets[item.key]" class="batch-group__dot" />
          </button>
        </aside>

        <section class="batch-main">
          <div class="batch-target">
            <span class="batch-target__label">目标三级分类</span>
            <el-cascader
              v-model="batchGroupTargetKey"
              :options="categoryTreeOptions"
              :props="categoryCascaderProps"
              filterable
              clearable
              placeholder="先选三级分类"
              style="width: 240px"
            />
            <el-button
              size="small"
              :disabled="!batchGroupTargetKey || batchActiveGroup === ALL_GROUPS"
              @click="applyTargetToGroup"
            >
              应用到当前分组
            </el-button>
            <el-button
              size="small"
              :disabled="!batchGroupTargetKey || !batchSelectedIds.length"
              @click="applyTargetToSelected"
            >
              应用到所选
            </el-button>
          </div>

          <div class="batch-toolbar">
            <span>
              共 {{ filteredProducts.length }} 个 · 未对接 {{ pendingInView }} 个 · 已选
              {{ batchSelectedIds.length }} 个 · 已指定分类 {{ assignedInView }} 个
            </span>
            <div>
              <el-button size="small" link :disabled="!pendingInView" @click="selectPending">
                选择当前未对接
              </el-button>
              <el-button
                size="small"
                link
                :disabled="!batchSelectedIds.length"
                @click="clearSelection"
              >
                清空
              </el-button>
            </div>
          </div>

          <el-table
            v-loading="batchLoading"
            :data="filteredProducts"
            row-key="id"
            height="340"
            border
            @selection-change="handleBatchSelection"
          >
            <el-table-column
              type="selection"
              width="46"
              :selectable="(row: unknown) => !asProduct(row).is_connected"
            />
            <el-table-column label="上游商品" min-width="230">
              <template #default="scope">
                <div class="cell-main__text">
                  <span>#{{ scope.row.id }} · {{ scope.row.name }}</span>
                  <span class="cell-main__sub">
                    {{ scope.row.group || scope.row.type_label || "-" }}
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="目标三级分类" min-width="260">
              <template #default="scope">
                <el-cascader
                  :model-value="rowTarget(asProduct(scope.row))"
                  :options="categoryTreeOptions"
                  :props="categoryCascaderProps"
                  filterable
                  clearable
                  size="small"
                  placeholder="未指定"
                  :disabled="scope.row.is_connected"
                  style="width: 100%"
                  @update:model-value="
                    (value: unknown) => setRowTarget(asProduct(scope.row), value)
                  "
                />
              </template>
            </el-table-column>
            <el-table-column label="状态" width="150" align="center">
              <template #default="scope">
                <el-tag v-if="scope.row.is_connected" size="small" type="success" effect="light">
                  已对接{{ scope.row.local_name ? `：${scope.row.local_name}` : "" }}
                </el-tag>
                <el-tag
                  v-else-if="rowTarget(asProduct(scope.row))"
                  size="small"
                  type="primary"
                  effect="plain"
                >
                  待对接
                </el-tag>
                <el-tag v-else size="small" type="warning" effect="plain">缺分类</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </div>

      <template #footer>
        <div class="batch-footer">
          <span class="batch-footer__hint">{{ batchReadyHint }}</span>
          <div>
            <el-button @click="batchDialogVisible = false">取消</el-button>
            <el-button
              type="primary"
              :loading="batchSubmitting"
              :disabled="!batchSelectedIds.length"
              @click="submitBatchConnect"
            >
              对接所选（{{ batchSelectedIds.length }}）
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import {
  ProductPermissions,
  productApi,
  supplierApi,
  type ProductCategoryRecord,
  type ProviderTypeRecord,
  type SupplierCardAction,
  type SupplierCardField,
  type SupplierFormField,
  type SupplierRecord,
} from "@/api/products";
import { hasPerm } from "@/utils/permission";

defineOptions({ name: "AdminSuppliers" });

interface BatchProduct {
  id: number;
  name: string;
  type_label: string;
  group: string;
  is_connected: boolean;
  local_name: string;
}

const canManage = computed(() => hasPerm(ProductPermissions.SUPPLIER_MANAGE));
const canSync = computed(() => hasPerm(ProductPermissions.SUPPLIER_SYNC));
const canBulkConnect = computed(() => hasPerm(ProductPermissions.PRODUCT_SYNC));

const loading = ref(false);
const suppliers = ref<SupplierRecord[]>([]);
const total = ref(0);
const pagination = reactive({ pageNum: 1, pageSize: 20 });
const actionLoading = ref<number | string | null>(null);
const cardActionLoading = ref<string | null>(null);

const filters = reactive({ keyword: "", status: "" as string | number });

const providerTypes = ref<ProviderTypeRecord[]>([]);
const supplierDialogVisible = ref(false);
const submitting = ref(false);
const editingSupplierId = ref<number | string>("");
const supplierFormRef = ref<FormInstance>();

const supplierForm = reactive({
  provider_key: "",
  name: "",
  status: 1,
  low_balance_threshold: 20 as number | null,
  low_balance_alert_enabled: true,
});

const credentialValues = reactive<Record<string, any>>({});
/** 已保存的密钥不回填明文；留空表示不修改，只有真的编辑过才提交 */
const revealingKey = ref("");
// v3 的 SUPPLIER_SECRET_REVEAL 权限位：只有能看密钥的角色才显示「显示已保存值」
// 必须用常量：手写 "supplier.secret.reveal" 与后端 supplier.secret_reveal 不相等，非超管永远看不到这个按钮
const canRevealSecret = computed(() => hasPerm(ProductPermissions.SUPPLIER_SECRET_REVEAL));

/** 回填明文后标记为用户已编辑，保存时才会提交这次的值 */
async function revealSecretValue(field: { key: string }): Promise<void> {
  if (!editingSupplierId.value) return;
  revealingKey.value = field.key;
  try {
    const result = await supplierApi.revealSecret(editingSupplierId.value, field.key);
    credentialValues[field.key] = String(result?.value ?? "");
    secretEdited[field.key] = true;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    revealingKey.value = "";
  }
}
const secretEdited = reactive<Record<string, boolean>>({});
const existingSecrets = reactive<Record<string, boolean>>({});

const supplierRules: FormRules = {
  provider_key: [{ required: true, message: "请选择接口类型", trigger: "change" }],
  name: [{ required: true, message: "请填写接口名称", trigger: "blur" }],
};

const FALLBACK_FIELDS: SupplierFormField[] = [
  {
    key: "api_url",
    label: "接口地址",
    type: "url",
    required: true,
    placeholder: "https://panel.example.com",
  },
  { key: "api_username", label: "接口账号", type: "text", required: true },
  { key: "api_key", label: "接口密钥", type: "password", required: true, secret: true },
];

const providerTypeOptions = computed(() =>
  providerTypes.value.map((item) => ({ ...item, label: item.label || item.value })),
);

const selectedProvider = computed(
  () => providerTypes.value.find((item) => item.value === supplierForm.provider_key) || null,
);

function normalizeFieldType(value: unknown): SupplierFormField["type"] {
  const text = String(value || "text").trim();
  const allowed = ["text", "url", "password", "select", "switch", "boolean", "number", "textarea"];
  return (allowed.includes(text) ? text : "text") as SupplierFormField["type"];
}

const credentialFields = computed<SupplierFormField[]>(() => {
  const schema = (selectedProvider.value?.supplier_form || {}) as Record<string, unknown>;
  const fields = Array.isArray(schema.fields) ? schema.fields : [];
  const normalized = (fields as Array<Record<string, unknown>>)
    .map((item) => {
      const key = String(item.key || "").trim();
      if (!key) return null;
      return {
        key,
        label: String(item.label || item.title || key),
        type: normalizeFieldType(item.type),
        required: Boolean(item.required),
        secret: Boolean(item.secret),
        placeholder: String(item.placeholder || ""),
        description: String(item.description || ""),
        options: Array.isArray(item.options)
          ? (item.options as Array<Record<string, unknown>>).map((option) => ({
              label: String(option.label ?? option.name ?? option.value ?? ""),
              value: (option.value ?? option.key ?? option.label ?? "") as
                string | number | boolean,
            }))
          : undefined,
      } as SupplierFormField;
    })
    .filter((item): item is SupplierFormField => !!item);
  return normalized.length ? normalized : FALLBACK_FIELDS;
});

/** url / 长文本 / 下拉占满整行，其余两列并排 */
function isFullWidthField(field: SupplierFormField) {
  const key = String(field.key || "").toLowerCase();
  if (field.type === "textarea" || field.type === "select") return true;
  if (field.secret || field.type === "password") return true;
  return key.includes("url") || key.includes("host");
}

function hasFieldExtra(field: SupplierFormField) {
  return Boolean(field.description) || Boolean(field.secret && existingSecrets[field.key]);
}
const formHelp = computed(() => {
  const schema = (selectedProvider.value?.supplier_form || {}) as Record<string, unknown>;
  return String(schema.help || "");
});

function cardRecord(row: SupplierRecord): Record<string, unknown> {
  return (row.card || {}) as Record<string, unknown>;
}

function cardTitle(row: SupplierRecord) {
  return String(cardRecord(row).title || row.name || "-");
}

function cardSubtitle(row: SupplierRecord) {
  return String(cardRecord(row).subtitle || "").trim();
}

function cardStatus(row: SupplierRecord) {
  const status = (cardRecord(row).status || {}) as Record<string, unknown>;
  const theme = String(status.theme || "info");
  const type = theme === "success" || theme === "warning" || theme === "danger" ? theme : "info";
  return {
    label: String(status.label || "").trim(),
    type: type as "success" | "warning" | "danger" | "info",
  };
}

function cardFields(row: SupplierRecord): SupplierCardField[] {
  const fields = cardRecord(row).fields;
  if (!Array.isArray(fields)) return [];
  return (fields as Array<Record<string, unknown>>)
    .map((field) => field as SupplierCardField)
    .filter((field) => String(field.label || "").trim());
}

function cardEmptyText(row: SupplierRecord) {
  const empty = String(cardRecord(row).empty_text || "").trim();
  return cardFields(row).length === 0 && empty ? empty : "";
}

function cardFieldValue(field: SupplierCardField) {
  const value = field.value;
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "是" : "否";
  return String(value);
}

/** 插件动作的权限门禁：批量对接需要 product.sync，其余需要 supplier.sync */
function canRunCardAction(action: SupplierCardAction) {
  if (!canSync.value) return false;
  if (
    String(action.request_action || "") === "server.supplier.bulk_connect" ||
    action.action === "supplier.batch_connect"
  ) {
    return canBulkConnect.value;
  }
  return true;
}

function cardActions(row: SupplierRecord) {
  const actions = cardRecord(row).actions;
  if (!canSync.value || !Array.isArray(actions)) return [];
  return (actions as Array<Record<string, unknown>>)
    .map((item) => ({
      key: String(item.key || ""),
      label: String(item.label || ""),
      action: String(item.action || ""),
      request_action: String(item.request_action || ""),
      theme: String(item.theme || ""),
      disabled: Boolean(item.disabled),
      disabled_reason: String(item.disabled_reason || ""),
    }))
    .filter(
      (action) => action.key && action.label && canRunCardAction(action as SupplierCardAction),
    );
}

/** 卡片左上角的首字标识：没有 logo 字段时用它撑起视觉锚点 */
function cardInitial(row: SupplierRecord) {
  const name = cardTitle(row).trim();
  return name ? name.slice(0, 1).toUpperCase() : "?";
}

/** 第一个插件动作做成卡片主按钮，其余收进「更多」 */
function primaryCardAction(row: SupplierRecord) {
  return cardActions(row)[0] || null;
}

function handlePrimaryCardAction(row: SupplierRecord) {
  const action = primaryCardAction(row);
  if (action) void handleCardAction(row, action);
}

interface CardMenuCommand {
  key: string;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  divided?: boolean;
}

function cardMenuCommands(row: SupplierRecord): CardMenuCommand[] {
  const list: CardMenuCommand[] = [];
  cardActions(row)
    .slice(1)
    .forEach((action) => {
      list.push({ key: `action:${action.key}`, label: action.label, disabled: action.disabled });
    });
  if (canManage.value) {
    list.push({
      key: "toggle",
      label: Number(row.status) === 1 ? "停用" : "启用",
      divided: list.length > 0,
    });
    list.push({ key: "delete", label: "删除", danger: true });
  }
  return list;
}

function handleCardCommand(key: string, row: SupplierRecord) {
  if (key === "toggle") {
    void toggleSupplier(row);
    return;
  }
  if (key === "delete") {
    void deleteSupplier(row);
    return;
  }
  if (key.startsWith("action:")) {
    const target = cardActions(row).find((item) => item.key === key.slice("action:".length));
    if (target) void handleCardAction(row, target);
  }
}
async function loadProviderTypes() {
  try {
    providerTypes.value = await supplierApi.providerTypes();
  } catch {
    providerTypes.value = [];
  }
}

async function fetchSuppliers() {
  loading.value = true;
  try {
    const response = await supplierApi.list({
      page: pagination.pageNum,
      page_size: pagination.pageSize,
      ...(filters.keyword ? { keyword: filters.keyword.trim() } : {}),
      ...(filters.status !== "" ? { status: filters.status } : {}),
    });
    suppliers.value = (response?.list || []) as SupplierRecord[];
    total.value = Number(response?.total || 0);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.pageNum = 1;
  void fetchSuppliers();
}

function handleReset() {
  filters.keyword = "";
  filters.status = "";
  pagination.pageNum = 1;
  void fetchSuppliers();
}

function resetCredentials(source: SupplierRecord | null) {
  Object.keys(credentialValues).forEach((key) => delete credentialValues[key]);
  Object.keys(secretEdited).forEach((key) => delete secretEdited[key]);
  Object.keys(existingSecrets).forEach((key) => delete existingSecrets[key]);

  credentialFields.value.forEach((field) => {
    secretEdited[field.key] = false;
    const existing = Boolean(
      field.secret &&
      (source?.has_api_key ||
        source?.has_api_url ||
        source?.has_provider_secret_values?.[field.key] ||
        source?.upstream_binding?.has_secret_values?.[field.key]),
    );
    existingSecrets[field.key] = existing;

    if (field.key === "api_url") credentialValues[field.key] = String(source?.api_url || "");
    else if (field.key === "api_username")
      credentialValues[field.key] = String(source?.api_username || "");
    else if (field.key === "api_key") credentialValues[field.key] = "";
    else {
      const configValue = (source?.provider_config || {})[field.key];
      credentialValues[field.key] = (configValue as string | number | boolean | null) ?? "";
    }
  });
}

function secretPlaceholder(field: SupplierFormField) {
  if (field.secret && existingSecrets[field.key]) return "已配置，留空表示不修改";
  return field.placeholder || `请输入${field.label}`;
}

async function openSupplierDialog(row?: SupplierRecord) {
  if (!providerTypeOptions.value.length) await loadProviderTypes();
  let detail: SupplierRecord | null = row || null;
  if (row?.id) {
    try {
      detail = await supplierApi.detail(row.id);
    } catch {
      detail = row;
    }
  }

  editingSupplierId.value = detail?.id || "";
  const binding = (detail?.upstream_binding || {}) as Record<string, unknown>;
  const balance = (detail?.balance_setting || {}) as Record<string, unknown>;
  Object.assign(supplierForm, {
    provider_key: String(
      binding.provider_key || detail?.provider_key || providerTypeOptions.value[0]?.value || "",
    ),
    name: String(detail?.name || ""),
    status: Number(detail?.status ?? 1),
    low_balance_threshold:
      balance.low_balance_threshold === undefined || balance.low_balance_threshold === null
        ? 20
        : Number(balance.low_balance_threshold),
    low_balance_alert_enabled:
      balance.low_balance_alert_enabled === undefined
        ? true
        : Boolean(balance.low_balance_alert_enabled),
  });
  resetCredentials(detail);
  supplierDialogVisible.value = true;
}

function handleProviderChange() {
  // 换插件后字段集合变了，已填的凭证必须清掉，否则会把上一个插件的字段提交上去
  resetCredentials(null);
}

function validateCredentials() {
  for (const field of credentialFields.value) {
    if (!field.required) continue;
    const value = credentialValues[field.key];
    if (existingSecrets[field.key] && !secretEdited[field.key]) continue;
    if (String(value ?? "").trim() === "") return `请填写${field.label}`;
  }
  return "";
}

function buildPayload() {
  const providerConfig: Record<string, unknown> = {};
  const payload = {
    name: supplierForm.name,
    status: Number(supplierForm.status),
    api_url: "" as unknown,
    api_username: "" as unknown,
    api_key: "" as unknown,
    provider_config: providerConfig,
    upstream_binding: {
      provider_key: supplierForm.provider_key,
      base_url: "" as unknown,
      account_name: "" as unknown,
    },
    low_balance_threshold:
      supplierForm.low_balance_threshold === null
        ? undefined
        : Number(supplierForm.low_balance_threshold),
    low_balance_alert_enabled: Boolean(supplierForm.low_balance_alert_enabled),
  };

  credentialFields.value.forEach((field) => {
    const value =
      field.secret && existingSecrets[field.key] && !secretEdited[field.key]
        ? ""
        : credentialValues[field.key];
    if (field.key === "api_url") {
      payload.api_url = value;
      payload.upstream_binding.base_url = value;
      return;
    }
    if (field.key === "api_username") {
      payload.api_username = value;
      payload.upstream_binding.account_name = value;
      return;
    }
    if (field.key === "api_key") {
      payload.api_key = value;
      return;
    }
    providerConfig[field.key] = value;
  });

  return payload;
}

async function submitSupplier() {
  if (!canManage.value) {
    ElMessage.warning("没有上游提供商管理权限");
    return;
  }
  const valid = await supplierFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  const credentialError = validateCredentials();
  if (credentialError) {
    ElMessage.warning(credentialError);
    return;
  }

  submitting.value = true;
  try {
    const payload = buildPayload();
    if (editingSupplierId.value) {
      await supplierApi.update(editingSupplierId.value, payload);
      ElMessage.success("上游提供商已更新");
    } else {
      await supplierApi.create(payload);
      ElMessage.success("上游提供商已创建");
    }
    supplierDialogVisible.value = false;
    await fetchSuppliers();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

async function toggleSupplier(row: SupplierRecord) {
  if (!canManage.value) return;
  actionLoading.value = row.id;
  try {
    await supplierApi.toggleStatus(row.id, Number(row.status) !== 1);
    ElMessage.success("状态已更新");
    await fetchSuppliers();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    actionLoading.value = null;
  }
}

async function deleteSupplier(row: SupplierRecord) {
  if (!canManage.value) return;
  await ElMessageBox.confirm(
    `确认删除上游提供商「${row.name || row.id}」？已绑定的商品会失去接口绑定。`,
    "删除上游提供商",
    {
      type: "warning",
      confirmButtonText: "删除",
      cancelButtonText: "取消",
    },
  );
  actionLoading.value = row.id;
  try {
    await supplierApi.delete(row.id);
    ElMessage.success("上游提供商已删除");
    await fetchSuppliers();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    actionLoading.value = null;
  }
}

async function handleCardAction(row: SupplierRecord, action: SupplierCardAction) {
  if (!canRunCardAction(action)) {
    ElMessage.warning("没有该插件动作的权限");
    return;
  }
  if (action.disabled) {
    ElMessage.warning(action.disabled_reason || "该动作当前不可用");
    return;
  }
  if (action.action === "supplier.batch_connect") {
    openBatchDialog(row, action);
    return;
  }
  if (!action.request_action) {
    ElMessage.warning("该动作未提供可调用的接口");
    return;
  }

  cardActionLoading.value = `${row.id}:${action.key}`;
  try {
    const result = await supplierApi.executeAction(row.id, action.request_action);
    const card = result?.card as Record<string, unknown> | undefined;
    if (card) {
      const index = suppliers.value.findIndex((item) => String(item.id) === String(row.id));
      if (index >= 0)
        suppliers.value[index] = {
          ...suppliers.value[index],
          card: card as SupplierRecord["card"],
        };
    }
    ElMessage.success("动作已执行");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    cardActionLoading.value = null;
  }
}

/* ===== 批量对接 ===== */
/** 左侧分组列表里「全部」那一项的 key */
const ALL_GROUPS = "__all__";

const batchDialogVisible = ref(false);
const batchLoading = ref(false);
const batchSubmitting = ref(false);
const batchSupplierId = ref<number | string>("");
const batchSupplierName = ref("");
const batchAction = ref<SupplierCardAction | null>(null);
const batchProducts = ref<BatchProduct[]>([]);
const batchSelectedIds = ref<number[]>([]);
const batchActiveGroup = ref(ALL_GROUPS);
/** 分组级目标分类：上游分组 → 三级分类 key */
const batchGroupTargets = ref<Record<string, string>>({});
/** 行级覆盖：个别商品可以不跟随分组 */
const batchRowTargets = ref<Record<number, string>>({});
/** 顶部选择器当前值，点「应用」后才落到分组/所选行上 */
const batchGroupTargetKey = ref("");
const batchForm = reactive({ default_status: 1, default_auto_setup: 1, sync_config_options: 1 });

const categoryTreeOptions = ref<Array<Record<string, unknown>>>([]);
/** 级联配置：emitPath=false 只回传三级自己的 key；级联默认只允许选叶子，一级/二级天然不可选 */
const categoryCascaderProps = {
  value: "key",
  label: "label",
  children: "children",
  emitPath: false,
};

/**
 * 级联选出来的 key（`3:<三级ID>`）→ 对接接口需要的一整条分组信息。
 *
 * 后端 server.supplier.bulk_connect 按 first_product_group_code 校验商品种类（白名单是
 * ProductType::allowedValues），只传 third_product_group_id 会被判「请选择有效的商品种类」；
 * 级联用 emitPath:false 只回叶子 key，所以祖先信息得在遍历树时自己记下来。
 */
type CategoryTarget = {
  firstId: number;
  firstCode: string;
  secondId: number;
  secondName: string;
  thirdId: number;
  thirdName: string;
};
const categoryTargets = new Map<string, CategoryTarget>();

function groupLevel(node: ProductCategoryRecord): number {
  const explicit = Number(node.effective_product_group_level || 0);
  if ([1, 2, 3].includes(explicit)) return explicit;
  if (Number(node.third_product_group_id || 0) > 0) return 3;
  if (Number(node.second_product_group_id || 0) > 0) return 2;
  return 1;
}

function groupEffectiveId(node: ProductCategoryRecord): number {
  const level = groupLevel(node);
  if (level === 3) return Number(node.third_product_group_id || node.id || 0);
  if (level === 2) return Number(node.second_product_group_id || node.id || 0);
  return Number(node.first_product_group_id || node.id || 0);
}

/**
 * 三级分类树：只有三级可选。
 * 旧版把所有三级分类塞进一个「全部三级分类」节点下，且取的是一级节点、结果永远是空列表——
 * 用户选不到具体分类，对接只能落到后端默认分类，这就是「挂到未知三级分类」的由来。
 */
async function loadCategoryTree() {
  try {
    const response = await productApi.categories();
    categoryTargets.clear();
    const decorate = (nodes: ProductCategoryRecord[]): Array<Record<string, unknown>> =>
      nodes.map((node) => {
        const level = groupLevel(node);
        const children = Array.isArray(node.children) ? decorate(node.children) : [];
        const key = `${level}:${groupEffectiveId(node)}`;
        categoryTargets.set(key, {
          firstId: Number(node.first_product_group_id || 0),
          firstCode: String(node.first_product_group_code || "").trim(),
          secondId: Number(node.second_product_group_id || 0),
          secondName: String(node.second_product_group_name || "").trim(),
          thirdId: Number(node.third_product_group_id || (level === 3 ? node.id : 0) || 0),
          thirdName: String(node.third_product_group_name || (level === 3 ? node.name : "")).trim(),
        });
        return {
          key,
          label: String(node.name || node.label || `分类 #${node.id}`),
          children,
        };
      });
    categoryTreeOptions.value = decorate(response.tree || []);
  } catch {
    categoryTreeOptions.value = [];
  }
}

function groupKeyOf(row: BatchProduct): string {
  return (row.group || row.type_label || "").trim() || "未分组";
}

const pendingProducts = computed(() => batchProducts.value.filter((item) => !item.is_connected));

/** 左侧分组：数量 + 未对接数 + 是否已指定分类 */
const batchGroupList = computed(() => {
  const map = new Map<string, { key: string; label: string; total: number; pending: number }>();
  for (const row of batchProducts.value) {
    const key = groupKeyOf(row);
    const item = map.get(key) || { key, label: key, total: 0, pending: 0 };
    item.total += 1;
    if (!row.is_connected) item.pending += 1;
    map.set(key, item);
  }
  const groups = [...map.values()].sort(
    (a, b) => b.pending - a.pending || a.label.localeCompare(b.label),
  );
  return [
    {
      key: ALL_GROUPS,
      label: "全部分组",
      total: batchProducts.value.length,
      pending: pendingProducts.value.length,
    },
    ...groups,
  ];
});

const filteredProducts = computed(() => {
  if (batchActiveGroup.value === ALL_GROUPS) return batchProducts.value;
  return batchProducts.value.filter((item) => groupKeyOf(item) === batchActiveGroup.value);
});

const pendingInView = computed(
  () => filteredProducts.value.filter((item) => !item.is_connected).length,
);
const assignedInView = computed(
  () => filteredProducts.value.filter((item) => !item.is_connected && rowTarget(item)).length,
);

/** el-table 的 row 在类型层是 DefaultRow，收口一次断言 */
function asProduct(row: unknown) {
  return row as BatchProduct;
}

/** 行生效分类：行级覆盖 > 分组默认 */
function rowTarget(row: BatchProduct): string {
  return batchRowTargets.value[row.id] || batchGroupTargets.value[groupKeyOf(row)] || "";
}

function setRowTarget(row: BatchProduct, value: unknown) {
  const key = String(value || "");
  if (key && !key.startsWith("3:")) {
    ElMessage.warning("只能选到三级分类");
    return;
  }
  const next = { ...batchRowTargets.value };
  if (key) next[row.id] = key;
  else delete next[row.id];
  batchRowTargets.value = next;
}

function handleBatchSelection(rows: BatchProduct[]) {
  batchSelectedIds.value = rows.map((row) => row.id);
}

function clearSelection() {
  batchSelectedIds.value = [];
}

function selectPending() {
  batchSelectedIds.value = filteredProducts.value
    .filter((item) => !item.is_connected)
    .map((item) => item.id);
}

/** 把顶部选择器里的分类应用到当前分组（分组下每行都跟随） */
function applyTargetToGroup() {
  const key = batchGroupTargetKey.value;
  if (!key) return;
  if (!key.startsWith("3:")) {
    ElMessage.warning("只能选到三级分类");
    return;
  }
  if (batchActiveGroup.value === ALL_GROUPS) {
    const next: Record<string, string> = {};
    for (const item of batchGroupList.value) {
      if (item.key !== ALL_GROUPS) next[item.key] = key;
    }
    batchGroupTargets.value = next;
    ElMessage.success(`已为 ${Object.keys(next).length} 个分组指定同一分类`);
    return;
  }
  batchGroupTargets.value = { ...batchGroupTargets.value, [batchActiveGroup.value]: key };
  ElMessage.success("已应用到当前分组");
}

/** 把顶部选择器里的分类写到已勾选的行上（优先级高于分组） */
function applyTargetToSelected() {
  const key = batchGroupTargetKey.value;
  if (!key || !batchSelectedIds.value.length) return;
  if (!key.startsWith("3:")) {
    ElMessage.warning("只能选到三级分类");
    return;
  }
  const next = { ...batchRowTargets.value };
  for (const id of batchSelectedIds.value) next[id] = key;
  batchRowTargets.value = next;
  ElMessage.success(`已为 ${batchSelectedIds.value.length} 个商品指定分类`);
}

const batchReadyHint = computed(() => {
  if (!batchSelectedIds.value.length) return "选择上游商品后开始对接";
  const selected = batchProducts.value.filter((item) => batchSelectedIds.value.includes(item.id));
  const missing = selected.filter((item) => !rowTarget(item)).length;
  if (missing) return `还有 ${missing} 个所选商品没有目标分类`;
  const groups = new Set(selected.map((item) => rowTarget(item)));
  return `将按 ${groups.size} 个三级分类分批对接`;
});

async function openBatchDialog(row: SupplierRecord, action: SupplierCardAction) {
  batchSupplierId.value = row.id;
  batchSupplierName.value = String(row.name || "");
  batchAction.value = action;
  batchSelectedIds.value = [];
  batchActiveGroup.value = ALL_GROUPS;
  batchGroupTargets.value = {};
  batchRowTargets.value = {};
  batchGroupTargetKey.value = "";
  Object.assign(batchForm, { default_status: 1, default_auto_setup: 1, sync_config_options: 1 });
  batchDialogVisible.value = true;
  await Promise.all([loadCategoryTree(), loadBatchProducts()]);
}

async function loadBatchProducts() {
  if (!batchSupplierId.value) return;
  batchLoading.value = true;
  try {
    const response = await supplierApi.products(batchSupplierId.value);
    const record = (response || {}) as Record<string, unknown>;
    const list = Array.isArray(record.products)
      ? record.products
      : Array.isArray(record.list)
        ? record.list
        : Array.isArray(response)
          ? response
          : [];
    batchProducts.value = (list as Array<Record<string, unknown>>)
      .map((item) => ({
        id: Number(item.id || item.product_id || 0),
        name: String(item.name || item.product_name || "-"),
        type_label: String(item.type_label || item.type_name || ""),
        group: String(item.remote_group_name || item.group_name || ""),
        is_connected: Boolean(item.is_connected ?? item.is_bound),
        local_name: String(item.local_product_name || item.connected_display_name || ""),
      }))
      .filter((item) => item.id > 0);
  } catch {
    batchProducts.value = [];
  } finally {
    batchLoading.value = false;
  }
}

/**
 * 提交：按「生效分类」把所选商品切成若干批。
 * 后端一次只接受一个 third_product_group_id，所以这里分批调用、汇总结果，
 * 而不是像旧版那样一个分类打天下（那正是「挂到未知分类」的来源）。
 */
async function submitBatchConnect() {
  if (!batchSupplierId.value || !batchAction.value?.request_action) return;
  const selected = batchProducts.value.filter(
    (item) => batchSelectedIds.value.includes(item.id) && !item.is_connected,
  );
  if (!selected.length) {
    ElMessage.warning("请选择要对接的上游商品");
    return;
  }
  const missing = selected.filter((item) => !rowTarget(item)).length;
  if (missing) {
    ElMessage.warning(`有 ${missing} 个所选商品没有目标分类，先把分类指定好`);
    return;
  }

  const buckets = new Map<string, number[]>();
  for (const item of selected) {
    const key = rowTarget(item);
    const list = buckets.get(key) || [];
    list.push(item.id);
    buckets.set(key, list);
  }

  batchSubmitting.value = true;
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  try {
    for (const [key, productIds] of buckets) {
      const target = categoryTargets.get(key);
      const thirdId = Number(key.split(":")[1] || 0);
      if (!thirdId || !target || !target.firstCode) {
        failed += productIds.length;
        continue;
      }
      try {
        const result = await supplierApi.executeAction(
          batchSupplierId.value,
          batchAction.value.request_action,
          {
            // 一级/二级不传，后端会挂到「默认分组」下，商品就会跑到未知分类
            first_product_group_code: target.firstCode,
            first_product_group_id: target.firstId || null,
            second_product_group_id: target.secondId || null,
            second_product_group_name: target.secondName || null,
            third_product_group_id: thirdId,
            third_product_group_name: target.thirdName || null,
            product_ids: productIds,
            default_status: Number(batchForm.default_status || 0),
            default_auto_setup: Number(batchForm.default_auto_setup || 0),
            sync_config_options: Number(batchForm.sync_config_options || 0),
          },
        );
        created += Number(result?.created_count || 0);
        updated += Number(result?.updated_count || 0);
        skipped += Number(result?.skipped_count || 0);
      } catch {
        failed += productIds.length;
      }
    }
    const summary = `已对接：新增 ${created}、更新 ${updated}、跳过 ${skipped}${failed ? `、失败 ${failed}` : ""}`;
    if (failed) ElMessage.warning(summary);
    else ElMessage.success(summary);
    // 失败时保留选择与目标分类，用户改完直接重试，不必从头再勾一遍
    if (!failed) {
      batchSelectedIds.value = [];
      batchRowTargets.value = {};
    }
    await Promise.all([loadBatchProducts(), fetchSuppliers()]);
  } finally {
    batchSubmitting.value = false;
  }
}

onMounted(async () => {
  await Promise.all([loadProviderTypes(), fetchSuppliers()]);
});
</script>

<style lang="scss" scoped>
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

.supplier-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 0;
  overflow-y: auto;
}

.supplier-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px 12px;
  background: var(--content-bg);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;

  &:hover {
    border-color: var(--el-color-primary-light-7);
    box-shadow: 0 4px 14px rgb(15 23 42 / 6%);
  }
}

.supplier-card__head {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
}

.supplier-card__logo {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  font-size: 15px;
  font-weight: 700;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-color-primary) 10%, var(--content-bg));
  border-radius: 9px;
}

.supplier-card__id {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.supplier-card__name-row {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.supplier-card__name {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.supplier-card__type {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.supplier-card__fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
  padding: 12px 0 0;
  margin: 0;
  border-top: 1px solid var(--el-border-color-extra-light);
}

.supplier-card__field {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.supplier-card__field dt {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.supplier-card__field dd {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.supplier-card__empty {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 14px 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-lighter);
  border-radius: 8px;
}

.supplier-card__foot {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  margin-top: auto;
  border-top: 1px solid var(--el-border-color-extra-light);
}

.supplier-card__primary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;

  .el-button + .el-button {
    margin-left: 0;
  }
}
.form-help {
  padding: 8px 10px;
  margin: 0 0 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-lighter);
  border-radius: 4px;
}

.field-tip {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.field-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.batch-settings {
  margin-bottom: 8px;
}

.batch-target {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 8px;
}

.batch-target span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.batch-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.batch-table {
  height: 320px;
}

.cell-muted {
  color: var(--el-text-color-placeholder);
}

.batch-dialog .batch-settings {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.batch-layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 12px;
  min-height: 380px;
}

.batch-groups {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 420px;
  padding-right: 4px;
  overflow-y: auto;
}

.batch-group {
  position: relative;
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  font-size: 13px;
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.is-active {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-7);
  }
}

.batch-group__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.batch-group__count {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.batch-group__dot {
  position: absolute;
  top: 8px;
  right: 6px;
  width: 5px;
  height: 5px;
  background: var(--el-color-success);
  border-radius: 50%;
}

.batch-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.batch-target__label {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.batch-footer {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.batch-footer__hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.form-section + .form-section {
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--el-border-color-extra-light);
}

.form-section__title {
  margin-bottom: 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  letter-spacing: 0.04em;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.form-grid .is-full {
  grid-column: 1 / -1;
}

.field-extra {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  min-width: 0;
  margin-top: 4px;
}

/* 说明只留一行，超出省略，悬停看全文 */
.form-hint,
.field-extra .form-hint {
  display: block;
  flex: 1;
  min-width: 0;
  margin: 4px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}
.field-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  min-width: 0;
}
</style>
