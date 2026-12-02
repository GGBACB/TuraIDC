<template>
  <div class="page-container">
    <div class="ticket-delivery-scroll">
      <el-card class="ticket-delivery-card" shadow="never">
        <div class="card-toolbar">
          <div class="card-toolbar__summary">
            <strong>工单传递规则</strong>
            <span>按部门、供应商和商品范围决定工单是否同步到上游。</span>
          </div>
          <el-button v-if="canManage" type="primary" @click="openCreateDialog">
            <el-icon><Plus /></el-icon>
            新增规则
          </el-button>
        </div>

        <el-table
          v-if="!isMobile"
          v-loading="loading"
          :data="rules"
          row-key="id"
          border
          class="rule-table"
        >
          <el-table-column label="规则" min-width="220">
            <template #default="scope">
              <div class="rule-name-cell">
                <strong>{{ fieldValue(scope.row.name) }}</strong>
                <span>{{ departmentLabel(scope.row.department) }} · ZJMF 财务</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="供应商" min-width="150" show-overflow-tooltip>
            <template #default="scope">{{ supplierName(scope.row.supplier_id) }}</template>
          </el-table-column>
          <el-table-column label="商品范围" min-width="160" show-overflow-tooltip>
            <template #default="scope">
              <el-tag type="info" effect="light" size="small">{{ scopeLabel(scope.row) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="上游部门" min-width="130" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.upstream_department_id || "-" }}</template>
          </el-table-column>
          <el-table-column label="状态" min-width="90" align="center">
            <template #default="scope">
              <el-tag :type="isEnabled(scope.row) ? 'success' : 'info'" effect="light" size="small">
                {{ isEnabled(scope.row) ? "启用" : "停用" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="管理员回复" min-width="110" align="center">
            <template #default="scope">{{ isEnabledValue(scope.row.sync_admin_replies) ? "同步" : "不同步" }}</template>
          </el-table-column>
          <el-table-column label="操作" min-width="180" fixed="right" align="center">
            <template #default="scope">
              <div class="row-actions">
                <el-button link type="primary" @click="openEditDialog(scope.row)">
                  {{ canManage ? "编辑" : "查看" }}
                </el-button>
                <el-button v-if="canManage" link type="primary" @click="toggleRule(scope.row)">
                  {{ isEnabled(scope.row) ? "停用" : "启用" }}
                </el-button>
                <el-button v-if="canManage" link type="danger" @click="confirmDelete(scope.row)">删除</el-button>
              </div>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无工单传递规则" :image-size="90" />
          </template>
        </el-table>

        <div v-else v-loading="loading" class="rule-mobile-list">
          <article v-for="row in rules" :key="row.id" class="rule-mobile-card">
            <div class="rule-mobile-card__head">
              <div class="rule-name-cell">
                <strong>{{ fieldValue(row.name) }}</strong>
                <span>{{ departmentLabel(row.department) }}</span>
              </div>
              <el-tag :type="isEnabled(row) ? 'success' : 'info'" effect="light" size="small">
                {{ isEnabled(row) ? "启用" : "停用" }}
              </el-tag>
            </div>
            <dl>
              <div>
                <dt>供应商</dt>
                <dd>{{ supplierName(row.supplier_id) }}</dd>
              </div>
              <div>
                <dt>商品范围</dt>
                <dd>{{ scopeLabel(row) }}</dd>
              </div>
              <div>
                <dt>上游部门</dt>
                <dd>{{ row.upstream_department_id || "-" }}</dd>
              </div>
              <div>
                <dt>管理员回复</dt>
                <dd>{{ isEnabledValue(row.sync_admin_replies) ? "同步" : "不同步" }}</dd>
              </div>
            </dl>
            <div class="rule-mobile-card__actions">
              <el-button link type="primary" @click="openEditDialog(row)">{{ canManage ? "编辑" : "查看" }}</el-button>
              <el-button v-if="canManage" link type="primary" @click="toggleRule(row)">
                {{ isEnabled(row) ? "停用" : "启用" }}
              </el-button>
              <el-button v-if="canManage" link type="danger" @click="confirmDelete(row)">删除</el-button>
            </div>
          </article>
          <el-empty v-if="!rules.length && !loading" description="暂无工单传递规则" :image-size="90" />
        </div>
      </el-card>

      <el-card v-if="canManage" class="ticket-delivery-card" shadow="never">
        <div class="card-toolbar">
          <div class="card-toolbar__summary">
            <strong>上游附件上传防护</strong>
            <span>
              默认关闭 /upload_image；开启后白名单外上传默认拒绝。上传后超过保留期仍未用于回复工单的文件会自动删除。
            </span>
          </div>
        </div>

        <el-form label-position="top" class="guard-form">
          <div class="guard-grid">
            <el-form-item label="启用 /upload_image 接口">
              <el-switch v-model="uploadGuard.upload_image_enabled" />
              <div class="field-desc">配置工单传递规则前必须先开启</div>
            </el-form-item>
            <el-form-item label="拒绝白名单外上传">
              <el-switch v-model="uploadGuard.block_non_whitelisted" />
              <div class="field-desc">开启后仅白名单 IP/CIDR 可上传，其余来源直接拒绝</div>
            </el-form-item>
            <el-form-item label="白名单 IP / CIDR" class="guard-grid__full">
              <el-input
                v-model="uploadGuard.allowed_ips"
                type="textarea"
                :rows="2"
                :maxlength="2000"
                placeholder="每行或逗号分隔一个 IP 或 CIDR，例如 203.0.113.10、10.0.0.0/8"
              />
            </el-form-item>
            <el-form-item label="非白名单速率（次/分钟）">
              <el-input-number
                v-model="uploadGuard.rate_limit"
                :min="0"
                :max="10000"
                :disabled="uploadGuard.block_non_whitelisted"
                controls-position="right"
              />
              <div class="field-desc">0 表示不限速（不推荐）</div>
            </el-form-item>
            <el-form-item label="未使用文件保留期">
              <el-input :model-value="`${uploadGuard.unused_retention_minutes} 分钟（每分钟自动清理一次）`" disabled />
            </el-form-item>
          </div>
        </el-form>
      </el-card>
    </div>

    <div v-if="canManage" class="page-actions">
      <el-button type="primary" :loading="guardSaving" @click="saveUploadGuard">保存配置</el-button>
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑工单传递规则' : '新增工单传递规则'"
      :width="isMobile ? '94vw' : '720px'"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top" class="rule-form">
        <div class="rule-form__grid">
          <el-form-item label="规则名称" prop="name">
            <el-input
              v-model="form.name"
              :disabled="!canManage"
              :maxlength="120"
              placeholder="例如：技术支持工单同步"
            />
          </el-form-item>
          <el-form-item label="工单部门" prop="department">
            <el-select v-model="form.department" :disabled="!canManage" placeholder="选择工单部门">
              <el-option
                v-for="option in DEPARTMENT_OPTIONS"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="供应商" prop="supplier_id">
            <el-select
              v-model="form.supplier_id"
              :disabled="!canManage || Boolean(editingId)"
              filterable
              placeholder="选择启用的 ZJMF 供应商"
              @change="handleSupplierChange"
            >
              <el-option
                v-for="supplier in suppliers"
                :key="supplier.id"
                :label="supplierLabel(supplier)"
                :value="supplier.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="上游部门" prop="upstream_department_id">
            <el-select
              v-model="form.upstream_department_id"
              :disabled="!canManage || !form.supplier_id"
              :loading="departmentsLoading"
              filterable
              placeholder="选择上游部门"
            >
              <el-option
                v-for="department in upstreamDepartments"
                :key="department.id"
                :label="department.description ? `${department.name} · ${department.description}` : department.name"
                :value="department.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="商品范围" prop="product_scope_mode">
            <el-radio-group v-model="form.product_scope_mode" :disabled="!canManage">
              <el-radio value="all">全部商品</el-radio>
              <el-radio value="selected">指定商品</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item
            v-if="form.product_scope_mode === 'selected'"
            label="指定商品"
            prop="product_ids"
            class="rule-form__full"
          >
            <el-select
              v-model="form.product_ids"
              :disabled="!canManage || !form.supplier_id"
              filterable
              multiple
              placeholder="选择已绑定上游商品"
            >
              <el-option
                v-for="product in filteredProducts"
                :key="product.id"
                :label="productLabel(product)"
                :value="product.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="规则选项" class="rule-form__full">
            <div class="rule-form__checks">
              <el-checkbox v-model="form.enabled" :disabled="!canManage">启用规则</el-checkbox>
              <el-checkbox v-model="form.sync_admin_replies" :disabled="!canManage">同步管理员回复</el-checkbox>
            </div>
          </el-form-item>
          <el-form-item label="屏蔽关键词" prop="mask_keywords" class="rule-form__full">
            <el-input
              v-model="form.mask_keywords"
              type="textarea"
              :rows="3"
              :maxlength="10000"
              :disabled="!canManage"
              placeholder="每行一个关键词，命中标题或首条回复时不传递"
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ canManage ? "取消" : "关闭" }}</el-button>
        <el-button v-if="canManage" type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import {
  ticketApi,
  TicketPermissions,
  type TicketDeliveryDepartment,
  type TicketDeliveryProduct,
  type TicketDeliveryRulePayload,
  type TicketDeliveryRuleRecord,
  type TicketDeliveryScopeMode,
  type TicketDeliverySupplier,
} from "@/api/tickets";
import { fieldValue } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

