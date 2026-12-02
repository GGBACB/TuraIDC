<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <!-- 工具栏：左＝返回与当前页签的主操作，右＝保存（与站点设置同一水平线） -->
      <div class="page-toolbar">
        <div class="page-toolbar__left">
          <el-button link type="primary" @click="goBack">
            <el-icon><ArrowLeft /></el-icon>
            返回商品目录
          </el-button>

          <template v-if="activeSection === 'pricing'">
            <el-select v-model="pricingPlan" style="width: 168px" @change="syncPricingCycles">
              <el-option
                v-for="item in pricingPlanOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
            <el-button @click="openPricingSync">按月价同步到其他周期</el-button>
          </template>

          <template v-else-if="activeSection === 'config'">
            <el-button :loading="configTemplateLoading" @click="pullConfigTemplate">
              拉取上游模板
            </el-button>
            <el-button type="primary" @click="openConfigOptionDrawer()">
              <el-icon><Plus /></el-icon>
              新增配置项
            </el-button>
          </template>

          <template v-else-if="activeSection === 'description'">
            <el-switch
              v-model="descriptionAutoSync"
              :active-value="1"
              :inactive-value="0"
              :disabled="!isEdit"
              active-text="参与自动同步"
              inactive-text="不自动同步"
              @change="handleDescriptionAutoSyncChange"
            />
            <el-button
              :loading="descriptionSyncing"
              :disabled="!isEdit"
              @click="syncDescriptionFromUpstream"
            >
              从上游同步
            </el-button>
          </template>
        </div>

        <div class="page-toolbar__right">
          <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
        </div>
      </div>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        class="edit-form"
        @submit.prevent
      >
        <el-tabs v-model="activeSection" class="edit-tabs">
          <!-- 详情 -->
          <el-tab-pane label="详情" name="basic">
            <el-row :gutter="24">
              <el-col :xs="24" :md="12" :lg="8">
                <el-form-item label="商品名称" prop="display_name">
                  <el-input v-model="form.display_name" placeholder="展示给用户的商品名" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12" :lg="8">
                <el-form-item label="所属分类" prop="selected_product_group_key">
                  <el-cascader
                    v-model="form.selected_product_group_key"
                    :options="categoryCascaderOptions"
                    :props="cascaderProps"
                    filterable
                    clearable
                    placeholder="只能挂在三级分类下"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12" :lg="8">
                <el-form-item label="上架状态">
                  <el-switch
                    v-model="form.status"
                    :active-value="1"
                    :inactive-value="0"
                    active-text="上架"
                    inactive-text="下架"
                  />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12" :lg="8">
                <el-form-item label="控制台面板">
                  <el-select v-model="form.console_template" style="width: 100%">
                    <el-option label="通用计算" value="compute" />
                    <el-option label="端口映射" value="port_mapping" />
                    <el-option label="CDN" value="cdn" />
                    <el-option label="虚拟主机" value="virtualhost" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12" :lg="8">
                <el-form-item label="代理折扣组">
                  <el-select
                    v-model="form.product_discount_group_id"
                    clearable
                    filterable
                    :loading="discountGroupLoading"
                    placeholder="不设置表示不使用折扣组"
                    style="width: 100%"
                  >
                    <el-option
                      v-for="item in discountGroupOptions"
                      :key="item.id"
                      :label="discountGroupLabel(item)"
                      :value="item.id"
                    />
                  </el-select>
                </el-form-item>
              </el-col>
            </el-row>
          </el-tab-pane>

          <!-- 定价 -->
          <el-tab-pane label="定价" name="pricing">
            <el-alert
              v-if="pricingSyncResult"
              class="pricing-sync-result"
              :type="pricingSyncResult.updated.length ? 'success' : 'warning'"
              @close="pricingSyncResult = null"
            >
              <template #title>
                同步结果：覆盖 {{ pricingSyncResult.updated.length }} 个周期，跳过
                {{ pricingSyncResult.skipped.length }} 个
              </template>
              <ul v-if="pricingSyncResult.updated.length" class="result-list">
                <li v-for="row in pricingSyncResult.updated" :key="`u-${row.cycle}`">
                  {{ row.label }}：{{ row.before }} → {{ row.after }}
                </li>
              </ul>
              <ul v-if="pricingSyncResult.skipped.length" class="result-list">
                <li v-for="row in pricingSyncResult.skipped" :key="`s-${row.cycle}`">
                  {{ row.label }}：保留 {{ row.current }}（{{ row.reason || "未覆盖" }}）
                </li>
              </ul>
            </el-alert>

            <el-row :gutter="24">
              <el-col :xs="24" :sm="12" :lg="6">
                <el-form-item label="月付价">
                  <el-input-number
                    v-model="form.monthly_price"
                    :min="0"
                    :precision="2"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12" :lg="6">
                <el-form-item label="季付价">
                  <el-input-number
                    v-model="form.quarterly_price"
                    :min="0"
                    :precision="2"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12" :lg="6">
                <el-form-item label="半年付价">
                  <el-input-number
                    v-model="form.semiannually_price"
                    :min="0"
                    :precision="2"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12" :lg="6">
                <el-form-item label="年付价">
                  <el-input-number
                    v-model="form.annually_price"
                    :min="0"
                    :precision="2"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
            </el-row>
          </el-tab-pane>

          <!-- 接口设置 -->
          <el-tab-pane label="接口设置" name="interface">
            <el-row :gutter="24">
              <el-col :xs="24" :md="12" :lg="8">
                <el-form-item label="上游供应商">
                  <el-select
                    v-model="form.supplier_id"
                    filterable
                    clearable
                    :loading="supplierLoading"
                    placeholder="选择供应商"
                    style="width: 100%"
                    @change="handleSupplierChange"
                  >
                    <el-option
                      v-for="item in supplierOptions"
                      :key="item.id"
                      :label="supplierOptionLabel(item)"
                      :value="item.id"
                    />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12" :lg="12">
                <el-form-item label="上游商品">
                  <div class="supplier-product-row">
                    <el-cascader
                      v-model="form.upstream_product_id"
                      :options="supplierProductOptions"
                      :props="supplierCascaderProps"
                      filterable
                      clearable
                      :disabled="!form.supplier_id"
                      :loading="supplierProductLoading"
                      placeholder="选择上游商品"
                      style="flex: 1"
                    />
                    <el-button
                      :loading="supplierProductLoading"
                      :disabled="!form.supplier_id"
                      @click="loadSupplierProducts(form.supplier_id, true)"
                    >
                      同步数据
                    </el-button>
                  </div>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :md="12" :lg="8">
                <el-form-item label="开通方式">
                  <el-switch
                    v-model="form.auto_setup"
                    :active-value="1"
                    :inactive-value="0"
                    active-text="自动开通"
                    inactive-text="人工开通"
                  />
                </el-form-item>
              </el-col>
            </el-row>
          </el-tab-pane>

          <!-- 产品配置 -->
          <el-tab-pane label="产品配置" name="config">
            <el-table
              :data="form.config_options"
              class="config-table"
              border
              empty-text="还没有配置项"
            >
              <el-table-column label="配置项" min-width="180">
                <template #default="scope">
                  <div class="config-cell">
                    <span class="config-cell__title">
                      {{ scope.row.name || scope.row.option_name || scope.row.field }}
                    </span>
                    <span class="config-cell__sub">
                      {{ scope.row.field || "-" }}
                      <template v-if="scope.row.suffix_text">
                        · 后缀 {{ scope.row.suffix_text }}
                      </template>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="呈现类型" width="140">
                <template #default="scope">
                  {{ configOptionModeLabel(configRow(scope.row)) }}
                </template>
              </el-table-column>
              <el-table-column label="加价" width="140">
                <template #default="scope">{{ configMarkupLabel(configRow(scope.row)) }}</template>
              </el-table-column>
              <el-table-column label="排序" width="70" align="center">
                <template #default="scope">{{ scope.row.sort_order }}</template>
              </el-table-column>
              <el-table-column label="开关" width="120">
                <template #default="scope">
                  <div class="config-flags">
                    <el-tag size="small" type="info" effect="plain">
                      {{ scope.row.required ? "必填" : "可选" }}
                    </el-tag>
                    <el-tag v-if="scope.row.hidden" size="small" type="warning" effect="plain">
                      隐藏
                    </el-tag>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="120" align="center">
                <template #default="scope">
                  <el-button
                    link
                    type="primary"
                    @click="openConfigOptionDrawer(configRow(scope.row), scope.$index)"
                  >
                    编辑
                  </el-button>
                  <el-button link type="danger" @click="removeConfigOption(scope.$index)">
                    删除
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <!-- 商品描述 -->
          <el-tab-pane label="商品描述" name="description">
            <div v-loading="descriptionLoading" class="description-pane">
              <ProductDescriptionEditor
                v-model="form.description"
                :auto-html="descriptionAutoHtml"
                :auto-items="descriptionAutoItems"
                :source="descriptionSource"
              />
            </div>
          </el-tab-pane>
        </el-tabs>
      </el-form>
    </el-card>

    <!-- 配置项编辑：右侧抽屉，与站点设置的轮播 / 特色卡片同一交互 -->
    <el-drawer
      v-model="configOptionDrawerVisible"
      :title="configOptionEditingIndex >= 0 ? '编辑配置项' : '新增配置项'"
      size="760px"
      destroy-on-close
    >
      <div class="drawer-body">
        <el-form :model="configOptionForm" label-position="top">
          <div class="field-grid">
            <el-form-item label="配置项名称" required>
              <el-input v-model.trim="configOptionForm.name" placeholder="如：内存" />
            </el-form-item>
            <el-form-item label="呈现类型" required>
              <el-select
                v-model="configOptionForm.option_mode"
                @change="handleConfigOptionModeChange"
              >
                <el-option label="单选（下拉选择）" value="select" />
                <el-option label="数量范围（滑块）" value="range" />
                <el-option label="文字提示（仅展示）" value="text" />
              </el-select>
            </el-form-item>
            <el-form-item label="字段名" required>
              <el-input
                v-model.trim="configOptionForm.field"
                placeholder="提交给上游的字段名，如 memory"
              />
            </el-form-item>
            <el-form-item label="说明">
              <el-input
                v-model.trim="configOptionForm.description"
                placeholder="选填，展示在配置项下方"
              />
            </el-form-item>
            <el-form-item label="后缀">
              <el-input v-model.trim="configOptionForm.suffix_text" placeholder="如 GB" />
            </el-form-item>
            <el-form-item label="高级设置">
              <el-checkbox v-model="configOptionForm.advanced">启用高级设置</el-checkbox>
            </el-form-item>
          </div>

          <el-form-item v-if="configOptionForm.option_mode === 'text'" label="提示内容">
            <el-input
              v-model="configOptionForm.text_content"
              type="textarea"
              :rows="3"
              placeholder="购买页会原样展示这段文字"
            />
          </el-form-item>

          <div v-else-if="configOptionForm.option_mode === 'range'" class="range-panel">
            <div class="field-grid">
              <el-form-item label="最小值">
                <el-input-number
                  v-model="configOptionForm.qty_minimum"
                  :min="0"
                  style="width: 100%"
                />
              </el-form-item>
              <el-form-item label="最大值">
                <el-input-number
                  v-model="configOptionForm.qty_maximum"
                  :min="0"
                  style="width: 100%"
                />
              </el-form-item>
              <el-form-item label="步长">
                <el-input-number v-model="configOptionForm.qty_step" :min="1" style="width: 100%" />
              </el-form-item>
              <el-form-item label="单位">
                <el-input v-model.trim="configOptionForm.unit" placeholder="如 GB" />
              </el-form-item>
              <el-form-item label="默认值">
                <el-input-number
                  v-model="configOptionForm.default_value"
                  :min="0"
                  style="width: 100%"
                />
              </el-form-item>
              <el-form-item label="提交字段名">
                <el-input v-model.trim="configOptionForm.submit_field" placeholder="留空同字段名" />
              </el-form-item>
            </div>
          </div>

          <div v-else class="subitem-panel">
            <div class="subitem-panel__head">
              <strong>子项列表</strong>
              <el-button plain @click="addConfigSubItemRow">新增子项</el-button>
            </div>
            <div class="subitem-grid subitem-grid--header">
              <span>名称</span>
              <span>参数值</span>
              <span>月价</span>
              <span>排序</span>
              <span>操作</span>
            </div>
            <div
              v-for="(row, index) in configOptionSubItemRows"
              :key="row.uid"
              class="subitem-grid"
            >
              <el-input v-model="row.name" placeholder="2GB" />
              <el-input v-model="row.value" placeholder="2" />
              <el-input v-model="row.monthly_price" placeholder="0.00" />
              <el-input-number v-model="row.sort_order" :min="0" controls-position="right" />
              <el-button
                link
                type="danger"
                :disabled="configOptionSubItemRows.length <= 1"
                @click="removeConfigSubItemRow(index)"
              >
                删除
              </el-button>
            </div>
          </div>

          <div class="markup-panel">
            <div class="markup-panel__head">
              <strong>加价设置</strong>
              <el-switch
                v-model="configOptionForm.markup_enabled"
                :disabled="configOptionForm.option_mode === 'text'"
              />
            </div>
            <div v-if="configOptionForm.markup_enabled" class="markup-body">
              <el-radio-group v-model="configOptionForm.markup_mode">
                <el-radio-button value="inherit">跟随上游价</el-radio-button>
                <el-radio-button value="multiplier">按倍率</el-radio-button>
                <el-radio-button value="fixed">固定单价</el-radio-button>
                <el-radio-button value="both">单价 + 附加</el-radio-button>
              </el-radio-group>
              <div class="field-grid">
                <el-form-item
                  v-if="
                    configOptionForm.markup_mode === 'fixed' ||
                    configOptionForm.markup_mode === 'both'
                  "
                  :label="configOptionForm.option_mode === 'range' ? '每单位单价' : '单价'"
                >
                  <el-input-number
                    v-model="configOptionForm.markup_unit_price"
                    :min="0"
                    :step="0.5"
                    :precision="2"
                    style="width: 100%"
                  />
                </el-form-item>
                <el-form-item
                  v-if="
                    configOptionForm.markup_mode === 'multiplier' ||
                    configOptionForm.markup_mode === 'both'
                  "
                  label="倍率"
                >
                  <el-input-number
                    v-model="configOptionForm.markup_multiplier"
                    :min="0"
                    :step="0.1"
                    :precision="2"
                    style="width: 100%"
                  />
                </el-form-item>
                <el-form-item v-if="configOptionForm.markup_mode === 'both'" label="附加金额">
                  <el-input-number
                    v-model="configOptionForm.markup_extra_amount"
                    :min="0"
                    :precision="2"
                    style="width: 100%"
                  />
                </el-form-item>
              </div>
            </div>
          </div>

          <div class="field-grid">
            <el-form-item label="排序">
              <el-input-number v-model="configOptionForm.sort_order" :min="0" style="width: 100%" />
            </el-form-item>
            <el-form-item label="开关">
              <el-checkbox v-model="configOptionForm.required">必填</el-checkbox>
              <el-checkbox v-model="configOptionForm.hidden">隐藏</el-checkbox>
            </el-form-item>
          </div>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="configOptionDrawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="configOptionSubmitting" @click="submitConfigOption">
          保存配置项
        </el-button>
      </template>
    </el-drawer>

    <PricingSyncDialog
      v-model:visible="pricingSyncVisible"
      :product-id="productId"
      :monthly-price="loadedMonthlyPrice"
      :current-prices="{
        quarterly: loadedPrices.quarterly,
        semiannually: loadedPrices.semiannually,
        annually: loadedPrices.annually,
      }"
      @synced="handlePricingSynced"
    />
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useRoute, useRouter } from "vue-router";
import {
  productApi,
  supplierApi,
  type ProductCategoryRecord,
  type ProductConfigMarkup,
  type ProductConfigOption,
  type ProductDescriptionItem,
  type ProductPricingSyncResult,
  type ProductRecord,
  type SupplierRecord,
} from "@/api/products";
import ProductDescriptionEditor from "./components/ProductDescriptionEditor.vue";
import PricingSyncDialog from "./components/PricingSyncDialog.vue";
import { notifyDescriptionSyncResult } from "./components/descriptionSync";

