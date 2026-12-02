<template>
  <div class="page-container">
    <div class="page-split">
      <aside class="page-aside cpu-aside">
        <div class="aside-inner">
          <el-button
            v-if="canManage"
            type="primary"
            plain
            class="aside-inner__create"
            @click="openGroupDialog()"
          >
            <el-icon><Plus /></el-icon>
            新增分组
          </el-button>

          <div v-if="groups.length" class="cpu-group-list aside-inner__scroll">
            <article
              v-for="group in groups"
              :key="group.id"
              class="cpu-group-item"
              :class="{ 'is-active': activeGroupId === group.id }"
              @click="activeGroupId = group.id"
            >
              <div class="cpu-group-item__main">
                <strong>{{ group.name || "-" }}</strong>
                <span>{{ group.models.length }} 个型号</span>
              </div>
              <div v-if="canManage" class="cpu-group-item__actions">
                <el-button link type="primary" @click.stop="openGroupDialog(group)">编辑</el-button>
                <el-button link type="danger" @click.stop="handleDeleteGroup(group)">
                  删除
                </el-button>
              </div>
            </article>
          </div>
          <el-empty
            v-else
            class="aside-inner__scroll"
            description="还没有 CPU 分组"
            :image-size="70"
          />
        </div>
      </aside>

      <div class="page-main">
        <el-card class="page-content" shadow="never">
          <div class="page-toolbar">
            <div class="page-toolbar__left">
              <el-button
                v-if="canManage"
                type="primary"
                plain
                :disabled="!currentGroup"
                @click="openModelDialog()"
              >
                <el-icon><Plus /></el-icon>
                新增型号
              </el-button>
            </div>
            <div class="page-toolbar__right">
              <el-button v-if="canManage" type="primary" :loading="saving" @click="handleSave">
                保存目录
              </el-button>
            </div>
          </div>

          <template v-if="currentGroup">
            <div class="page-table-wrapper">
              <el-table
                v-loading="loading"
                class="page-table"
                :data="currentGroup.models"
                row-key="id"
                height="100%"
                border
              >
                <el-table-column label="型号名称" min-width="200">
                  <template #default="scope">
                    <span class="cell-main__title">{{ fieldValue(scope.row.name) }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="频率" min-width="180">
                  <template #default="scope">
                    <div class="cell-main__text">
                      <span>主频 {{ displayFrequency(scope.row.base_frequency) }}</span>
                      <span class="cell-main__sub">
                        睿频 {{ displayFrequency(scope.row.turbo_frequency) }}
                      </span>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column label="内部标识" min-width="180">
                  <template #default="scope">{{ fieldValue(scope.row.value) }}</template>
                </el-table-column>
                <el-table-column label="排序" width="90" align="center">
                  <template #default="scope">{{ scope.row.sort_order }}</template>
                </el-table-column>
                <el-table-column label="绑定配置" min-width="340">
                  <template #default="scope">
                    <ProductBindingSelect
                      v-model="scope.row.binding_ids"
                      :existing-bindings="scope.row.bindings"
                      placeholder="选择可用商品（可按分组批量勾选）"
                      @change="(payload) => handleBindingChange(scope.row, payload)"
                    />
                  </template>
                </el-table-column>
                <el-table-column
                  v-if="canManage"
                  label="操作"
                  width="140"
                  fixed="right"
                  align="center"
                >
                  <template #default="scope">
                    <el-button link type="primary" @click="openModelDialog(scope.row)">
                      编辑
                    </el-button>
                    <el-button link type="danger" @click="handleDeleteModel(scope.row)">
                      删除
                    </el-button>
                  </template>
                </el-table-column>
                <template #empty>
                  <el-empty description="该分组下还没有型号" :image-size="90" />
                </template>
              </el-table>
            </div>
          </template>
          <el-empty v-else description="先在左侧选择一个分组" />
        </el-card>
      </div>
    </div>

    <el-dialog
      v-model="groupDialogVisible"
      :title="editingGroupId ? '编辑分组' : '新增分组'"
      width="520px"
    >
      <el-form ref="groupFormRef" :model="groupForm" :rules="groupRules" label-position="top">
        <el-form-item label="分组名称" prop="name">
          <el-input v-model.trim="groupForm.name" maxlength="80" placeholder="如：Intel Xeon" />
        </el-form-item>
        <el-form-item label="内部标识">
          <el-input v-model.trim="groupForm.value" maxlength="60" placeholder="留空按名称生成" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="groupDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="groupSubmitting" @click="handleSubmitGroup">
          确定
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="modelDialogVisible"
      :title="editingModelId ? '编辑型号' : '新增型号'"
      width="520px"
    >
      <el-form ref="modelFormRef" :model="modelForm" :rules="modelRules" label-position="top">
        <el-form-item label="型号名称" prop="name">
          <el-input
            v-model.trim="modelForm.name"
            maxlength="80"
            placeholder="如：Xeon E5-2680 v4"
          />
        </el-form-item>
        <el-form-item label="内部标识">
          <el-input v-model.trim="modelForm.value" maxlength="60" placeholder="留空按名称生成" />
        </el-form-item>
        <el-form-item label="主频">
          <el-input v-model.trim="modelForm.base_frequency" maxlength="40" placeholder="2.4">
            <template #append>GHz</template>
          </el-input>
        </el-form-item>
        <el-form-item label="睿频">
          <el-input v-model.trim="modelForm.turbo_frequency" maxlength="40" placeholder="3.3">
            <template #append>GHz</template>
          </el-input>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="modelDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="modelSubmitting" @click="handleSubmitModel">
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
  cpuModelCatalogApi,
  ProductPermissions,
  type CpuModelRecord,
  type CpuModelGroupRecord,
  type ProductBindingRecord,
} from "@/api/products";
import { hasPerm } from "@/utils/permission";
import { fieldValue } from "@/utils/format";
import ProductBindingSelect from "../components/ProductBindingSelect.vue";

