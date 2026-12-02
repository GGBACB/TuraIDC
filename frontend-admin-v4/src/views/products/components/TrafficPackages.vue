<template>
  <div class="page-container">
    <el-card class="page-content traffic-card" shadow="never">
      <div class="page-toolbar">
        <div class="page-toolbar__left">
          <el-button plain :disabled="!canManage" @click="openGroupDialog()">新增分组</el-button>
          <el-button
            plain
            :loading="pulling"
            :disabled="!selectedGroup || !canManage"
            @click="pullPackages"
          >
            从上游拉取档位
          </el-button>
        </div>
        <div class="page-toolbar__right">
          <el-button
            type="primary"
            :loading="saving"
            :disabled="!selectedGroup || !canManage"
            @click="savePackages"
          >
            保存当前分组
          </el-button>
        </div>
      </div>

      <!-- 上游拉取是异步任务：进度条旁边给「已等待秒数」，长任务时能判断是不是卡住 -->
      <div v-if="pullTask" class="pull-status">
        <el-progress
          class="pull-progress"
          :percentage="pullTask.progress"
          :status="
            pullTask.status === 'done'
              ? 'success'
              : pullTask.status === 'failed'
                ? 'exception'
                : undefined
          "
          :stroke-width="10"
        />
        <span class="pull-step">{{ pullTask.step || "处理中" }}</span>
        <span class="pull-elapsed">已等待 {{ pullElapsed }} 秒</span>
      </div>

      <div class="traffic-layout">
        <aside class="traffic-groups">
          <article
            v-for="group in groups"
            :key="group.id"
            class="traffic-group"
            :class="{ 'is-active': String(selectedGroupId) === String(group.id) }"
            @click="selectGroup(group.id)"
          >
            <div class="traffic-group__main">
              <strong>{{ group.name || "未命名分组" }}</strong>
              <span>
                {{
                  group.product_group_label || `分类 #${group.effective_product_group_id || "--"}`
                }}
              </span>
              <small>
                绑定 {{ group.product_ids.length }} 个商品 ·
                {{ groupPackageCount(group.id) }} 个档位
              </small>
            </div>
            <div v-if="canManage" class="traffic-group__actions">
              <el-button link type="primary" @click.stop="openGroupDialog(group)">编辑</el-button>
              <el-button link type="danger" @click.stop="removeGroup(group)">删除</el-button>
            </div>
          </article>
          <el-empty v-if="!groups.length" description="还没有流量包分组" :image-size="70" />
        </aside>

        <section class="traffic-editor">
          <template v-if="selectedGroup">
            <div class="traffic-editor__head">
              <div>
                <strong>{{ selectedGroup.name }}</strong>
                <span>
                  {{
                    selectedGroup.product_group_label ||
                    `分类 #${selectedGroup.effective_product_group_id}`
                  }}
                </span>
                <small>
                  绑定：{{
                    selectedGroup.product_ids.length
                      ? `${selectedGroup.product_ids.length} 个商品`
                      : "未绑定商品"
                  }}
                </small>
              </div>
              <div>
                <el-button
                  plain
                  size="small"
                  :disabled="!canManage"
                  @click="openGroupDialog(selectedGroup)"
                >
                  调整绑定
                </el-button>
                <el-button type="primary" plain size="small" :disabled="!canManage" @click="addRow">
                  新增档位
                </el-button>
              </div>
            </div>

            <div class="traffic-rows">
              <div class="traffic-row traffic-row--header">
                <span>档位名称</span>
                <span>流量（GB）</span>
                <span>成本价</span>
                <span>售价</span>
                <span>启用</span>
                <span>操作</span>
              </div>
              <div v-for="(row, index) in rows" :key="row._rowKey" class="traffic-row">
                <el-input v-model="row.label" size="small" placeholder="如 100GB" />
                <el-input-number
                  v-model="row.target_value"
                  :min="1"
                  size="small"
                  controls-position="right"
                />
                <el-input-number
                  v-model="row.cost_price"
                  :min="0"
                  :precision="2"
                  size="small"
                  controls-position="right"
                  @change="() => recalculateRow(row)"
                />
                <el-input-number
                  v-model="row.price"
                  :min="0"
                  :precision="2"
                  size="small"
                  controls-position="right"
                  :disabled="row.markup_type !== 'none' && row.cost_price > 0"
                />
                <el-switch v-model="row.enabled" />
                <el-button link type="danger" :disabled="!canManage" @click="removeRow(index)">
                  删除
                </el-button>
              </div>
              <el-empty v-if="!rows.length" description="该分组还没有档位" :image-size="70" />
            </div>
          </template>
          <el-empty v-else description="先在左侧选择一个分组" />
        </section>
      </div>
    </el-card>
  </div>

  <el-dialog
    v-model="groupDialogVisible"
    :title="editingGroupId ? '编辑流量包分组' : '新增流量包分组'"
    width="560px"
    destroy-on-close
  >
    <el-form :model="groupForm" label-width="110px">
      <el-form-item label="分组名称" required>
        <el-input v-model.trim="groupForm.name" maxlength="30" placeholder="如 华东区流量包" />
      </el-form-item>
      <el-form-item label="绑定商品">
        <ProductBindingSelect
          v-model="groupForm.product_ids"
          placeholder="批量选择使用该分组的商品"
        />
      </el-form-item>
      <el-form-item label="加价方式">
        <el-select v-model="groupForm.markup_type" style="width: 100%">
          <el-option label="不加价（手工定价）" value="none" />
          <el-option label="按百分比加价" value="percent" />
          <el-option label="按固定金额加价" value="fixed" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="groupForm.markup_type !== 'none'" label="加价值">
        <el-input-number
          v-model="groupForm.markup_value"
          :min="0"
          :precision="2"
          style="width: 100%"
        />
      </el-form-item>
    </el-form>
    <p class="dialog-tip">加价规则只影响「售价 = 成本价 + 加价」，不会改写上游成本价。</p>
    <template #footer>
      <el-button @click="groupDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="groupSubmitting" @click="submitGroup">保存分组</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ProductPermissions, productApi } from "@/api/products";