/**
 * 传递规则只对接 ZJMF 链路：财务与云两类供应商都以 zjmf 前缀登记，
 * 具体是否具备工单传递能力由后端在拉取部门与保存规则时校验。
 */
const PROVIDER_PREFIX = "zjmf";
const PAGE_SIZE = 100;

const DEPARTMENT_OPTIONS: Array<{ label: string; value: string }> = [
  { label: "销售", value: "sales" },
  { label: "技术支持", value: "support" },
  { label: "财务", value: "billing" },
  { label: "投诉", value: "abuse" },
];

const { width } = useWindowSize();
const isMobile = computed(() => width.value < 768);
const canManage = computed(() => hasPerm(TicketPermissions.DELIVERY_MANAGE));

const loading = ref(false);
const saving = ref(false);
const guardSaving = ref(false);
const dialogVisible = ref(false);
const editingId = ref<number | string | null>(null);
const formRef = ref<FormInstance>();
const rules = ref<TicketDeliveryRuleRecord[]>([]);
const suppliers = ref<TicketDeliverySupplier[]>([]);
const products = ref<TicketDeliveryProduct[]>([]);
const supplierProducts = ref<TicketDeliveryProduct[]>([]);
const upstreamDepartments = ref<TicketDeliveryDepartment[]>([]);
const departmentsLoading = ref(false);