defineOptions({ name: "AdminProductEdit" });

/** 区间型配置项的 option_type 数值集合，与后端 ProductConfigOptionPresenter / 计价层同一张表 */
const RANGE_OPTION_TYPES = [4, 7, 9, 11, 14, 15, 16, 17, 18, 19];

const route = useRoute();
const router = useRouter();

const productId = computed(() => {
  const id = route.params.id;
  return id ? Number(id) : 0;
});
const isEdit = computed(() => productId.value > 0);

const activeSection = ref("basic");

type ConsoleTemplate = "compute" | "port_mapping" | "cdn" | "virtualhost";
type ConfigOptionEditMode = "select" | "range" | "text";

interface ConfigOptionSubItemRow {
  uid: string;
  name: string;
  value: string;
  monthly_price: string;
  sort_order: number;
}

const formRef = ref<FormInstance>();
const submitting = ref(false);

const form = reactive({
  display_name: "",
  product_spec_display: "",
  selected_product_group_key: null as string | null,
  monthly_price: 0,
  quarterly_price: 0,
  semiannually_price: 0,
  annually_price: 0,
  auto_setup: 1,
  status: 1,
  supplier_id: "" as number | string,
  upstream_product_id: "" as number | string,
  console_template: "compute" as ConsoleTemplate,
  config_options: [] as ProductConfigOption[],
  product_discount_group_id: null as number | null,
  description: "",
});