import { hasPerm } from "@/utils/permission";
import ProductBindingSelect from "./ProductBindingSelect.vue";

defineOptions({ name: "AdminTrafficPackages" });

type MarkupType = "none" | "percent" | "fixed";

interface TrafficGroup {
  id: string;
  name: string;
  product_type: string;
  first_product_group_id: number | null;
  second_product_group_id: number | null;
  third_product_group_id: number | null;
  effective_product_group_id: number;
  product_group_label: string;
  product_ids: number[];
  markup_type: MarkupType;
  markup_value: number;
  sort_order: number;
}

interface TrafficRow {
  _rowKey: string;
  traffic_group_id: string;
  group_name: string;
  first_product_group_id: number | null;
  second_product_group_id: number | null;
  third_product_group_id: number | null;
  effective_product_group_id: number;
  product_group_label: string;
  product_type: string;
  product_ids: number[];
  label: string;
  target_value: number;
  cost_price: number;
  markup_type: MarkupType;
  markup_value: number;
  price: number;
  enabled: boolean;
  sort_order: number;
}

interface PullTask {
  task_id: string;
  status: "pending" | "running" | "done" | "failed";
  progress: number;
  step: string;
}

const POLL_INTERVAL_MS = 2000;
/** 与后端任务 timeout=600 对齐；超时就提示重试而不是无限等 */
const POLL_TIMEOUT_MS = 10 * 60 * 1000;

const canManage = computed(() => hasPerm(ProductPermissions.PRODUCT_MANAGE));

const loading = ref(false);
const saving = ref(false);
const pulling = ref(false);
const pullTask = ref<PullTask | null>(null);
const pullElapsed = ref(0);
let pullElapsedTimer: number | null = null;

const groups = ref<TrafficGroup[]>([]);
const items = ref<TrafficRow[]>([]);
const selectedGroupId = ref("");
const rows = ref<TrafficRow[]>([]);

const groupDialogVisible = ref(false);
const groupSubmitting = ref(false);
const editingGroupId = ref("");
const groupForm = reactive({
  name: "",
  product_ids: [] as number[],
  markup_type: "none" as MarkupType,
  markup_value: 0,
});

const selectedGroup = computed(
  () => groups.value.find((group) => String(group.id) === String(selectedGroupId.value)) || null,
);