let departmentsSeq = 0;
let productsSeq = 0;

const uploadGuard = reactive({
  upload_image_enabled: false,
  allowed_ips: "",
  rate_limit: 30,
  block_non_whitelisted: true,
  unused_retention_minutes: 5,
});

/**
 * 已保存生效的接口开关：开关表单改动未点「保存配置」前不生效，
 * 新建/启停规则以该状态为准，避免未保存的本地状态绕过后端校验。
 */
const savedUploadImageEnabled = ref(false);

const form = reactive({
  name: "",
  department: "",
  supplier_id: "" as number | string,
  // 新规则默认「全部产品」：多数传递规则按供应商整体转发，
  // 默认指定产品会让弹窗一打开就挂一个「至少选择一个产品」的必填错误
  product_scope_mode: "all" as TicketDeliveryScopeMode,
  product_ids: [] as Array<number | string>,
  upstream_department_id: "",
  enabled: true,
  sync_admin_replies: false,
  mask_keywords: "",
});

const formRules: FormRules = {
  name: [
    { required: true, message: "请输入规则名称", trigger: "blur" },
    { max: 120, message: "规则名称不能超过 120 个字符", trigger: "blur" },
  ],
  department: [{ required: true, message: "请选择工单部门", trigger: "change" }],
  supplier_id: [{ required: true, message: "请选择供应商", trigger: "change" }],
  upstream_department_id: [{ required: true, message: "请选择上游部门", trigger: "change" }],
  product_scope_mode: [{ required: true, message: "请选择商品范围", trigger: "change" }],
  product_ids: [
    {
      validator: (_rule, value, callback) => {
        if (form.product_scope_mode !== "selected") return callback();
        return Array.isArray(value) && value.length > 0 ? callback() : callback(new Error("指定商品模式至少选择一个商品"));
      },
      trigger: "change",
    },
  ],
  mask_keywords: [{ max: 10000, message: "屏蔽关键词不能超过 10000 个字符", trigger: "blur" }],
};

const filteredProducts = computed(() => (form.supplier_id ? supplierProducts.value : []));

watch(
  () => form.product_scope_mode,
  (scope) => {
    if (scope === "all") form.product_ids = [];
  },
);

function departmentLabel(value?: string): string {
  return DEPARTMENT_OPTIONS.find((option) => option.value === value)?.label || fieldValue(value);
}