const rules: FormRules = {
  display_name: [{ required: true, message: "请输入商品名称", trigger: "blur" }],
  selected_product_group_key: [{ required: true, message: "请选择所属分类", trigger: "change" }],
};

/** 折扣组 */
const discountGroupLoading = ref(false);
const discountGroupOptions = ref<
  Array<{ id: number; name?: string; code?: string; min_discount_rate?: number | string }>
>([]);

function discountGroupLabel(item: {
  name?: string;
  code?: string;
  id: number;
  min_discount_rate?: number | string;
}) {
  const base = item.name || item.code || String(item.id);
  return item.min_discount_rate !== undefined && item.min_discount_rate !== null
    ? `${base}（最低 ${item.min_discount_rate} 折）`
    : base;
}

async function loadDiscountGroups() {
  discountGroupLoading.value = true;
  try {
    const list = await productApi.discountGroups();
    discountGroupOptions.value = (list || []).map((item) => ({
      id: Number(item.id),
      name: String(item.name || ""),
      code: String(item.code || ""),
      min_discount_rate: item.min_discount_rate,
    }));
  } catch {
    discountGroupOptions.value = [];
  } finally {
    discountGroupLoading.value = false;
  }
}

/** 分类 */
const categoryTree = ref<ProductCategoryRecord[]>([]);

const cascaderProps = {
  value: "option_key",
  label: "label",
  children: "children",
  emitPath: false,
};

function groupLevel(node: ProductCategoryRecord): number {
  const explicit = Number(node.effective_product_group_level || 0);
  if ([1, 2, 3].includes(explicit)) return explicit;
  if (Number(node.third_product_group_id || 0) > 0) return 3;
  if (Number(node.second_product_group_id || 0) > 0) return 2;
  return 1;
}

function groupEffectiveId(node: ProductCategoryRecord): number {
  const explicit = Number(node.effective_product_group_id || 0);
  if (explicit > 0) return explicit;
  const level = groupLevel(node);
  if (level === 3) return Number(node.third_product_group_id || node.id || 0);
  if (level === 2) return Number(node.second_product_group_id || node.id || 0);
  return Number(node.first_product_group_id || node.id || 0);
}

function groupOptionKey(node: ProductCategoryRecord): string {
  const id = groupEffectiveId(node);
  return id > 0 ? `${groupLevel(node)}:${id}` : "";
}

/**
 * 级联选项必须带 `层级:ID` 复合键：一/二/三级分组是三张自增表，裸 ID 必然跨级重号。
 * 二级分组若没有子级则不可选——商品只能挂在三级分类下，选了会得到 422。
 */
function decorateCascader(
  nodes: ProductCategoryRecord[],
): Array<ProductCategoryRecord & { option_key: string; label: string; disabled?: boolean }> {
  return nodes.map((node) => {
    const children = Array.isArray(node.children) ? decorateCascader(node.children) : [];
    const selectable = children.length > 0 || groupLevel(node) === 3;
    const baseLabel = String(node.label ?? node.name ?? "");
    return {
      ...node,
      label: selectable ? baseLabel : `${baseLabel}（需先建三级分类）`,
      option_key: groupOptionKey(node),
      children,
      disabled: !selectable,
    };
  });
}