type RowData = Record<string, any>;

defineOptions({ name: "AdminCpuModels" });

const FREQUENCY_UNIT = "GHz";

interface CpuModelRow extends CpuModelRecord {
  binding_ids: string[];
}

interface CpuGroupRow extends CpuModelGroupRecord {
  models: CpuModelRow[];
}

const loading = ref(false);
const saving = ref(false);
const groupSubmitting = ref(false);
const modelSubmitting = ref(false);
const groups = ref<CpuGroupRow[]>([]);
const activeGroupId = ref("");
const groupDialogVisible = ref(false);
const modelDialogVisible = ref(false);
const editingGroupId = ref("");
const editingModelId = ref("");
const groupFormRef = ref<FormInstance>();
const modelFormRef = ref<FormInstance>();

const canManage = computed(() => hasPerm(ProductPermissions.PRODUCT_MANAGE));

const groupForm = reactive({ name: "", value: "" });
const modelForm = reactive({ name: "", value: "", base_frequency: "", turbo_frequency: "" });

const groupRules: FormRules = {
  name: [{ required: true, message: "请输入分组名称", trigger: "blur" }],
};
const modelRules: FormRules = {
  name: [{ required: true, message: "请输入型号名称", trigger: "blur" }],
};

const currentGroup = computed(
  () => groups.value.find((item) => item.id === activeGroupId.value) || null,
);

function createLocalId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function slugify(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4E00-\u9FA5]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}

function stripFrequencyUnit(value: unknown) {
  return String(value ?? "")
    .trim()
    .replace(/\s*GHz$/i, "");
}

/** 落库统一带单位：购买页只做展示，不再拼单位 */
function buildFrequencyPayload(value: unknown) {
  const normalized = stripFrequencyUnit(value);
  if (!normalized) return "";
  return /^[+-]?\d+(?:\.\d+)?$/.test(normalized) ? `${normalized}${FREQUENCY_UNIT}` : normalized;
}

function displayFrequency(value: unknown) {
  const normalized = stripFrequencyUnit(value);
  if (!normalized) return "-";
  return /^[+-]?\d+(?:\.\d+)?$/.test(normalized) ? `${normalized}${FREQUENCY_UNIT}` : normalized;
}

