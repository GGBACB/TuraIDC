<template>
  <div class="page-container">
    <el-tabs v-model="activeTab" class="page-tabs">
      <!-- 代理组 -->
      <el-tab-pane label="代理组" name="agent-groups" lazy>
        <el-card class="page-content tab-card" shadow="never">
          <div class="page-toolbar">
            <div class="page-toolbar__left">
              <span class="cell-sub">共 {{ agentGroups.length }} 个分组</span>
            </div>
            <div class="page-toolbar__right">
              <el-button v-if="canManage" type="primary" @click="openAgentGroupDialog()">
                <el-icon><Plus /></el-icon>
                新增代理组
              </el-button>
            </div>
          </div>

          <div class="page-table-wrapper">
            <el-table
              v-loading="loadingAgentGroups"
              class="page-table"
              :data="agentGroups"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="排序" width="84" align="center">
                <template #default="scope">{{ fieldValue(scope.row.sort_order) }}</template>
              </el-table-column>
              <el-table-column label="代理组" min-width="220">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ fieldValue(scope.row.name) }}</span>
                      <span class="cell-main__sub">{{ fieldValue(scope.row.code) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="全局折扣率" width="120">
                <template #default="scope">
                  {{ hasRate(scope.row.default_discount_rate) ? formatPercent(scope.row.default_discount_rate) : "-" }}
                </template>
              </el-table-column>
              <el-table-column label="状态" width="100" align="center">
                <template #default="scope">
                  <el-tag :type="Number(scope.row.status) === 1 ? 'success' : 'info'" effect="light">
                    {{ Number(scope.row.status) === 1 ? "启用" : "停用" }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="备注" min-width="180" show-overflow-tooltip>
                <template #default="scope">{{ fieldValue(scope.row.remark) }}</template>
              </el-table-column>
              <el-table-column label="更新时间" width="165">
                <template #default="scope">
                  <span class="cell-sub cell-nowrap">{{ formatDateTime(scope.row.updated_at) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="120" fixed="right" align="center">
                <template #default="scope">
                  <div v-if="canManage" class="row-actions">
                    <el-button link type="primary" @click="openAgentGroupDialog(scope.row as AgentGroupRecord)">编辑</el-button>
                    <el-button link type="danger" @click="removeAgentGroup(scope.row as AgentGroupRecord)">删除</el-button>
                  </div>
                  <span v-else>-</span>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="还没有代理组" :image-size="90" />
              </template>
            </el-table>
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 商品折扣组 -->
      <el-tab-pane label="商品折扣组" name="product-groups" lazy>
        <el-card class="page-content tab-card" shadow="never">
          <div class="page-toolbar">
            <div class="page-toolbar__left">
              <span class="cell-sub">共 {{ productGroups.length }} 个分组</span>
            </div>
            <div class="page-toolbar__right">
              <el-button v-if="canManage" type="primary" @click="openProductGroupDialog()">
                <el-icon><Plus /></el-icon>
                新增折扣组
              </el-button>
            </div>
          </div>

          <div class="page-table-wrapper">
            <el-table
              v-loading="loadingProductGroups"
              class="page-table"
              :data="productGroups"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="排序" width="84" align="center">
                <template #default="scope">{{ fieldValue(scope.row.sort_order) }}</template>
              </el-table-column>
              <el-table-column label="商品折扣组" min-width="220">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ fieldValue(scope.row.name) }}</span>
                      <span class="cell-main__sub">{{ fieldValue(scope.row.code) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="最低折扣率" width="120">
                <template #default="scope">
                  <el-tag type="primary" effect="light" size="small">
                    {{ formatPercent(scope.row.min_discount_rate) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="成本占比" width="110">
                <template #default="scope">
                  <el-tag type="warning" effect="light" size="small">
                    {{ formatPercent(scope.row.cost_rate) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="状态" width="100" align="center">
                <template #default="scope">
                  <el-tag :type="Number(scope.row.status) === 1 ? 'success' : 'info'" effect="light">
                    {{ Number(scope.row.status) === 1 ? "启用" : "停用" }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="备注" min-width="160" show-overflow-tooltip>
                <template #default="scope">{{ fieldValue(scope.row.remark) }}</template>
              </el-table-column>
              <el-table-column label="更新时间" width="165">
                <template #default="scope">
                  <span class="cell-sub cell-nowrap">{{ formatDateTime(scope.row.updated_at) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="120" fixed="right" align="center">
                <template #default="scope">
                  <div v-if="canManage" class="row-actions">
                    <el-button link type="primary" @click="openProductGroupDialog(scope.row as ProductDiscountGroupRecord)">编辑</el-button>
                    <el-button link type="danger" @click="removeProductGroup(scope.row as ProductDiscountGroupRecord)">删除</el-button>
                  </div>
                  <span v-else>-</span>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="还没有商品折扣组" :image-size="90" />
              </template>
            </el-table>
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 折扣矩阵 -->
      <el-tab-pane label="折扣矩阵" name="matrix" lazy>
        <el-card class="page-content tab-card" shadow="never">
          <div class="page-toolbar">
            <div class="page-toolbar__left">
              <span class="cell-sub matrix-hint">
                行为商品折扣组，列为代理组。折扣率按百分比填写（100 表示原价、90 表示九折），
                不得低于所属折扣组的最低折扣率；留空的格子不提交、已保存的折扣不受影响，
                要取消某组合的折扣请填 100。
              </span>
            </div>
            <div class="page-toolbar__right">
              <el-button :loading="loadingMatrix" @click="loadMatrix">重新加载</el-button>
              <el-button v-if="canManage" type="primary" :loading="savingMatrix" @click="saveMatrix">
                保存矩阵
              </el-button>
            </div>
          </div>

          <div v-if="matrixReady" class="page-table-wrapper">
            <el-table
              v-loading="loadingMatrix"
              class="page-table"
              :data="matrixRows"
              row-key="id"
              height="100%"
              border
            >
              <el-table-column label="商品折扣组" min-width="200" fixed="left">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ fieldValue(scope.row.name) }}</span>
                      <span class="cell-main__sub">
                        最低 {{ formatPercent(scope.row.min_discount_rate) }}
                      </span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column
                v-for="group in agentGroups"
                :key="group.id"
                :label="fieldValue(group.name)"
                min-width="150"
                align="center"
              >
                <template #default="scope">
                  <el-input-number
                    v-model="matrixModel[cellKey(scope.row.id, group.id)]"
                    size="small"
                    :min="0"
                    :max="100"
                    :step="1"
                    :precision="2"
                    :controls="false"
                    :disabled="!canManage"
                    placeholder="不设折扣"
                    style="width: 100%"
                  />
                </template>
              </el-table-column>
            </el-table>
          </div>
          <div v-else v-loading="loadingMatrix" class="matrix-empty">
            <el-empty description="请先创建代理组与商品折扣组，再来配置折扣矩阵。" :image-size="90" />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <!-- 代理组表单 -->
    <el-dialog
      v-model="agentGroupDialogVisible"
      :title="agentGroupForm.id ? '编辑代理组' : '新增代理组'"
      width="560px"
      destroy-on-close
    >
      <el-form ref="agentGroupFormRef" :model="agentGroupForm" :rules="agentGroupRules" label-width="110px">
        <div class="group-form">
          <el-form-item label="名称" prop="name">
            <el-input v-model.trim="agentGroupForm.name" maxlength="50" placeholder="如：金牌代理" />
          </el-form-item>
          <el-form-item label="标识" prop="code">
            <el-input v-model.trim="agentGroupForm.code" maxlength="50" placeholder="唯一标识，如 gold" />
          </el-form-item>
          <el-form-item label="排序" prop="sort_order">
            <el-input-number
              v-model="agentGroupForm.sort_order"
              :min="0"
              :precision="0"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="状态" prop="status">
            <el-radio-group v-model="agentGroupForm.status">
              <el-radio :value="1">启用</el-radio>
              <el-radio :value="0">停用</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item class="group-form__span" label="全局折扣率" prop="default_discount_rate">
            <el-input-number
              v-model="agentGroupForm.default_discount_rate"
              :min="0"
              :max="100"
              :step="1"
              :precision="2"
              :controls="false"
              placeholder="留空则仅按折扣矩阵生效"
              style="width: 100%"
            />
            <div class="group-form__help">
              组内用户购买/续费所有商品时默认生效的折扣率；折扣矩阵中已配置的组按矩阵优先。
              留空表示不启用全局折扣。
            </div>
          </el-form-item>
          <el-form-item class="group-form__span" label="备注" prop="remark">
            <el-input
              v-model="agentGroupForm.remark"
              type="textarea"
              :rows="3"
              maxlength="255"
              show-word-limit
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="agentGroupDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="savingAgentGroup" @click="submitAgentGroup">保存</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 商品折扣组表单 -->
    <el-dialog
      v-model="productGroupDialogVisible"
      :title="productGroupForm.id ? '编辑商品折扣组' : '新增折扣组'"
      width="560px"
      destroy-on-close
    >
      <el-form
        ref="productGroupFormRef"
        :model="productGroupForm"
        :rules="productGroupRules"
        label-width="120px"
      >
        <div class="group-form">
          <el-form-item label="名称" prop="name">
            <el-input v-model.trim="productGroupForm.name" maxlength="50" placeholder="如：云服务器" />
          </el-form-item>
          <el-form-item label="标识" prop="code">
            <el-input v-model.trim="productGroupForm.code" maxlength="50" placeholder="唯一标识，如 cloud" />
          </el-form-item>
          <el-form-item label="最低折扣率(%)" prop="min_discount_rate">
            <el-input-number
              v-model="productGroupForm.min_discount_rate"
              :min="0"
              :max="100"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="成本占比(%)" prop="cost_rate">
            <el-input-number
              v-model="productGroupForm.cost_rate"
              :min="0"
              :max="100"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="排序" prop="sort_order">
            <el-input-number
              v-model="productGroupForm.sort_order"
              :min="0"
              :precision="0"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="状态" prop="status">
            <el-radio-group v-model="productGroupForm.status">
              <el-radio :value="1">启用</el-radio>
              <el-radio :value="0">停用</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item class="group-form__span" label="备注" prop="remark">
            <el-input
              v-model="productGroupForm.remark"
              type="textarea"
              :rows="3"
              maxlength="255"
              show-word-limit
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="productGroupDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="savingProductGroup" @click="submitProductGroup">
            保存
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import {
  agentDiscountMatrixApi,
  agentGroupApi,
  productDiscountGroupApi,
  type AgentGroupDiscountMatrixRow,
  type AgentGroupPayload,
  type AgentGroupRecord,
  type ProductDiscountGroupPayload,
  type ProductDiscountGroupRecord,
} from "@/api/marketing";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

/** 码值照后端 AdminPermissions（v4 共享常量尚未收营销模块，不新造码） */
const AGENT_DISCOUNT_MANAGE = "agent_discount.manage";

interface AgentGroupForm {
  id: number | string | null;
  name: string;
  code: string;
  status: number;
  default_discount_rate: number | undefined;
  sort_order: number;
  remark: string;
}

interface ProductGroupForm {
  id: number | string | null;
  name: string;
  code: string;
  min_discount_rate: number;
  cost_rate: number;
  status: number;
  sort_order: number;
  remark: string;
}

const activeTab = ref("agent-groups");
const canManage = computed(() => hasPerm(AGENT_DISCOUNT_MANAGE));

const loadingAgentGroups = ref(false);
const loadingProductGroups = ref(false);
const loadingMatrix = ref(false);
const savingAgentGroup = ref(false);
const savingProductGroup = ref(false);
const savingMatrix = ref(false);

const agentGroups = ref<AgentGroupRecord[]>([]);
const productGroups = ref<ProductDiscountGroupRecord[]>([]);
const matrixRows = ref<AgentGroupDiscountMatrixRow[]>([]);
const matrixModel = reactive<Record<string, number | undefined>>({});

const agentGroupDialogVisible = ref(false);
const productGroupDialogVisible = ref(false);
const agentGroupFormRef = ref<FormInstance>();
const productGroupFormRef = ref<FormInstance>();

const agentGroupForm = reactive<AgentGroupForm>(createAgentGroupForm());
const productGroupForm = reactive<ProductGroupForm>(createProductGroupForm());

const agentGroupRules: FormRules = {
  name: [{ required: true, message: "请输入代理组名称", trigger: "blur" }],
  code: [{ required: true, message: "请输入代理组标识", trigger: "blur" }],
};

const productGroupRules: FormRules = {
  name: [{ required: true, message: "请输入折扣组名称", trigger: "blur" }],
  code: [{ required: true, message: "请输入折扣组标识", trigger: "blur" }],
  min_discount_rate: [{ required: true, message: "请输入最低折扣率", trigger: "blur" }],
  cost_rate: [{ required: true, message: "请输入成本占比", trigger: "blur" }],
};

// 两个下拉都来自分组表本身：任一为空，矩阵就没有行列可配
const matrixReady = computed(() => matrixRows.value.length > 0 && agentGroups.value.length > 0);

function createAgentGroupForm(): AgentGroupForm {
  return {
    id: null,
    name: "",
    code: "",
    status: 1,
    default_discount_rate: undefined,
    sort_order: 0,
    remark: "",
  };
}

function createProductGroupForm(): ProductGroupForm {
  return {
    id: null,
    name: "",
    code: "",
    min_discount_rate: 100,
    cost_rate: 0,
    status: 1,
    sort_order: 0,
    remark: "",
  };
}

function formatPercent(value: unknown): string {
  return `${Number(value || 0).toFixed(2)}%`;
}

/** null / undefined / 空串都表示「没设全局折扣」，不能显示成 0% */
function hasRate(value: unknown): boolean {
  return value !== null && value !== undefined && value !== "";
}

function cellKey(productGroupId: number | string, agentGroupId: number | string): string {
  return `${productGroupId}:${agentGroupId}`;
}

function assertManage(): boolean {
  if (canManage.value) return true;
  ElMessage.warning("当前账号无代理折扣管理权限");
  return false;
}

async function loadAgentGroups() {
  loadingAgentGroups.value = true;
  try {
    agentGroups.value = await agentGroupApi.list();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loadingAgentGroups.value = false;
  }
}

async function loadProductGroups() {
  loadingProductGroups.value = true;
  try {
    productGroups.value = await productDiscountGroupApi.list();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loadingProductGroups.value = false;
  }
}

/**
 * 保存后会立刻重新加载，而「重新加载」按钮可随时点，两次 GET 可能交叠返回。
 * 用自增序号丢弃过期响应：否则旧折扣值会覆盖刚保存的结果，下次保存又把旧值提交回去。
 */
let matrixLoadSeq = 0;

async function loadMatrix() {
  const seq = ++matrixLoadSeq;
  loadingMatrix.value = true;
  try {
    const rows = await agentDiscountMatrixApi.get();
    if (seq !== matrixLoadSeq) return;

    matrixRows.value = rows;
    Object.keys(matrixModel).forEach((key) => delete matrixModel[key]);
    rows.forEach((row) => {
      (row.discounts || []).forEach((item) => {
        // 后端 null = 这个组合没有折扣，映射成 undefined 让输入框显示占位符
        matrixModel[cellKey(row.id, item.agent_group_id)] =
          item.discount_rate === null ? undefined : Number(item.discount_rate);
      });
    });
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    if (seq === matrixLoadSeq) loadingMatrix.value = false;
  }
}

function openAgentGroupDialog(row?: AgentGroupRecord) {
  if (!assertManage()) return;

  Object.assign(agentGroupForm, createAgentGroupForm());
  if (row) {
    Object.assign(agentGroupForm, {
      id: row.id,
      name: String(row.name || ""),
      code: String(row.code || ""),
      status: Number(row.status ?? 1),
      default_discount_rate:
        row.default_discount_rate === null ||
        row.default_discount_rate === undefined ||
        row.default_discount_rate === ""
          ? undefined
          : Number(row.default_discount_rate),
      sort_order: Number(row.sort_order || 0),
      remark: String(row.remark || ""),
    });
  }
  agentGroupDialogVisible.value = true;
}

async function submitAgentGroup() {
  if (!assertManage()) return;

  const valid = await agentGroupFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  const payload: AgentGroupPayload = {
    name: agentGroupForm.name.trim(),
    code: agentGroupForm.code.trim(),
    status: Number(agentGroupForm.status ?? 1),
    default_discount_rate:
      agentGroupForm.default_discount_rate === null ||
      agentGroupForm.default_discount_rate === undefined
        ? null
        : Number(agentGroupForm.default_discount_rate),
    sort_order: Number(agentGroupForm.sort_order || 0),
    remark: agentGroupForm.remark.trim() || null,
  };

  savingAgentGroup.value = true;
  try {
    if (agentGroupForm.id) {
      await agentGroupApi.update(agentGroupForm.id, payload);
      ElMessage.success("代理组已更新");
    } else {
      await agentGroupApi.create(payload);
      ElMessage.success("代理组已创建");
    }
    agentGroupDialogVisible.value = false;
    await loadAgentGroups();
    // 列变了，矩阵要重拉，否则新增的代理组没有对应列
    await loadMatrix();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    savingAgentGroup.value = false;
  }
}

async function removeAgentGroup(row: AgentGroupRecord) {
  if (!assertManage()) return;

  try {
    await ElMessageBox.confirm(
      `确认删除代理组「${fieldValue(row.name)}」吗？组内仍有用户时将无法删除。`,
      "删除代理组",
      { type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  try {
    await agentGroupApi.remove(row.id);
    ElMessage.success("代理组已删除");
    await loadAgentGroups();
    await loadMatrix();
  } catch {
    // 失败提示由请求层统一给出
  }
}

function openProductGroupDialog(row?: ProductDiscountGroupRecord) {
  if (!assertManage()) return;

  Object.assign(productGroupForm, createProductGroupForm());
  if (row) {
    Object.assign(productGroupForm, {
      id: row.id,
      name: String(row.name || ""),
      code: String(row.code || ""),
      min_discount_rate: Number(row.min_discount_rate ?? 100),
      cost_rate: Number(row.cost_rate ?? 0),
      status: Number(row.status ?? 1),
      sort_order: Number(row.sort_order || 0),
      remark: String(row.remark || ""),
    });
  }
  productGroupDialogVisible.value = true;
}

async function submitProductGroup() {
  if (!assertManage()) return;

  const valid = await productGroupFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  const payload: ProductDiscountGroupPayload = {
    name: productGroupForm.name.trim(),
    code: productGroupForm.code.trim(),
    min_discount_rate: Number(productGroupForm.min_discount_rate ?? 0),
    cost_rate: Number(productGroupForm.cost_rate ?? 0),
    status: Number(productGroupForm.status ?? 1),
    sort_order: Number(productGroupForm.sort_order || 0),
    remark: productGroupForm.remark.trim() || null,
  };

  savingProductGroup.value = true;
  try {
    if (productGroupForm.id) {
      await productDiscountGroupApi.update(productGroupForm.id, payload);
      ElMessage.success("商品折扣组已更新");
    } else {
      await productDiscountGroupApi.create(payload);
      ElMessage.success("商品折扣组已创建");
    }
    productGroupDialogVisible.value = false;
    await loadProductGroups();
    await loadMatrix();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    savingProductGroup.value = false;
  }
}

async function removeProductGroup(row: ProductDiscountGroupRecord) {
  if (!assertManage()) return;

  try {
    await ElMessageBox.confirm(
      `确认删除折扣组「${fieldValue(row.name)}」吗？组内仍有商品时将无法删除。`,
      "删除商品折扣组",
      { type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  try {
    await productDiscountGroupApi.remove(row.id);
    ElMessage.success("商品折扣组已删除");
    await loadProductGroups();
    await loadMatrix();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function saveMatrix() {
  if (!assertManage()) return;

  // 后端 items.*.discount_rate 是 required|numeric，空格子不能带 null 提交，
  // 否则整批 422、连填好的格子一起保存不进去。
  const items: Array<{
    agent_group_id: number | string;
    product_discount_group_id: number | string;
    discount_rate: number | null;
  }> = [];
  const belowMinimum: string[] = [];

  matrixRows.value.forEach((row) => {
    const minimum = Number(row.min_discount_rate ?? 0);
    agentGroups.value.forEach((group) => {
      const value = matrixModel[cellKey(row.id, group.id)];
      if (value === undefined || value === null || Number.isNaN(Number(value))) return;

      const rate = Number(value);
      // 后端保存时也按最低折扣率拦截，这里先拦一道是为了能指出具体是哪个格子——
      // 后端报错只说「折扣率不能低于最低折扣率」，不带行列信息。
      if (rate < minimum) {
        belowMinimum.push(`${fieldValue(row.name)} × ${fieldValue(group.name)}`);
      }
      items.push({ agent_group_id: group.id, product_discount_group_id: row.id, discount_rate: rate });
    });
  });

  if (belowMinimum.length) {
    ElMessage.error(`以下组合的折扣率低于所属折扣组的最低折扣率：${belowMinimum.join("、")}`);
    return;
  }

  if (!items.length) {
    ElMessage.warning("没有需要保存的折扣，请先填写折扣率");
    return;
  }

  savingMatrix.value = true;
  try {
    await agentDiscountMatrixApi.save(items);
    ElMessage.success("折扣矩阵已保存");
    await loadMatrix();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    savingMatrix.value = false;
  }
}

onMounted(async () => {
  await Promise.all([loadAgentGroups(), loadProductGroups()]);
  await loadMatrix();
});
</script>

<style lang="scss" scoped>
// 三个 tab 各自是一整块可滚动的列表页：把 el-tabs 撑成 flex 容器，卡片才能拿到 100% 高度
.page-tabs {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.page-tabs :deep(.el-tabs__content) {
  flex: 1 1 auto;
  min-height: 0;
}

.page-tabs :deep(.el-tab-pane) {
  height: 100%;
}

.tab-card {
  height: 100%;
}

.matrix-hint {
  display: inline-block;
  max-width: 760px;
  line-height: 1.6;
}

.matrix-empty {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

.group-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.group-form__span {
  grid-column: 1 / -1;
}

.group-form__help {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

.cell-nowrap {
  white-space: nowrap;
}
</style>
