<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="规格名称 / 别名"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="绑定状态">
            <el-select
              v-model="filters.binding_status"
              placeholder="全部"
              clearable
              style="width: 120px"
              @change="handleSearch"
            >
              <el-option label="已绑定商品" value="bound" />
              <el-option label="未绑定商品" value="unbound" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
          <el-form-item class="filter-right">
            <el-button v-if="canManage" type="primary" plain @click="openSpecDialog()">
              <el-icon><Plus /></el-icon>
              新增规格
            </el-button>
            <el-button v-if="canManage" type="primary" :loading="saving" @click="handleSave">
              保存目录
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="specs"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="规格" min-width="220">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">{{ fieldValue(scope.row.text) }}</span>
                  <span class="cell-main__sub">{{ scope.row.alias || "未设置别名" }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="220" show-overflow-tooltip>
            <template #default="scope">
              <span class="cell-sub">{{ scope.row.note || "-" }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110" align="center">
            <template #default="scope">
              <el-tag :type="scope.row.status === '隐藏' ? 'info' : 'success'" effect="light">
                {{ scope.row.status || "展示中" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="绑定配置" min-width="360">
            <template #default="scope">
              <ProductBindingSelect
                v-model="scope.row.binding_ids"
                :existing-bindings="scope.row.bindings"
                placeholder="选择可用商品（可按分组批量勾选）"
                @change="(payload) => handleBindingChange(scope.row, payload)"
              />
            </template>
          </el-table-column>
          <el-table-column v-if="canManage" label="操作" width="150" fixed="right" align="center">
            <template #default="scope">
              <el-button link type="primary" @click="openSpecDialog(scope.row)">编辑</el-button>
              <el-button link type="danger" @click="handleDeleteSpec(scope.row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的规格" :image-size="90" />
          </template>
        </el-table>
      </div>
    </el-card>

    <el-dialog
      v-model="specDialogVisible"
      :title="editingSpecId ? '编辑规格' : '新增规格'"
      width="540px"
      destroy-on-close
    >
      <el-form ref="specFormRef" :model="specForm" :rules="specRules" label-position="top">
        <el-form-item label="规格文本" prop="text">
          <el-input v-model.trim="specForm.text" maxlength="80" placeholder="如：2核4G" />
        </el-form-item>
        <el-form-item label="别名">
          <el-input v-model.trim="specForm.alias" maxlength="80" placeholder="选填，展示用短名" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model.trim="specForm.note" type="textarea" :rows="3" maxlength="255" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="specForm.status" style="width: 100%">
            <el-option label="展示中" value="展示中" />
            <el-option label="隐藏" value="隐藏" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="specDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="dialogSubmitting" @click="handleSubmitSpec">
          确定
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import {
  instanceSpecCatalogApi,
  ProductPermissions,
  type InstanceSpecRecord,
} from "@/api/products";
import { hasPerm } from "@/utils/permission";
import { fieldValue } from "@/utils/format";
import ProductBindingSelect from "../components/ProductBindingSelect.vue";

type RowData = Record<string, any>;

defineOptions({ name: "AdminSpecs" });

type SpecRow = InstanceSpecRecord & { binding_ids: string[] };

const loading = ref(false);
const saving = ref(false);
const dialogSubmitting = ref(false);
const specs = ref<SpecRow[]>([]);
const specDialogVisible = ref(false);
const editingSpecId = ref("");
const specFormRef = ref<FormInstance>();

const canManage = computed(() => hasPerm(ProductPermissions.PRODUCT_MANAGE));

const filters = reactive({ keyword: "", binding_status: "" });

const specForm = reactive({ text: "", value: "", alias: "", note: "", status: "展示中" });

const specRules: FormRules = {
  text: [{ required: true, message: "请输入规格文本", trigger: "blur" }],
};

function createLocalId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 内部值：后端按下划线 slug 匹配上游规格，中文会被去掉，所以只保留字母数字与汉字 */
function slugify(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4E00-\u9FA5]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function normalizeSpec(itemValue: unknown, index = 0): SpecRow {
  const item = (itemValue && typeof itemValue === "object" ? itemValue : {}) as Record<
    string,
    unknown
  >;
  const bindings = Array.isArray(item.bindings)
    ? (item.bindings as InstanceSpecRecord["bindings"])
    : [];
  const text = String(item.text || item.name || "").trim();
  return {
    id: String(item.id || createLocalId("spec")),
    value: String(item.value || slugify(text || item.alias || `spec-${index + 1}`)),
    text,
    alias: String(item.alias || "").trim(),
    note: String(item.note || "").trim(),
    status: String(item.status || "展示中").trim() || "展示中",
    sort_order: Number(item.sort_order || index + 1),
    bindings,
    binding_ids: bindings
      .map((binding) => String(binding.product_id || "").trim())
      .filter((id) => /^\d+$/.test(id) && Number(id) > 0),
  };
}

function rebuildCatalogState(list: unknown[]) {
  specs.value = list.map((item, index) => normalizeSpec(item, index));
}

async function loadCatalog() {
  loading.value = true;
  try {
    const response = await instanceSpecCatalogApi.list({
      keyword: filters.keyword.trim() || undefined,
      binding_status: filters.binding_status || undefined,
    });
    rebuildCatalogState(response?.list || []);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  void loadCatalog();
}

function handleReset() {
  filters.keyword = "";
  filters.binding_status = "";
  void loadCatalog();
}

function openSpecDialog(spec?: RowData) {
  editingSpecId.value = spec?.id || "";
  Object.assign(specForm, {
    text: spec?.text || "",
    value: spec?.value || "",
    alias: spec?.alias || "",
    note: spec?.note || "",
    status: spec?.status || "展示中",
  });
  specDialogVisible.value = true;
}

async function handleSubmitSpec() {
  const valid = await specFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  const text = specForm.text.trim();
  if (specs.value.some((item) => item.text === text && item.id !== editingSpecId.value)) {
    ElMessage.warning("该规格文本已存在");
    return;
  }

  dialogSubmitting.value = true;
  try {
    const nextValue = specForm.value.trim() || slugify(text);
    if (editingSpecId.value) {
      specs.value = specs.value.map((item, index) =>
        item.id === editingSpecId.value
          ? {
              ...item,
              text,
              value: nextValue,
              alias: specForm.alias.trim(),
              note: specForm.note.trim(),
              status: specForm.status || "展示中",
              sort_order: index + 1,
            }
          : item,
      );
      ElMessage.success("规格已更新，保存目录后生效");
    } else {
      specs.value = [
        ...specs.value,
        normalizeSpec(
          {
            id: createLocalId("spec"),
            text,
            value: nextValue,
            alias: specForm.alias,
            note: specForm.note,
            status: specForm.status,
            bindings: [],
          },
          specs.value.length,
        ),
      ];
      ElMessage.success("规格已新增，保存目录后生效");
    }
    specDialogVisible.value = false;
  } finally {
    dialogSubmitting.value = false;
  }
}

async function handleDeleteSpec(row: RowData) {
  await ElMessageBox.confirm(
    `确认删除规格「${row.text || row.id}」？保存目录后生效。`,
    "删除规格",
    {
      type: "warning",
      confirmButtonText: "删除",
      cancelButtonText: "取消",
    },
  );
  specs.value = specs.value.filter((item) => item.id !== row.id);
  ElMessage.success("规格已删除，保存目录后生效");
}

function handleBindingChange(
  row: RowData,
  payload: { binding_ids: string[]; bindings: InstanceSpecRecord["bindings"] },
) {
  row.binding_ids = payload.binding_ids;
  row.bindings = payload.bindings;
}

function buildPayload() {
  return specs.value.map((spec, index) => ({
    id: spec.id,
    value: spec.value.trim() || slugify(spec.text),
    text: spec.text.trim(),
    alias: spec.alias.trim(),
    note: spec.note.trim(),
    status: spec.status || "展示中",
    sort_order: index + 1,
    bindings: spec.bindings,
  }));
}

async function handleSave() {
  if (!specs.value.length) {
    ElMessage.warning("至少保留一条规格");
    return;
  }
  saving.value = true;
  try {
    const response = await instanceSpecCatalogApi.save({ list: buildPayload() });
    rebuildCatalogState(response?.list || []);
    ElMessage.success("规格目录已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

onMounted(loadCatalog);
</script>

<style lang="scss" scoped>
.page-filter :deep(.el-form-item) {
  flex-shrink: 0;
  margin-right: 12px;
}

.page-filter :deep(.el-form-item.filter-right) {
  flex-shrink: 0;
  margin-right: 0;
  margin-left: auto;
}
</style>