function normalizeModel(modelValue: unknown, index = 0): CpuModelRow {
  const model = (modelValue && typeof modelValue === "object" ? modelValue : {}) as Record<
    string,
    unknown
  >;
  const bindings = Array.isArray(model.bindings) ? (model.bindings as ProductBindingRecord[]) : [];
  const name = String(model.name || "").trim();
  return {
    id: String(model.id || createLocalId("model")),
    value: String(model.value || slugify(name || `model-${index + 1}`)),
    name,
    base_frequency: stripFrequencyUnit(model.base_frequency),
    turbo_frequency: stripFrequencyUnit(model.turbo_frequency),
    sort_order: Number(model.sort_order || index + 1),
    bindings,
    binding_ids: bindings
      .map((binding) => String(binding.product_id || "").trim())
      .filter((id) => /^\d+$/.test(id) && Number(id) > 0),
  };
}

function normalizeGroup(groupValue: unknown, index = 0): CpuGroupRow {
  const group = (groupValue && typeof groupValue === "object" ? groupValue : {}) as Record<
    string,
    unknown
  >;
  const rawModels = Array.isArray(group.models) ? group.models : [];
  const models = rawModels.map((model, modelIndex) => normalizeModel(model, modelIndex));
  const name = String(group.name || "").trim();
  return {
    id: String(group.id || createLocalId("group")),
    value: String(group.value || slugify(name || `group-${index + 1}`)),
    name,
    sort_order: Number(group.sort_order || index + 1),
    model_count: Number(group.model_count || models.length),
    models,
  };
}

function rebuildCatalogState(list: unknown[]) {
  groups.value = list.map((item, index) => normalizeGroup(item, index));
  if (!groups.value.length) {
    activeGroupId.value = "";
    return;
  }
  if (!groups.value.some((item) => item.id === activeGroupId.value)) {
    activeGroupId.value = groups.value[0].id;
  }
}