/** el-table 单元格拿到的 row 是宽松记录类型，统一在这里收窄成规则记录 */
function asRule(row: unknown): TicketDeliveryRuleRecord {
  return (row || {}) as TicketDeliveryRuleRecord;
}

function isEnabledValue(value: unknown): boolean {
  return value === true || Number(value) === 1;
}

function isEnabled(row: unknown): boolean {
  return isEnabledValue(asRule(row).enabled);
}

function supplierLabel(supplier: TicketDeliverySupplier): string {
  const name = supplier.name || `供应商 #${supplier.id}`;
  return `${name} · ${supplier.provider_label || supplier.provider_key || "未知类型"}`;
}

/** 供应商的链路标识取自接口返回值，避免前端再维护一份常量 */
function supplierKeyOf(supplierId: number | string): string {
  return suppliers.value.find((item) => String(item.id) === String(supplierId))?.provider_key || "";
}

function supplierName(id?: number | string | null): string {
  return suppliers.value.find((supplier) => String(supplier.id) === String(id))?.name || `供应商 #${id || "-"}`;
}

function productLabel(product: TicketDeliveryProduct): string {
  return product.display_name || product.name || product.product_display_name || `商品 #${product.id}`;
}

function productNames(ids: Array<number | string> = []): string {
  const names = ids
    .map((id) => products.value.find((product) => String(product.id) === String(id)))
    .filter((product): product is TicketDeliveryProduct => Boolean(product))
    .map((product) => productLabel(product));
  return names.length ? names.join("、") : "指定商品";
}

function scopeLabel(row: unknown): string {
  const rule = asRule(row);
  return rule.product_scope_mode === "all" ? "全部商品" : productNames(rule.product_ids || []);
}

/** 按 id 合并商品缓存：分页拉取与首屏缓存都要保留，否则列表里的商品名会退回「指定商品」 */
function mergeProducts(incoming: TicketDeliveryProduct[]): void {
  const index = new Map(products.value.map((product) => [String(product.id), product]));
  for (const product of incoming) index.set(String(product.id), product);
  products.value = [...index.values()];
}

async function loadOptions(): Promise<void> {
  const [supplierResponse, productResponse] = await Promise.all([
    ticketApi.deliveryOptions.suppliers(),
    ticketApi.deliveryOptions.products({ page: 1, page_size: PAGE_SIZE }),
  ]);
  suppliers.value = (supplierResponse.list || []).filter((supplier) =>
    String(supplier.provider_key || "").startsWith(PROVIDER_PREFIX),
  );
  mergeProducts(productResponse.list || []);
}

/** 供应商绑定商品可能超过单页上限，翻页拉全量后再合并 */
async function loadSupplierProducts(supplierId: number | string): Promise<void> {
  const current = ++productsSeq;
  supplierProducts.value = [];

  const loaded: TicketDeliveryProduct[] = [];

  try {
    const providerKey = supplierKeyOf(supplierId);
    for (let page = 1; ; page += 1) {
      const response = await ticketApi.deliveryOptions.products({
        page,
        page_size: PAGE_SIZE,
        supplier_id: supplierId,
        ...(providerKey ? { provider_key: providerKey } : {}),
      });
      if (current !== productsSeq) return;

      const list = response.list || [];
      loaded.push(...list);
      const total = Number(response.total ?? loaded.length);
      if (list.length === 0 || loaded.length >= total) break;
    }

    mergeProducts(loaded);
    supplierProducts.value = loaded;
  } catch {
    if (current !== productsSeq) return;
    supplierProducts.value = [];
  }
}

async function loadUpstreamDepartments(supplierId: number | string, configuredId = ""): Promise<void> {
  const current = ++departmentsSeq;
  departmentsLoading.value = true;
  try {
    const response = await ticketApi.deliveryDepartments(supplierId);
    if (current !== departmentsSeq) return;

    const departments = [...(response.list || [])];
    // 已保存的上游部门可能在上游侧被删除，仍要让编辑者看到原值而不是空白
    if (configuredId && !departments.some((department) => String(department.id) === String(configuredId))) {
      departments.unshift({
        id: String(configuredId),
        name: `当前已配置：${configuredId}`,
        description: "上游已不再返回此部门",
      });
    }
    upstreamDepartments.value = departments;
  } catch {
    if (current !== departmentsSeq) return;
    upstreamDepartments.value = configuredId
      ? [{ id: String(configuredId), name: `当前已配置：${configuredId}`, description: "上游部门列表加载失败" }]
      : [];
  } finally {
    if (current === departmentsSeq) departmentsLoading.value = false;
  }
}