const categoryCascaderOptions = computed(() => decorateCascader(categoryTree.value));

const flatCategories = computed(() => {
  const result: ProductCategoryRecord[] = [];
  const walk = (nodes: ProductCategoryRecord[]) => {
    nodes.forEach((node) => {
      result.push(node);
      if (node.children) walk(node.children);
    });
  };
  walk(categoryTree.value);
  return result;
});

async function loadCategories() {
  try {
    const response = await productApi.categories();
    categoryTree.value = response.tree || [];
  } catch {
    categoryTree.value = [];
  }
}

/** 定价 */
const pricingPlan = ref("standard");
const pricingPlanOptions = [
  {
    value: "standard",
    label: "不打折（按原价）",
    ratios: { quarterly: 3, semiannually: 6, annually: 12 },
  },
  {
    value: "annual",
    label: "年付 10 个月",
    ratios: { quarterly: 3, semiannually: 6, annually: 10 },
  },
  {
    value: "bulk",
    label: "批量折扣",
    ratios: { quarterly: 2.7, semiannually: 5.1, annually: 8.4 },
  },
  { value: "rule1", label: "规则一", ratios: { quarterly: 3, semiannually: 4.8, annually: 9 } },
  { value: "rule2", label: "规则二", ratios: { quarterly: 2.7, semiannually: 5.1, annually: 9.6 } },
];

function roundPrice(value: number) {
  return Number(value.toFixed(2));
}

function syncPricingCycles() {
  const plan =
    pricingPlanOptions.find((item) => item.value === pricingPlan.value) || pricingPlanOptions[0];
  const monthly = Number(form.monthly_price || 0);
  if (monthly <= 0) {
    ElMessage.warning("请先填写月付价");
    return;
  }
  form.quarterly_price = roundPrice(monthly * plan.ratios.quarterly);
  form.semiannually_price = roundPrice(monthly * plan.ratios.semiannually);
  form.annually_price = roundPrice(monthly * plan.ratios.annually);
  ElMessage.success("已按所选方案换算各周期价格");
}

function hasPositivePrice() {
  return [
    form.monthly_price,
    form.quarterly_price,
    form.semiannually_price,
    form.annually_price,
  ].some((value) => Number(value || 0) > 0);
}

/** 按月价同步 */
const pricingSyncVisible = ref(false);
const pricingSyncResult = ref<ProductPricingSyncResult | null>(null);
const loadedMonthlyPrice = ref(0);
const loadedPrices = reactive({ quarterly: 0, semiannually: 0, annually: 0 });

function snapshotLoadedPricing() {
  loadedMonthlyPrice.value = Number(form.monthly_price || 0);
  loadedPrices.quarterly = Number(form.quarterly_price || 0);
  loadedPrices.semiannually = Number(form.semiannually_price || 0);
  loadedPrices.annually = Number(form.annually_price || 0);
}

function hasUnsavedPricing() {
  return (
    Number(form.monthly_price || 0) !== loadedMonthlyPrice.value ||
    Number(form.quarterly_price || 0) !== loadedPrices.quarterly ||
    Number(form.semiannually_price || 0) !== loadedPrices.semiannually ||
    Number(form.annually_price || 0) !== loadedPrices.annually
  );
}

function openPricingSync() {
  if (!isEdit.value) {
    ElMessage.warning("请先保存商品后再同步价格");
    return;
  }
  if (!(Number(form.monthly_price || 0) > 0)) {
    ElMessage.warning("月付价必须大于 0");
    return;
  }
  // 服务端只认库里的价：先保存未落库的定价，避免「按 A 预览、按 B 落库」
  if (hasUnsavedPricing()) {
    ElMessage.warning("定价有未保存的修改，请先保存再同步");
    return;
  }
  pricingSyncVisible.value = true;
}

function handlePricingSynced(result: ProductPricingSyncResult) {
  const pricing = (result.pricing || {}) as Record<string, unknown>;
  const readPrice = (cycle: string, current: number) => {
    const value = pricing[cycle];
    if (value === undefined || value === null || value === "") return current;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : current;
  };
  form.monthly_price = readPrice("monthly", form.monthly_price);
  form.quarterly_price = readPrice("quarterly", form.quarterly_price);
  form.semiannually_price = readPrice("semiannually", form.semiannually_price);
  form.annually_price = readPrice("annually", form.annually_price);
  snapshotLoadedPricing();
  pricingSyncResult.value = result;
  if (result.updated.length) ElMessage.success(`已覆盖 ${result.updated.length} 个周期`);
  if (result.skipped.length) ElMessage.warning(`跳过 ${result.skipped.length} 个周期`);
}

/** 上游供应商 */
const supplierLoading = ref(false);
const supplierOptions = ref<SupplierRecord[]>([]);
const supplierProductLoading = ref(false);
/** 换供应商会连打多个请求，用序号只认最后一次 */
let supplierReqSeq = 0;
const supplierProductRaw = ref<Array<{ id: number; name: string; group: string }>>([]);

const supplierCascaderProps = {
  value: "value",
  label: "label",
  children: "children",
  emitPath: false,
};

const supplierProductOptions = computed(() => {
  const groups = new Map<string, Array<{ value: number; label: string }>>();
  supplierProductRaw.value.forEach((item) => {
    const key = item.group || "默认分组";
    const list = groups.get(key) || [];
    list.push({ value: item.id, label: `#${item.id} · ${item.name}` });
    groups.set(key, list);
  });
  return Array.from(groups.entries()).map(([label, children], index) => ({
    label,
    value: `supplier-group-${index}`,
    children,
  }));
});

/** 插件 key 的中文名：取自 provider-types，取不到才退回 key */
const providerTypeLabels = ref<Record<string, string>>({});

async function loadProviderTypeLabels() {
  try {
    const list = await supplierApi.providerTypes();
    providerTypeLabels.value = Object.fromEntries(
      (list || []).map((item) => [String(item.value), String(item.label || item.value)]),
    );
  } catch {
    providerTypeLabels.value = {};
  }
}

function supplierOptionLabel(row: SupplierRecord) {
  const key = String(row.upstream_binding?.provider_key || row.provider_key || "");
  const typeLabel = key ? providerTypeLabels.value[key] || "" : "";
  const name = String(row.name || row.id || "-");
  return typeLabel ? `${name}（${typeLabel}）` : name;
}

function normalizeSupplierProducts(response: unknown) {
  const record = (response && typeof response === "object" ? response : {}) as Record<
    string,
    unknown
  >;
  const list = Array.isArray(record.products)
    ? record.products
    : Array.isArray(record.list)
      ? record.list
      : Array.isArray(response)
        ? response
        : [];
  return (list as Array<Record<string, unknown>>)
    .map((item) => ({
      id: Number(item.id || item.product_id || 0),
      name: String(item.name || item.product_name || item.display_name || "-"),
      group: String(
        item.remote_group_name || item.group_name || item.type_label || item.type_name || "",
      ),
    }))
    .filter((item) => item.id > 0);
}