async function loadCatalog() {
  loading.value = true;
  try {
    const response = await cpuModelCatalogApi.list();
    rebuildCatalogState(response?.list || []);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

function openGroupDialog(group?: CpuGroupRow) {
  editingGroupId.value = group?.id || "";
  Object.assign(groupForm, { name: group?.name || "", value: group?.value || "" });
  groupDialogVisible.value = true;
}

function openModelDialog(model?: RowData) {
  if (!currentGroup.value) {
    ElMessage.warning("请先选择分组");
    return;
  }
  editingModelId.value = model?.id || "";
  Object.assign(modelForm, {
    name: model?.name || "",
    value: model?.value || "",
    base_frequency: stripFrequencyUnit(model?.base_frequency),
    turbo_frequency: stripFrequencyUnit(model?.turbo_frequency),
  });
  modelDialogVisible.value = true;
}

async function handleSubmitGroup() {
  const valid = await groupFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  const name = groupForm.name.trim();
  if (groups.value.some((item) => item.name === name && item.id !== editingGroupId.value)) {
    ElMessage.warning("该分组名称已存在");
    return;
  }

  groupSubmitting.value = true;
  try {
    if (editingGroupId.value) {
      groups.value = groups.value.map((item, index) =>
        item.id === editingGroupId.value
          ? {
              ...item,
              name,
              value: groupForm.value.trim() || slugify(name),
              sort_order: index + 1,
            }
          : item,
      );
      ElMessage.success("分组已更新，保存目录后生效");
    } else {
      const nextGroup = normalizeGroup(
        {
          id: createLocalId("group"),
          name,
          value: groupForm.value.trim() || slugify(name),
          models: [],
        },
        groups.value.length,
      );
      groups.value = [...groups.value, nextGroup];
      activeGroupId.value = nextGroup.id;
      ElMessage.success("分组已新增，保存目录后生效");
    }
    groupDialogVisible.value = false;
  } finally {
    groupSubmitting.value = false;
  }
}

async function handleSubmitModel() {
  const valid = await modelFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  if (!currentGroup.value) return;

  const name = modelForm.name.trim();
  if (
    currentGroup.value.models.some((item) => item.name === name && item.id !== editingModelId.value)
  ) {
    ElMessage.warning("该型号名称已存在");
    return;
  }

  modelSubmitting.value = true;
  try {
    const groupId = currentGroup.value.id;
    groups.value = groups.value.map((group) => {
      if (group.id !== groupId) return group;
      const nextModel: CpuModelRow = {
        id: editingModelId.value || createLocalId("model"),
        value: modelForm.value.trim() || slugify(name),
        name,
        base_frequency: stripFrequencyUnit(modelForm.base_frequency),
        turbo_frequency: stripFrequencyUnit(modelForm.turbo_frequency),
        sort_order: group.models.length + 1,
        bindings: [],
        binding_ids: [],
      };
      const models = editingModelId.value
        ? group.models.map((item, index) =>
            item.id === editingModelId.value
              ? { ...item, ...nextModel, sort_order: index + 1 }
              : item,
          )
        : [...group.models, nextModel];
      return { ...group, model_count: models.length, models };
    });
    modelDialogVisible.value = false;
    ElMessage.success(
      editingModelId.value ? "型号已更新，保存目录后生效" : "型号已新增，保存目录后生效",
    );
  } finally {
    modelSubmitting.value = false;
  }
}

async function handleDeleteGroup(group: RowData) {
  await ElMessageBox.confirm(
    `确认删除分组「${group.name || group.id}」及其下全部型号？保存目录后生效。`,
    "删除分组",
    {
      type: "warning",
      confirmButtonText: "删除",
      cancelButtonText: "取消",
    },
  );
  rebuildCatalogState(groups.value.filter((item) => item.id !== group.id));
  ElMessage.success("分组已删除，保存目录后生效");
}

async function handleDeleteModel(model: RowData) {
  if (!currentGroup.value) return;
  const groupId = currentGroup.value.id;
  await ElMessageBox.confirm(
    `确认删除型号「${model.name || model.id}」？保存目录后生效。`,
    "删除型号",
    {
      type: "warning",
      confirmButtonText: "删除",
      cancelButtonText: "取消",
    },
  );
  groups.value = groups.value.map((group) => {
    if (group.id !== groupId) return group;
    const models = group.models
      .filter((item) => item.id !== model.id)
      .map((item, index) => ({ ...item, sort_order: index + 1 }));
    return { ...group, model_count: models.length, models };
  });
  ElMessage.success("型号已删除，保存目录后生效");
}

function handleBindingChange(
  row: RowData,
  payload: { binding_ids: string[]; bindings: ProductBindingRecord[] },
) {
  row.binding_ids = payload.binding_ids;
  row.bindings = payload.bindings;
}

function buildPayload() {
  return groups.value.map((group, groupIndex) => ({
    id: group.id,
    value: group.value.trim() || slugify(group.name),
    name: group.name.trim(),
    sort_order: groupIndex + 1,
    models: group.models.map((model, modelIndex) => ({
      id: model.id,
      value: model.value.trim() || slugify(model.name),
      name: model.name.trim(),
      base_frequency: buildFrequencyPayload(model.base_frequency),
      turbo_frequency: buildFrequencyPayload(model.turbo_frequency),
      sort_order: modelIndex + 1,
      bindings: model.bindings,
    })),
  }));
}

async function handleSave() {
  if (!groups.value.length) {
    ElMessage.warning("至少保留一个 CPU 分组");
    return;
  }
  saving.value = true;
  try {
    const response = await cpuModelCatalogApi.save({ list: buildPayload() });
    rebuildCatalogState(response?.list || []);
    ElMessage.success("CPU 型号目录已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

onMounted(loadCatalog);
</script>

<style lang="scss" scoped>
/* 分组侧栏宽度 */
.cpu-aside {
  --page-aside-width: 280px;
}

.cpu-group-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cpu-group-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  cursor: pointer;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  &.is-active {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary);
  }
}

.cpu-group-item__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cpu-group-item__main span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.cpu-group-item__actions {
  flex-shrink: 0;
}
</style>