function createRowKey() {
  return `traffic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeMarkupType(value: unknown): MarkupType {
  const text = String(value || "none");
  return text === "percent" || text === "fixed" ? text : "none";
}

function applyMarkup(cost: number, type: MarkupType, value: number) {
  if (type === "percent") return Math.round(cost * (1 + value / 100) * 100) / 100;
  if (type === "fixed") return Math.round((cost + value) * 100) / 100;
  return Math.round(cost * 100) / 100;
}

function normalizeGroup(value: unknown): TrafficGroup {
  const group = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    id: String(group.id || group.traffic_group_id || createRowKey()),
    name: String(group.name || group.group_name || "").trim(),
    product_type: String(group.product_type || ""),
    first_product_group_id: Number(group.first_product_group_id || 0) || null,
    second_product_group_id: Number(group.second_product_group_id || 0) || null,
    third_product_group_id: Number(group.third_product_group_id || 0) || null,
    effective_product_group_id: Number(group.effective_product_group_id || group.category_id || 0),
    product_group_label: String(group.product_group_label || group.category_label || ""),
    product_ids: Array.isArray(group.product_ids)
      ? group.product_ids.map(Number).filter((id) => id > 0)
      : [],
    markup_type: normalizeMarkupType(group.markup_type),
    markup_value: Number(group.markup_value || 0) || 0,
    sort_order: Number(group.sort_order || 0),
  };
}

function normalizeRow(value: unknown, group?: TrafficGroup): TrafficRow {
  const item = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const markupType = normalizeMarkupType(item.markup_type ?? group?.markup_type);
  const markupValue = Number(item.markup_value ?? group?.markup_value ?? 0) || 0;
  const costPrice = Number(item.cost_price || 0) || 0;
  const price =
    markupType !== "none" && costPrice > 0
      ? applyMarkup(costPrice, markupType, markupValue)
      : Number(item.price || 0);

  return {
    _rowKey: String(item._rowKey || createRowKey()),
    traffic_group_id: String(item.traffic_group_id || item.group_id || group?.id || ""),
    group_name: String(item.group_name || group?.name || ""),
    first_product_group_id:
      Number(item.first_product_group_id ?? group?.first_product_group_id ?? 0) || null,
    second_product_group_id:
      Number(item.second_product_group_id ?? group?.second_product_group_id ?? 0) || null,
    third_product_group_id:
      Number(item.third_product_group_id ?? group?.third_product_group_id ?? 0) || null,
    effective_product_group_id: Number(
      item.effective_product_group_id ?? group?.effective_product_group_id ?? 0,
    ),
    product_group_label: String(item.product_group_label || group?.product_group_label || ""),
    product_type: String(item.product_type || group?.product_type || ""),
    product_ids: Array.isArray(item.product_ids)
      ? item.product_ids.map(Number).filter((id) => id > 0)
      : group?.product_ids || [],
    label: String(item.label || ""),
    target_value: Number(item.target_value || 0),
    cost_price: costPrice,
    markup_type: markupType,
    markup_value: markupValue,
    price,
    enabled: Boolean(item.enabled ?? item.status ?? true),
    sort_order: Number(item.sort_order || 0),
  };
}

function parseJsonArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** settings 接口既可能给 `{ list: [{key,value}] }`，也可能给扁平键值，两种都读 */
function readSetting(source: Record<string, unknown>, key: string): unknown {
  if (source[key] !== undefined) return source[key];
  const list = Array.isArray(source.list) ? source.list : [];
  const matched = list.find((item) => String((item as Record<string, unknown>)?.key) === key);
  return matched ? (matched as Record<string, unknown>).value : undefined;
}

function groupPackageCount(groupId: string) {
  return items.value.filter((item) => String(item.traffic_group_id) === String(groupId)).length;
}

function syncRows() {
  const group = selectedGroup.value;
  rows.value = group
    ? items.value
        .filter((item) => String(item.traffic_group_id) === String(group.id))
        .map((item) => normalizeRow(item, group))
    : [];
}

function selectGroup(groupId: string) {
  selectedGroupId.value = groupId;
  syncRows();
}

async function loadTraffic() {
  loading.value = true;
  try {
    const response = await productApi.trafficSettings();
    const source = (response || {}) as Record<string, unknown>;
    const parsedItems = parseJsonArray(
      readSetting(source, "items") ?? readSetting(source, "traffic_package_catalog"),
    );
    const parsedGroups = parseJsonArray(readSetting(source, "groups"));
    items.value = parsedItems.map((item) => normalizeRow(item));
    groups.value = parsedGroups.map((group) => normalizeGroup(group));
    if (!groups.value.length && items.value.length) {
      // 只有档位没有分组时按分类还原分组，避免整页空白
      const map = new Map<string, TrafficGroup>();
      items.value.forEach((item) => {
        if (map.has(item.traffic_group_id)) return;
        map.set(item.traffic_group_id, {
          id: item.traffic_group_id,
          name: item.group_name || `分类 #${item.effective_product_group_id}`,
          product_type: item.product_type,
          first_product_group_id: item.first_product_group_id,
          second_product_group_id: item.second_product_group_id,
          third_product_group_id: item.third_product_group_id,
          effective_product_group_id: item.effective_product_group_id,
          product_group_label: item.product_group_label,
          product_ids: item.product_ids,
          markup_type: item.markup_type,
          markup_value: item.markup_value,
          sort_order: item.sort_order,
        });
      });
      groups.value = Array.from(map.values());
    }
    if (!groups.value.some((group) => String(group.id) === String(selectedGroupId.value))) {
      selectedGroupId.value = groups.value[0]?.id || "";
    }
    syncRows();
  } catch {
    groups.value = [];
    items.value = [];
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function serializeRows(list: TrafficRow[]) {
  return list.map((item) => ({
    traffic_group_id: item.traffic_group_id,
    group_id: item.traffic_group_id,
    group_name: item.group_name,
    category_id: Number(item.effective_product_group_id || 0),
    category_label: item.product_group_label,
    first_product_group_id: item.first_product_group_id,
    second_product_group_id: item.second_product_group_id,
    third_product_group_id: item.third_product_group_id,
    effective_product_group_id: Number(item.effective_product_group_id || 0),
    product_group_label: item.product_group_label,
    product_type: item.product_type,
    product_ids: item.product_ids,
    label: item.label.trim(),
    target_value: Number(item.target_value || 0),
    cost_price: Number(item.cost_price || 0).toFixed(2),
    markup_type: item.markup_type,
    markup_value: Number(item.markup_value || 0) || 0,
    price: Number(item.price || 0).toFixed(2),
    enabled: item.enabled ? 1 : 0,
    sort_order: Number(item.sort_order || 0),
  }));
}

function serializeGroups(list: TrafficGroup[]) {
  return list.map((group) => ({
    id: group.id,
    name: group.name,
    product_type: group.product_type,
    category_id: Number(group.effective_product_group_id || 0),
    category_label: group.product_group_label,
    first_product_group_id: group.first_product_group_id,
    second_product_group_id: group.second_product_group_id,
    third_product_group_id: group.third_product_group_id,
    effective_product_group_id: Number(group.effective_product_group_id || 0),
    product_group_label: group.product_group_label,
    product_ids: group.product_ids,
    markup_type: group.markup_type,
    markup_value: Number(group.markup_value || 0) || 0,
    sort_order: Number(group.sort_order || 0),
  }));
}

async function persist(nextItems: TrafficRow[], nextGroups: TrafficGroup[]) {
  await productApi.saveTrafficSettings({
    group: "traffic_package_catalog",
    settings: {
      items: JSON.stringify(serializeRows(nextItems)),
      groups: JSON.stringify(serializeGroups(nextGroups)),
    },
  });
}

function recalculateRow(row: TrafficRow) {
  if (row.markup_type === "none" || row.cost_price <= 0) return;
  row.price = applyMarkup(row.cost_price, row.markup_type, row.markup_value);
}

function addRow() {
  if (!selectedGroup.value) return;
  rows.value.push(normalizeRow({}, selectedGroup.value));
}

function removeRow(index: number) {
  rows.value.splice(index, 1);
}

function validateRows() {
  const seen = new Set<number>();
  for (const row of rows.value) {
    if (!row.label.trim()) throw new Error("档位名称不能为空");
    if (!Number.isFinite(row.target_value) || row.target_value <= 0)
      throw new Error("流量必须大于 0");
    if (seen.has(row.target_value)) throw new Error(`流量 ${row.target_value}GB 重复`);
    if (row.markup_type !== "none" && row.cost_price <= 0)
      throw new Error("设置了加价规则时必须填写成本价");
    if (!Number.isFinite(row.price) || row.price < 0) throw new Error("售价不合法");
    seen.add(row.target_value);
  }
}

async function savePackages() {
  const group = selectedGroup.value;
  if (!group) return;
  try {
    validateRows();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : "校验失败");
    return;
  }

  saving.value = true;
  try {
    const preserved = items.value.filter(
      (item) => String(item.traffic_group_id) !== String(group.id),
    );
    const nextRows = rows.value.map((row, index) =>
      normalizeRow(
        {
          ...row,
          traffic_group_id: group.id,
          group_name: group.name,
          product_type: group.product_type,
          product_ids: group.product_ids,
          effective_product_group_id: group.effective_product_group_id,
          product_group_label: group.product_group_label,
          sort_order: index + 1,
        },
        group,
      ),
    );
    const nextItems = [...preserved, ...nextRows];
    await persist(nextItems, groups.value);
    items.value = nextItems;
    syncRows();
    ElMessage.success("流量包已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

function openGroupDialog(group?: TrafficGroup) {
  editingGroupId.value = group?.id || "";
  Object.assign(groupForm, {
    name: group?.name || "",
    product_ids: group ? [...group.product_ids] : [],
    markup_type: group?.markup_type || "none",
    markup_value: group?.markup_value || 0,
  });
  groupDialogVisible.value = true;
}

async function submitGroup() {
  const name = groupForm.name.trim();
  if (!name) {
    ElMessage.warning("请填写分组名称");
    return;
  }
  if (!groupForm.product_ids.length) {
    ElMessage.warning("请至少绑定一个商品");
    return;
  }
  if (groups.value.some((group) => group.name === name && group.id !== editingGroupId.value)) {
    ElMessage.warning("分组名称已存在");
    return;
  }

  groupSubmitting.value = true;
  try {
    const groupId = editingGroupId.value || `traffic:${Date.now()}`;
    const previous = groups.value.find((group) => group.id === groupId);
    const markupType = groupForm.markup_type;
    const nextGroup: TrafficGroup = {
      id: groupId,
      name,
      product_type: previous?.product_type || "",
      first_product_group_id: previous?.first_product_group_id ?? null,
      second_product_group_id: previous?.second_product_group_id ?? null,
      third_product_group_id: previous?.third_product_group_id ?? null,
      effective_product_group_id: previous?.effective_product_group_id || 0,
      product_group_label: previous?.product_group_label || "",
      product_ids: [...groupForm.product_ids],
      markup_type: markupType,
      markup_value: markupType === "none" ? 0 : Math.max(Number(groupForm.markup_value) || 0, 0),
      sort_order: previous?.sort_order || groups.value.length + 1,
    };
    const nextGroups = groups.value.some((group) => group.id === groupId)
      ? groups.value.map((group) => (group.id === groupId ? nextGroup : group))
      : [...groups.value, nextGroup];
    const nextItems = items.value.map((item) =>
      String(item.traffic_group_id) === groupId
        ? normalizeRow(
            {
              ...item,
              group_name: nextGroup.name,
              product_ids: nextGroup.product_ids,
              markup_type: nextGroup.markup_type,
              markup_value: nextGroup.markup_value,
            },
            nextGroup,
          )
        : item,
    );

    await persist(nextItems, nextGroups);
    groups.value = nextGroups;
    items.value = nextItems;
    selectedGroupId.value = groupId;
    syncRows();
    groupDialogVisible.value = false;
    ElMessage.success(editingGroupId.value ? "分组已更新" : "分组已创建");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    groupSubmitting.value = false;
  }
}

async function removeGroup(group: TrafficGroup) {
  await ElMessageBox.confirm(`确认删除分组「${group.name}」及其下全部档位？`, "删除流量包分组", {
    type: "warning",
    confirmButtonText: "删除",
    cancelButtonText: "取消",
  });
  try {
    const nextGroups = groups.value.filter((item) => item.id !== group.id);
    const nextItems = items.value.filter((item) => String(item.traffic_group_id) !== group.id);
    await persist(nextItems, nextGroups);
    groups.value = nextGroups;
    items.value = nextItems;
    if (String(selectedGroupId.value) === String(group.id))
      selectedGroupId.value = groups.value[0]?.id || "";
    syncRows();
    ElMessage.success("分组已删除");
  } catch {
    // 失败提示由请求层统一给出
  }
}

function startElapsed() {
  stopElapsed();
  pullElapsed.value = 0;
  pullElapsedTimer = window.setInterval(() => {
    pullElapsed.value += 1;
  }, 1000);
}

function stopElapsed() {
  if (pullElapsedTimer !== null) {
    window.clearInterval(pullElapsedTimer);
    pullElapsedTimer = null;
  }
}

function applySnapshot(payload: Record<string, unknown>) {
  pullTask.value = {
    task_id: String(payload.task_id || pullTask.value?.task_id || ""),
    status: (["pending", "running", "done", "failed"].includes(String(payload.status))
      ? String(payload.status)
      : "running") as PullTask["status"],
    progress: Number(payload.progress || 0),
    step: String(payload.step || ""),
  };
}

/** 拉取结果直接覆盖当前分组档位：成本价来自上游，售价按分组加价规则重算 */
function applyPulledPackages(payload: Record<string, unknown>) {
  const group = selectedGroup.value;
  if (!group) return;
  const rawItems = Array.isArray(payload.items)
    ? payload.items
    : Array.isArray((payload.result as Record<string, unknown>)?.items)
      ? ((payload.result as Record<string, unknown>).items as unknown[])
      : [];
  const pulled = rawItems
    .map((item) =>
      normalizeRow({ ...(item as Record<string, unknown>), traffic_group_id: group.id }, group),
    )
    .filter((row) => row.target_value > 0);
  if (!pulled.length) return;
  rows.value = pulled.map((row, index) => ({ ...row, sort_order: index + 1 }));
}

async function pullPackages() {
  const group = selectedGroup.value;
  if (!group) return;
  const secondId =
    Number(group.second_product_group_id || 0) ||
    (group.third_product_group_id ? 0 : group.effective_product_group_id);
  const thirdId = Number(group.third_product_group_id || 0);
  if (!secondId && !thirdId) {
    ElMessage.warning("该分组没有可用的分类，请先调整绑定");
    return;
  }

  pulling.value = true;
  pullTask.value = null;
  startElapsed();
  try {
    const response = await productApi.pullTrafficPackages({
      second_product_group_id: secondId || undefined,
      third_product_group_id: thirdId || undefined,
      product_type: group.product_type,
      source_product_id: group.product_ids[0] || undefined,
    });
    const status = String(response?.status || "");
    // 无队列时后端就地执行并直接返回 done
    if (status !== "pending" && status !== "running") {
      applyPulledPackages(response);
      ElMessage.success("已从上游拉取档位");
      return;
    }

    const taskId = String(response?.task_id || "");
    if (!taskId) {
      applyPulledPackages(response);
      ElMessage.success("已从上游拉取档位");
      return;
    }

    applySnapshot(response);
    const startedAt = Date.now();
    while (Date.now() - startedAt < POLL_TIMEOUT_MS) {
      await new Promise((resolve) => window.setTimeout(resolve, POLL_INTERVAL_MS));
      const payload = await productApi.trafficPackageTask(taskId);
      applySnapshot(payload);
      if (String(payload.status) === "done") {
        applyPulledPackages(payload);
        ElMessage.success("已从上游拉取档位");
        return;
      }
      if (String(payload.status) === "failed") {
        ElMessage.error(`拉取失败：${payload.error || payload.step || "上游接口错误"}`);
        return;
      }
    }
    ElMessage.warning("拉取超时，请稍后重试");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    stopElapsed();
    pulling.value = false;
  }
}

onMounted(loadTraffic);
onBeforeUnmount(stopElapsed);
</script>

<style lang="scss" scoped>
/* 卡体是工具栏 / 拉取进度 / 主体三段，交给 flex，主体占满剩余高度 */
.traffic-card {
  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
  }
}

.pull-status {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  margin-bottom: 12px;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
}

.pull-progress {
  flex: 1;
  max-width: 420px;
}

.pull-step {
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.pull-elapsed {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.traffic-layout {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 16px;
  min-height: 0;
}

.traffic-groups {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.traffic-group {
  display: flex;
  gap: 8px;
  align-items: flex-start;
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

.traffic-group__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.traffic-group__main span,
.traffic-group__main small {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.traffic-group__actions {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
}

.traffic-editor__head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}

.traffic-editor__head span,
.traffic-editor__head small {
  display: block;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.traffic-rows {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow-y: auto;
}

.traffic-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr 1fr 0.6fr 0.7fr;
  gap: 8px;
  align-items: center;
}

.traffic-row--header {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.dialog-tip {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

@media (width <= 1200px) {
  .traffic-layout {
    grid-template-columns: 1fr;
  }
}
</style>