async function loadSuppliers() {
  supplierLoading.value = true;
  try {
    const response = await supplierApi.list({ status: 1, page: 1, page_size: 100 });
    supplierOptions.value = response.list || [];
  } catch {
    supplierOptions.value = [];
  } finally {
    supplierLoading.value = false;
  }
}

function handleSupplierChange(value: unknown) {
  form.supplier_id = typeof value === "number" || typeof value === "string" ? value : "";
  form.upstream_product_id = "";
  supplierProductRaw.value = [];
  if (form.supplier_id) void loadSupplierProducts(form.supplier_id, true);
}

async function loadSupplierProducts(supplierId: string | number, notify = false) {
  if (!supplierId) return;
  const current = ++supplierReqSeq;
  supplierProductLoading.value = true;
  try {
    const response = await supplierApi.products(supplierId);
    // 慢网下 A 的响应可能晚于 B：序号不符，或用户已改成别的供应商，都不落地
    if (current !== supplierReqSeq) return;
    if (String(form.supplier_id) !== String(supplierId)) return;
    supplierProductRaw.value = normalizeSupplierProducts(response);
    // 已绑定的上游商品若不在同步结果里，补一条占位，否则级联显示空白
    if (form.upstream_product_id) {
      const exists = supplierProductRaw.value.some(
        (item) => String(item.id) === String(form.upstream_product_id),
      );
      if (!exists) {
        supplierProductRaw.value.unshift({
          id: Number(form.upstream_product_id),
          name: `已绑定商品 #${form.upstream_product_id}`,
          group: "当前绑定",
        });
      }
    }
  } catch {
    if (notify) ElMessage.error("同步上游商品失败");
  } finally {
    supplierProductLoading.value = false;
  }
}

/** 商品详情 → 表单 */
function toPlainRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function normalizeConsoleTemplate(value: unknown): ConsoleTemplate {
  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  // cdn / virtualhost 必须原样保留：归一成 compute 会让这类商品进错控制台，保存还会覆盖库里的值
  if (text === "cdn" || text === "port_mapping" || text === "virtualhost") return text;
  return "compute";
}

function normalizeMarkup(raw: unknown): ProductConfigMarkup {
  const source = toPlainRecord(raw);
  const mode = String(source.mode || "inherit");
  const valid = ["inherit", "multiplier", "fixed", "both"];
  return {
    enabled: Boolean(source.enabled ?? false),
    mode: (valid.includes(mode) ? mode : "inherit") as ProductConfigMarkup["mode"],
    multiplier: Number(source.multiplier ?? 1) || 1,
    unit_price: Number(source.unit_price ?? 0) || 0,
    extra_amount: Number(source.extra_amount ?? 0) || 0,
  };
}

async function loadProductDetail() {
  try {
    const response = await productApi.detail(productId.value);
    const product = toPlainRecord(response?.product);
    const display = toPlainRecord(product.display);
    const classification = toPlainRecord(product.classification);
    const pricing = toPlainRecord(product.pricing);
    const pricingItems = toPlainRecord(pricing.items);
    const configuration = toPlainRecord(product.configuration);
    const provisioning = toPlainRecord(product.provisioning);
    const lifecycle = toPlainRecord(product.lifecycle);
    const binding = toPlainRecord(product.upstream_binding);

    const detail: ProductRecord = {
      id: productId.value,
      ...product,
      ...classification,
      display_name: String(display.display_name || display.product_display_name || ""),
      product_spec_display: String(
        display.product_spec_display || display.cpu_memory_display || "",
      ),
      product_discount_group_id:
        (product.product_discount_group_id as number | string | null) ?? null,
      console_template: String(configuration.console_template || "compute"),
      config_options: Array.isArray(configuration.config_options)
        ? (configuration.config_options as ProductConfigOption[])
        : [],
    };

    form.display_name = String(
      detail.custom_display_name || detail.display_name || detail.product_display_name || "",
    );
    form.product_spec_display = String(detail.product_spec_display || "");
    form.selected_product_group_key = groupOptionKey(detail as ProductCategoryRecord) || null;
    form.monthly_price = Number(pricingItems.monthly ?? pricing.monthly ?? 0) || 0;
    form.quarterly_price = Number(pricingItems.quarterly ?? 0) || 0;
    form.semiannually_price = Number(pricingItems.semiannually ?? 0) || 0;
    form.annually_price = Number(pricingItems.annually ?? 0) || 0;
    form.auto_setup = Number(provisioning.auto_setup ?? 1);
    form.status = Number(lifecycle.status ?? 1);
    form.supplier_id = (binding.supplier_id as number | string) || "";
    form.upstream_product_id = (binding.upstream_product_id as number | string) || "";
    form.console_template = normalizeConsoleTemplate(detail.console_template);
    form.config_options = normalizeConfigOptions(detail.config_options);
    form.product_discount_group_id =
      Number(
        detail.product_discount_group_id || toPlainRecord(product.product_discount_group).id || 0,
      ) || null;
    form.description = String(display.description || "");

    snapshotLoadedPricing();
    if (form.supplier_id) void loadSupplierProducts(form.supplier_id);
  } catch {
    ElMessage.error("加载商品详情失败");
  }
}

/** 描述 */
const descriptionLoading = ref(false);
const descriptionAutoHtml = ref("");
const descriptionAutoItems = ref<ProductDescriptionItem[]>([]);
const descriptionSource = ref("empty");
const descriptionAutoSync = ref(0);
const descriptionSyncing = ref(false);

async function loadProductDescription() {
  if (!isEdit.value) return;
  descriptionLoading.value = true;
  try {
    const detail = await productApi.description(productId.value);
    descriptionAutoHtml.value = String(detail?.auto_html || "");
    descriptionAutoItems.value = Array.isArray(detail?.auto_items) ? detail.auto_items : [];
    descriptionSource.value = String(detail?.source || "empty");
    descriptionAutoSync.value = Number(detail?.description_sync_enabled || 0);
  } catch {
    descriptionAutoHtml.value = "";
    descriptionAutoItems.value = [];
    descriptionSource.value = "empty";
  } finally {
    descriptionLoading.value = false;
  }
}

async function syncDescriptionFromUpstream() {
  if (!isEdit.value) return;
  descriptionSyncing.value = true;
  try {
    const result = await productApi.syncDescription(productId.value);
    // 同步写的是 products.description，只重拉只读数据不会更新编辑器里的原文
    await Promise.all([loadProductDetail(), loadProductDescription()]);
    notifyDescriptionSyncResult(result);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    descriptionSyncing.value = false;
  }
}

async function handleDescriptionAutoSyncChange(value: unknown) {
  const enabled = Number(value) === 1 ? 1 : 0;
  try {
    await productApi.updateDescriptionAutoSync({ product_ids: [productId.value], enabled });
    ElMessage.success(enabled ? "已开启描述自动同步" : "已关闭描述自动同步");
  } catch {
    await loadProductDescription();
  }
}