async function handleSupplierChange(value: unknown): Promise<void> {
  form.upstream_department_id = "";
  form.product_ids = [];
  upstreamDepartments.value = [];
  if (value === "" || value === undefined || value === null) return;
  const supplierId = String(value);
  await Promise.all([loadSupplierProducts(supplierId), loadUpstreamDepartments(supplierId)]);
}

function createDefaultForm(): void {
  Object.assign(form, {
    name: "",
    department: "",
    supplier_id: "",
    product_scope_mode: "all" as TicketDeliveryScopeMode,
    product_ids: [],
    upstream_department_id: "",
    enabled: true,
    sync_admin_replies: false,
    mask_keywords: "",
  });
  upstreamDepartments.value = [];
  productsSeq += 1;
  supplierProducts.value = [];
}

async function loadRules(): Promise<void> {
  loading.value = true;
  try {
    const response = await ticketApi.deliveryRules.list();
    rules.value = Array.isArray(response?.list) ? response.list : [];
  } catch {
    rules.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadUploadGuard(): Promise<void> {
  // 配置接口对无 ticket.delivery_manage 权限的用户返回 403，只读用户无需加载
  if (!canManage.value) return;
  try {
    const config = await ticketApi.uploadGuard.config();
    uploadGuard.upload_image_enabled = config.upload_image_enabled === true;
    savedUploadImageEnabled.value = uploadGuard.upload_image_enabled;
    uploadGuard.allowed_ips = config.allowed_ips ?? "";
    uploadGuard.rate_limit = Number(config.rate_limit ?? 30);
    uploadGuard.block_non_whitelisted = config.block_non_whitelisted !== false;
    uploadGuard.unused_retention_minutes = Number(config.unused_retention_minutes ?? 5);
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function saveUploadGuard(): Promise<void> {
  if (!canManage.value) return;
  if (!uploadGuard.upload_image_enabled && rules.value.length > 0) {
    ElMessage.warning("存在工单传递规则时不能关闭 /upload_image 接口");
    return;
  }

  guardSaving.value = true;
  try {
    const saved = await ticketApi.uploadGuard.save({
      upload_image_enabled: Boolean(uploadGuard.upload_image_enabled),
      allowed_ips: uploadGuard.allowed_ips,
      rate_limit: Number(uploadGuard.rate_limit),
      block_non_whitelisted: Boolean(uploadGuard.block_non_whitelisted),
    });
    uploadGuard.upload_image_enabled = saved?.upload_image_enabled === true;
    savedUploadImageEnabled.value = uploadGuard.upload_image_enabled;
    uploadGuard.allowed_ips = saved?.allowed_ips ?? "";
    uploadGuard.rate_limit = Number(saved?.rate_limit ?? 0);
    uploadGuard.block_non_whitelisted = saved?.block_non_whitelisted !== false;
    ElMessage.success("上传防护配置已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    guardSaving.value = false;
  }
}

function openCreateDialog(): void {
  if (!canManage.value) return;
  if (!savedUploadImageEnabled.value) {
    ElMessage.warning("请先启用 /upload_image 接口");
    return;
  }
  editingId.value = null;
  createDefaultForm();
  dialogVisible.value = true;
}

function openEditDialog(row: unknown): void {
  const rule = asRule(row);
  // 与新建流程一致：/upload_image 未启用时禁止编辑（非管理员仅查看不受限）
  if (canManage.value && !savedUploadImageEnabled.value) {
    ElMessage.warning("请先启用 /upload_image 接口");
    return;
  }

  editingId.value = rule.id;
  Object.assign(form, {
    name: rule.name || "",
    department: rule.department || "",
    supplier_id: rule.supplier_id || "",
    product_scope_mode: rule.product_scope_mode || "selected",
    product_ids: [...(rule.product_ids || [])],
    upstream_department_id: rule.upstream_department_id || "",
    enabled: isEnabledValue(rule.enabled),
    sync_admin_replies: isEnabledValue(rule.sync_admin_replies),
    mask_keywords: rule.mask_keywords || "",
  });
  dialogVisible.value = true;

  const supplierId = String(form.supplier_id);
  if (supplierId) {
    void Promise.all([
      loadSupplierProducts(supplierId),
      loadUpstreamDepartments(supplierId, String(form.upstream_department_id)),
    ]);
  }
}

function buildPayload(): TicketDeliveryRulePayload {
  return {
    name: form.name.trim(),
    department: form.department,
    supplier_id: form.supplier_id,
    product_scope_mode: form.product_scope_mode,
    product_ids: form.product_scope_mode === "selected" ? [...form.product_ids] : [],
    upstream_department_id: form.upstream_department_id.trim(),
    enabled: form.enabled,
    sync_admin_replies: form.sync_admin_replies,
    mask_keywords: form.mask_keywords.trim(),
  };
}

async function submitForm(): Promise<void> {
  if (!canManage.value) return;
  if (!savedUploadImageEnabled.value) {
    ElMessage.warning("请先启用 /upload_image 接口");
    return;
  }

  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  saving.value = true;
  try {
    const payload = buildPayload();
    if (editingId.value) {
      await ticketApi.deliveryRules.update(editingId.value, payload);
      ElMessage.success("工单传递规则已更新");
    } else {
      await ticketApi.deliveryRules.create(payload);
      ElMessage.success("工单传递规则已创建");
    }
    dialogVisible.value = false;
    await loadRules();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

async function toggleRule(row: unknown): Promise<void> {
  const rule = asRule(row);
  if (!canManage.value) return;
  if (!savedUploadImageEnabled.value) {
    ElMessage.warning("请先启用 /upload_image 接口");
    return;
  }

  try {
    await ticketApi.deliveryRules.update(rule.id, {
      name: rule.name || "",
      department: rule.department || "",
      supplier_id: rule.supplier_id || "",
      product_scope_mode: rule.product_scope_mode || "selected",
      product_ids: rule.product_ids || [],
      upstream_department_id: rule.upstream_department_id || "",
      enabled: !isEnabledValue(rule.enabled),
      sync_admin_replies: isEnabledValue(rule.sync_admin_replies),
      mask_keywords: rule.mask_keywords || "",
    });
    ElMessage.success(isEnabledValue(rule.enabled) ? "规则已停用" : "规则已启用");
    await loadRules();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function confirmDelete(row: unknown): Promise<void> {
  const rule = asRule(row);
  if (!canManage.value) return;
  const confirmed = await ElMessageBox.confirm(
    `确认删除规则「${rule.name || rule.id}」？删除后无法恢复。`,
    "删除工单传递规则",
    { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" },
  ).catch(() => false);
  if (!confirmed) return;

  try {
    await ticketApi.deliveryRules.remove(rule.id);
    ElMessage.success("工单传递规则已删除");
    await loadRules();
  } catch {
    // 失败提示由请求层统一给出
  }
}

onMounted(async () => {
  await Promise.all([loadOptions().catch(() => undefined), loadRules(), loadUploadGuard()]);
});
</script>

<style lang="scss" scoped>
.ticket-delivery-scroll {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--page-gap);
  min-height: 0;
  overflow-y: auto;
}

.ticket-delivery-card {
  flex: 0 0 auto;
}

.card-toolbar {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}

.card-toolbar__summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;

  strong {
    font-size: 15px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  span {
    font-size: var(--font-size-secondary);
    color: var(--el-text-color-secondary);
  }
}

.rule-table {
  :deep(.el-table__cell) {
    vertical-align: middle;
  }
}

.rule-name-cell {
  display: flex;
  flex-direction: column;
  min-width: 0;

  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
    white-space: nowrap;
  }

  span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.rule-mobile-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 120px;
}

.rule-mobile-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius);

  dl {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin: 0;

    div {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    dt {
      font-size: 12px;
      color: var(--el-text-color-placeholder);
    }

    dd {
      margin: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 13px;
      white-space: nowrap;
    }
  }
}

.rule-mobile-card__head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.rule-mobile-card__actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.guard-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 24px;

  :deep(.el-form-item) {
    margin-bottom: 16px;
  }

  :deep(.el-form-item__label) {
    font-size: var(--font-size-secondary);
    color: var(--el-text-color-secondary);
  }
}

.guard-grid__full {
  grid-column: 1 / -1;
}

.field-desc {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-placeholder);
}

.rule-form__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 20px;

  :deep(.el-form-item) {
    margin-bottom: 16px;
  }
}

.rule-form__full {
  grid-column: 1 / -1;
}

.rule-form__checks {
  display: flex;
  gap: 20px;
}

.page-actions {
  display: flex;
  flex: 0 0 auto;
  justify-content: flex-end;
  padding-top: 4px;
}

@media (width <= 768px) {
  .guard-grid,
  .rule-form__grid {
    grid-template-columns: 1fr;
  }
}
</style>