/** 配置项 */
const configOptionDrawerVisible = ref(false);
const configOptionSubmitting = ref(false);
const configOptionEditingIndex = ref(-1);
const configTemplateLoading = ref(false);
const configOptionSubItemRows = ref<ConfigOptionSubItemRow[]>([]);

const configOptionForm = reactive({
  name: "",
  field: "",
  option_mode: "select" as ConfigOptionEditMode,
  parameter: "",
  description: "",
  suffix_text: "",
  qty_minimum: 0,
  qty_maximum: 0,
  qty_step: 1,
  unit: "",
  default_value: 0,
  submit_field: "",
  text_content: "",
  advanced: true,
  required: true,
  hidden: false,
  sort_order: 0,
  markup_enabled: false,
  markup_mode: "inherit" as ProductConfigMarkup["mode"],
  markup_multiplier: 1,
  markup_unit_price: 0,
  markup_extra_amount: 0,
});

function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function isRangeOptionType(value: unknown): boolean {
  if (
    String(value ?? "")
      .trim()
      .toLowerCase() === "quantity"
  )
    return true;
  return RANGE_OPTION_TYPES.includes(Number(value));
}

function normalizeConfigOptionMode(row: ProductConfigOption): ConfigOptionEditMode {
  const mode = String(row.option_mode || "").trim();
  if (mode === "text" || mode === "range" || mode === "select") return mode;
  if (row.text_content) return "text";
  if (isRangeOptionType(row.option_type) || toNumber(row.qty_maximum) > 0) return "range";
  return "select";
}

function normalizeConfigOptions(value: unknown): ProductConfigOption[] {
  const items = Array.isArray(value) ? value : [];
  return items.map((itemValue, index) => {
    const item = toPlainRecord(itemValue) as ProductConfigOption;
    const field = String(item.field || `option_${index + 1}`).trim();
    const name = String(item.name || item.option_name || field).trim();
    return {
      ...item,
      uid: String(item.uid || `${field}-${index}`),
      field,
      name,
      option_name: name,
      option_mode: normalizeConfigOptionMode({ ...item, field, name }),
      parameter: String(item.parameter || ""),
      sub: Array.isArray(item.sub) ? item.sub : [],
      sub_items: Array.isArray(item.sub_items)
        ? item.sub_items
        : Array.isArray(item.sub)
          ? item.sub
          : [],
      markup: item.markup ? normalizeMarkup(item.markup) : null,
      required: Boolean(item.required ?? true),
      hidden: Boolean(item.hidden ?? false),
      sort_order: Number(item.sort_order || index + 1),
    };
  });
}

/** el-table 的 row 在类型层是 DefaultRow，这里收口一次断言，模板里就不必写 as */
function configRow(row: unknown) {
  return row as ProductConfigOption;
}

function configOptionModeLabel(item: ProductConfigOption) {
  const mode = normalizeConfigOptionMode(item);
  if (mode === "text") return "文字提示";
  if (mode === "range") {
    const min = toNumber(item.qty_minimum);
    const max = toNumber(item.qty_maximum);
    const unit = String(item.unit || "").trim();
    return max > 0 ? `数量范围 ${min}~${max}${unit}` : "数量范围（未配置上限）";
  }
  return "单选";
}

/** 列表里的加价摘要：与抽屉里的单一来源保持同一套口径 */
function configMarkupLabel(item: ProductConfigOption) {
  if (normalizeConfigOptionMode(item) === "text") return "—";
  const markup = item.markup ? normalizeMarkup(item.markup) : null;
  if (!markup || !markup.enabled || markup.mode === "inherit") return "跟随上游价";
  if (markup.mode === "multiplier") return `倍率 ×${markup.multiplier}`;
  if (markup.mode === "fixed") return `单价 ¥${markup.unit_price}`;
  return `¥${markup.unit_price} 起 + ×${markup.multiplier}`;
}

function createConfigSubItemRow(
  item: Record<string, unknown> = {},
  index = 0,
): ConfigOptionSubItemRow {
  const pricing = toPlainRecord(item.pricing);
  const monthlyPrice = item.monthly_price ?? item.monthly ?? pricing.monthly;
  return {
    uid: String(item.uid || `sub-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`),
    name: String(item.label || item.option_name || item.name || "").trim(),
    // 传参值取上游真实提交值(value)，option_name_first 在旧数据里等于自增 id
    value: String(item.value ?? item.option_name_first ?? "").trim(),
    monthly_price:
      monthlyPrice === "" || monthlyPrice === undefined || monthlyPrice === null
        ? "0.00"
        : String(monthlyPrice),
    sort_order: Number(item.sort_order || index + 1),
  };
}

function resetConfigOptionForm() {
  Object.assign(configOptionForm, {
    name: "",
    field: "",
    option_mode: "select",
    parameter: "",
    description: "",
    suffix_text: "",
    qty_minimum: 0,
    qty_maximum: 0,
    qty_step: 1,
    unit: "",
    default_value: 0,
    submit_field: "",
    text_content: "",
    advanced: true,
    required: true,
    hidden: false,
    sort_order: form.config_options.length + 1,
    markup_enabled: false,
    markup_mode: "inherit",
    markup_multiplier: 1,
    markup_unit_price: 0,
    markup_extra_amount: 0,
  });
  configOptionSubItemRows.value = [createConfigSubItemRow({}, 0)];
}

function resolveTextContentFallback(row: ProductConfigOption): string {
  const source = Array.isArray(row.sub_items) && row.sub_items.length ? row.sub_items : row.sub;
  const firstSub = Array.isArray(source) ? toPlainRecord(source[0]) : {};
  const fromSub = String(firstSub.option_name || firstSub.label || "").trim();
  if (fromSub) return fromSub;
  const firstPair = String(row.parameter || "").split(",")[0] || "";
  const parts = firstPair.split("|");
  return String(parts[1] ?? parts[0] ?? "").trim();
}

function parseConfigSubItems(rawValue: string) {
  return rawValue
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item, index) => {
      const idx = item.indexOf("|");
      const value = idx >= 0 ? item.slice(0, idx).trim() : item.trim();
      const label = idx >= 0 ? item.slice(idx + 1).trim() : "";
      return { value: value || label, label: label || value, sort_order: index + 1 };
    });
}

function openConfigOptionDrawer(row?: ProductConfigOption, index = -1) {
  configOptionEditingIndex.value = index;
  if (row) {
    const markup = normalizeMarkup(row.markup);
    const mode = normalizeConfigOptionMode(row);
    Object.assign(configOptionForm, {
      name: row.name || row.option_name || "",
      field: row.field || "",
      option_mode: mode,
      parameter: row.parameter || "",
      description: String(row.description || "").trim(),
      suffix_text: String(row.suffix_text || "").trim(),
      qty_minimum: toNumber(row.qty_minimum),
      qty_maximum: toNumber(row.qty_maximum),
      qty_step: Math.max(1, toNumber(row.qty_step ?? row.qty_stage, 1)),
      unit: String(row.unit || "").trim(),
      default_value: toNumber(row.default_value),
      submit_field: String(row.submit_field || row.field || "").trim(),
      text_content:
        String(row.text_content || "").trim() ||
        (mode === "text" ? resolveTextContentFallback(row) : ""),
      advanced: Boolean(row.advanced ?? true),
      required: Boolean(row.required ?? true),
      hidden: Boolean(row.hidden ?? false),
      sort_order: Number(row.sort_order || index + 1),
      markup_enabled: markup.enabled,
      markup_mode: markup.mode,
      markup_multiplier: markup.multiplier,
      markup_unit_price: markup.unit_price,
      markup_extra_amount: markup.extra_amount,
    });
    const sourceSubItems =
      Array.isArray(row.sub_items) && row.sub_items.length
        ? row.sub_items
        : Array.isArray(row.sub)
          ? row.sub
          : [];
    const rows = sourceSubItems.length
      ? sourceSubItems.map((item) => toPlainRecord(item))
      : parseConfigSubItems(String(row.parameter || ""));
    configOptionSubItemRows.value = rows.length
      ? rows.map((item, itemIndex) => createConfigSubItemRow(item, itemIndex))
      : [createConfigSubItemRow({}, 0)];
  } else {
    resetConfigOptionForm();
  }
  configOptionDrawerVisible.value = true;
}

function handleConfigOptionModeChange(value: unknown) {
  const mode = String(value || "select");
  configOptionForm.option_mode = mode === "range" || mode === "text" ? mode : "select";
  if (configOptionForm.option_mode === "select" && !configOptionSubItemRows.value.length) {
    configOptionSubItemRows.value = [createConfigSubItemRow({}, 0)];
  }
}

function addConfigSubItemRow() {
  configOptionSubItemRows.value.push(
    createConfigSubItemRow({}, configOptionSubItemRows.value.length),
  );
}

function removeConfigSubItemRow(index: number) {
  if (configOptionSubItemRows.value.length <= 1) return;
  configOptionSubItemRows.value.splice(index, 1);
}

function buildConfigSubItemsFromRows() {
  const rows = configOptionSubItemRows.value
    .map((row, index) => ({
      ...row,
      name: row.name.trim(),
      value: row.value.trim(),
      sort_order: Number(row.sort_order || index + 1),
      monthly_price: String(row.monthly_price ?? "").trim(),
    }))
    .filter((row) => row.name || row.value);

  if (rows.some((row) => !row.name || !row.value)) {
    throw new Error("子项的名称与参数值都必须填写");
  }

  return rows.map((row, index) => {
    const amount = Number(row.monthly_price || 0);
    const monthly = Number.isFinite(amount) ? amount.toFixed(2) : "0.00";
    return {
      id: row.value || index,
      value: row.value,
      label: row.name,
      option_name: row.name,
      option_name_first: row.value,
      monthly,
      monthly_price: monthly,
      pricing: { monthly },
      sort_order: row.sort_order || index + 1,
      hidden: 0,
    };
  });
}

function buildMarkupPayload(): ProductConfigMarkup | null {
  // inherit 等同未启用，不写入 markup，保持数据干净
  if (!configOptionForm.markup_enabled || configOptionForm.markup_mode === "inherit") return null;
  return {
    enabled: true,
    mode: configOptionForm.markup_mode,
    multiplier: Number(configOptionForm.markup_multiplier) || 1,
    unit_price: Number(configOptionForm.markup_unit_price) || 0,
    extra_amount: Number(configOptionForm.markup_extra_amount) || 0,
  };
}

function submitConfigOption() {
  const name = configOptionForm.name.trim();
  const field = configOptionForm.field.trim();
  const mode = configOptionForm.option_mode;
  if (!name || !field) {
    ElMessage.warning("配置项名称与字段名必填");
    return;
  }

  let subItems: ReturnType<typeof buildConfigSubItemsFromRows> = [];
  if (mode === "select") {
    try {
      subItems = buildConfigSubItemsFromRows();
    } catch (error) {
      ElMessage.warning(error instanceof Error ? error.message : "请检查子项");
      return;
    }
  }
  const parameter = subItems.length
    ? subItems.map((item) => `${item.value}|${item.label}`).join(",")
    : configOptionForm.parameter.trim();
  if (mode === "select" && !parameter) {
    ElMessage.warning("单选配置项至少需要一个子项");
    return;
  }
  if (mode === "text" && !configOptionForm.text_content.trim()) {
    ElMessage.warning("文字提示项必须填写提示内容");
    return;
  }
  if (mode === "range" && toNumber(configOptionForm.qty_maximum) <= 0) {
    ElMessage.warning("数量范围必须填写最大值");
    return;
  }

  configOptionSubmitting.value = true;
  const qtyStep = Math.max(1, toNumber(configOptionForm.qty_step, 1));
  const payload: ProductConfigOption = {
    uid: `${field}-${Date.now()}`,
    source: "manual",
    field,
    name,
    option_name: name,
    option_mode: mode,
    // option_type 必须是下游认的整数值：4=数量型、1=选择型、0=提示（text 靠 option_mode 判定）
    option_type: mode === "range" ? 4 : mode === "text" ? 0 : 1,
    parameter,
    sub: subItems,
    sub_items: subItems,
    markup: mode === "text" ? null : buildMarkupPayload(),
    description: configOptionForm.description.trim(),
    suffix_text: configOptionForm.suffix_text.trim(),
    qty_minimum: mode === "range" ? toNumber(configOptionForm.qty_minimum) : 0,
    qty_maximum: mode === "range" ? toNumber(configOptionForm.qty_maximum) : 0,
    qty_step: mode === "range" ? qtyStep : 1,
    qty_stage: mode === "range" ? qtyStep : 1,
    unit: mode === "range" ? configOptionForm.unit.trim() : "",
    default_value: mode === "range" ? toNumber(configOptionForm.default_value) : "",
    submit_field: configOptionForm.submit_field.trim() || field,
    text_content: mode === "text" ? configOptionForm.text_content.trim() : "",
    advanced: Boolean(configOptionForm.advanced),
    required: mode === "text" ? false : Boolean(configOptionForm.required),
    hidden: Boolean(configOptionForm.hidden),
    sort_order: Number(configOptionForm.sort_order || form.config_options.length + 1),
  };

  if (configOptionEditingIndex.value >= 0) {
    form.config_options.splice(configOptionEditingIndex.value, 1, payload);
  } else {
    form.config_options.push(payload);
  }
  configOptionDrawerVisible.value = false;
  configOptionSubmitting.value = false;
}

function removeConfigOption(index: number) {
  form.config_options.splice(index, 1);
}

function serializeConfigOptions(options: ProductConfigOption[]) {
  return options.map((item, index) => {
    const markup = item.markup ? normalizeMarkup(item.markup) : null;
    const mode = normalizeConfigOptionMode(item);
    const base = {
      ...item,
      name: String(item.name || item.option_name || item.field || "").trim(),
      option_name: String(item.option_name || item.name || item.field || "").trim(),
      field: String(item.field || "").trim(),
      option_mode: mode,
      // 范围型与提示型字段必须原样回传：丢了 qty_maximum 会退化成 0~9999 滑块
      qty_minimum: mode === "range" ? toNumber(item.qty_minimum) : 0,
      qty_maximum: mode === "range" ? toNumber(item.qty_maximum) : 0,
      qty_step: mode === "range" ? Math.max(1, toNumber(item.qty_step, 1)) : 1,
      unit: mode === "range" ? String(item.unit || "").trim() : "",
      submit_field: String(item.submit_field || item.field || "").trim(),
      text_content: mode === "text" ? String(item.text_content || "").trim() : "",
      parameter: String(item.parameter || "").trim(),
      required: mode === "text" ? false : Boolean(item.required),
      hidden: Boolean(item.hidden),
      sort_order: Number(item.sort_order || index + 1),
    };
    if (markup && markup.enabled && mode !== "text") return { ...base, markup };
    const { markup: _omit, ...rest } = base;
    return rest;
  });
}

async function pullConfigTemplate() {
  if (!form.supplier_id || !form.upstream_product_id) {
    ElMessage.warning("请先绑定上游供应商与商品");
    return;
  }
  configTemplateLoading.value = true;
  try {
    const response = await supplierApi.productConfigTemplate(
      form.supplier_id,
      form.upstream_product_id,
    );
    const options = Array.isArray(response?.config_options) ? response.config_options : [];
    form.config_options = normalizeConfigOptions(options);
    ElMessage.success("已拉取上游配置模板");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    configTemplateLoading.value = false;
  }
}

/** 提交 */
function buildGroupPayload(key: string | null): Record<string, number | null> {
  const matched = flatCategories.value.find((item) => groupOptionKey(item) === String(key || ""));
  if (!matched)
    return {
      first_product_group_id: null,
      second_product_group_id: null,
      third_product_group_id: null,
    };
  const level = groupLevel(matched);
  return {
    first_product_group_id: Number(matched.first_product_group_id || 0) || null,
    second_product_group_id:
      Number(matched.second_product_group_id || (level === 2 ? matched.id : 0) || 0) || null,
    third_product_group_id:
      Number(matched.third_product_group_id || (level === 3 ? matched.id : 0) || 0) || null,
  };
}

function resolveCustomDisplayNamePayload() {
  const value = String(form.display_name || "").trim();
  if (!value) return null;
  const specName = String(form.product_spec_display || "").trim();
  return specName && value === specName ? null : value;
}

/** 报错若落在没打开的页签上等于没报，先把出错字段所在页签切出来 */
const TAB_BY_FIELD: Record<string, string> = {
  display_name: "basic",
  selected_product_group_key: "basic",
};

async function validateForm() {
  try {
    await formRef.value?.validate();
    return true;
  } catch (error) {
    // Element Plus 拒绝时给的是 { prop: [...] } 对象；旧版/手动调用可能是数组，两种都接住
    const prop = Array.isArray(error)
      ? String((error[0] as { prop?: string } | undefined)?.prop || "")
      : String(Object.keys((error || {}) as Record<string, unknown>)[0] || "");
    const tab = TAB_BY_FIELD[prop];
    if (tab) activeSection.value = tab;
    return false;
  }
}

async function submit() {
  if (!(await validateForm())) return;
  if (!hasPositivePrice()) {
    activeSection.value = "pricing";
    ElMessage.warning("至少填写一个周期的价格");
    return;
  }
  const groupPayload = buildGroupPayload(form.selected_product_group_key);
  if (!Number(groupPayload.third_product_group_id || 0)) {
    activeSection.value = "basic";
    ElMessage.warning("商品必须挂在三级分类下");
    return;
  }

  submitting.value = true;
  try {
    const payload = {
      custom_display_name: resolveCustomDisplayNamePayload(),
      ...groupPayload,
      pricing: {
        monthly: form.monthly_price,
        quarterly: form.quarterly_price,
        semiannually: form.semiannually_price,
        annually: form.annually_price,
      },
      auto_setup: form.auto_setup,
      status: form.status,
      console_template: form.console_template,
      upstream_binding: {
        supplier_id: form.supplier_id || undefined,
        upstream_product_id: form.upstream_product_id || undefined,
      },
      config_options: serializeConfigOptions(form.config_options),
      product_discount_group_id: form.product_discount_group_id || null,
      // 留空提交空串，后端落库为 null 并回落到按规格自动生成
      description: form.description,
    };
    if (isEdit.value) {
      await productApi.update(productId.value, payload);
      ElMessage.success("商品已更新");
    } else {
      await productApi.create(payload);
      ElMessage.success("商品已创建");
    }
    goBack();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

function goBack() {
  router.push({ name: "AdminProductCatalog" });
}

onMounted(async () => {
  await Promise.all([
    loadCategories(),
    loadSuppliers(),
    loadDiscountGroups(),
    loadProviderTypeLabels(),
  ]);
  if (isEdit.value) await loadProductDetail();
  await loadProductDescription();
});
</script>

<style lang="scss" scoped>
/* 卡片主体是 grid（page.scss 只定了行）：列必须显式收窄，否则表格的 min-content 会把整行撑出卡片 */
.page-content :deep(.el-card__body) {
  grid-template-columns: minmax(0, 1fr);
}

.edit-form {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

/* 页签占满卡片剩余高度，正文自己滚动，工具栏与页签头固定 */
.edit-tabs {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;

  :deep(.el-tabs__header) {
    flex-shrink: 0;
    margin-bottom: 16px;
  }

  :deep(.el-tabs__content) {
    flex: 1 1 auto;
    min-height: 0;
    /* el-row 的负边距会在滚动容器里撑出横向滚动条，纵向滚动由这里负责 */
    overflow-x: hidden;
    overflow-y: auto;
  }

  :deep(.el-tab-pane) {
    height: 100%;
  }
}

.pricing-sync-result {
  margin-bottom: 16px;
}

.result-list {
  padding-left: 18px;
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.7;
}

.supplier-product-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.config-table {
  width: 100%;
}

/* 表格里的「名称 + 字段名」复合单元格 */
.config-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.config-cell__title {
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.config-cell__sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.config-flags {
  display: flex;
  gap: 6px;
  align-items: center;
}

.description-pane {
  min-height: 240px;
}

.drawer-body {
  padding-bottom: 8px;
}

/* 抽屉内两列字段（与设置页同栅格节奏） */
.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
}

.range-panel {
  padding: 12px;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
}

.subitem-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.subitem-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.subitem-grid {
  display: grid;
  grid-template-columns: 1.3fr 1fr 0.85fr 0.7fr 0.55fr;
  gap: 8px;
  align-items: center;
}

.subitem-grid--header {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.markup-panel {
  padding: 12px;
  margin-top: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.markup-panel__head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.markup-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;

  /* 选项组别拉满整行，下面的栅格仍需占满 */
  :deep(.el-radio-group) {
    align-self: flex-start;
  }
}
</style>
