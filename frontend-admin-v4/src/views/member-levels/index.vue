<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-toolbar">
        <div class="page-toolbar__left">
          <span class="cell-sub">共 {{ levels.length }} 个档位</span>
        </div>
        <div class="page-toolbar__right">
          <el-button v-if="canManage" type="primary" @click="openCreate">
            <el-icon><Plus /></el-icon>
            新增等级
          </el-button>
        </div>
      </div>

      <div class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="levels"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="排序" width="84" align="center">
            <template #default="scope">{{ fieldValue(scope.row.sort_order) }}</template>
          </el-table-column>
          <el-table-column label="等级信息" min-width="200">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">{{ fieldValue(scope.row.name) }}</span>
                  <span class="cell-main__sub">{{ fieldValue(scope.row.code) }}</span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="累计销售额门槛" min-width="210">
            <template #default="scope">
              <div class="cell-main">
                <span class="cell-main__text">
                  <span class="cell-main__title">{{ formatMoney(scope.row.sales_amount_min) }}</span>
                  <span class="cell-main__sub">
                    至
                    {{
                      Number(scope.row.sales_amount_max || 0)
                        ? formatMoney(scope.row.sales_amount_max)
                        : "不封顶"
                    }}
                  </span>
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="返利比例" width="120">
            <template #default="scope">
              <el-tag type="success" effect="light" size="small">
                {{ formatPercent(scope.row.reward_rate) }}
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
                <el-button link type="primary" @click="openEdit(scope.row as MemberLevelRecord)">编辑</el-button>
                <el-button link type="danger" @click="confirmRemove(scope.row as MemberLevelRecord)">删除</el-button>
              </div>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="还没有会员等级" :image-size="90" />
          </template>
        </el-table>
      </div>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="form.id ? '编辑会员等级' : '新增会员等级'"
      width="720px"
      destroy-on-close
      @closed="resetForm"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px">
        <div class="level-form">
          <el-form-item label="等级名称" prop="name">
            <el-input v-model.trim="form.name" placeholder="例如：黄金会员" maxlength="50" />
          </el-form-item>
          <el-form-item label="等级编码" prop="code">
            <el-input v-model.trim="form.code" placeholder="例如：gold" maxlength="50" />
          </el-form-item>
          <el-form-item label="销售额下限" prop="sales_amount_min">
            <el-input-number
              v-model="form.sales_amount_min"
              :min="0"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="销售额上限" prop="sales_amount_max">
            <el-input v-model.trim="form.sales_amount_max" placeholder="留空表示不封顶" />
          </el-form-item>
          <el-form-item label="返利比例（%）" prop="reward_rate">
            <el-input-number
              v-model="form.reward_rate"
              :min="0"
              :max="100"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="排序值" prop="sort_order">
            <el-input-number
              v-model="form.sort_order"
              :min="0"
              :max="999999"
              :precision="0"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="状态" prop="status">
            <el-switch
              v-model="form.status"
              :active-value="1"
              :inactive-value="0"
              active-text="启用"
              inactive-text="停用"
            />
          </el-form-item>
          <el-form-item class="level-form__span" label="备注" prop="remark">
            <el-input
              v-model="form.remark"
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
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submitForm">保存</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { memberLevelApi, type MemberLevelPayload, type MemberLevelRecord } from "@/api/marketing";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

/**
 * v4 的 AdminPermissions 目前只收了用户/账单这几组，营销模块的码值照后端
 * AdminPermissions 的原样字符串判断——前端不新造码，也不改共享常量文件。
 */
const MEMBER_LEVEL_MANAGE = "member_level.manage";

interface MemberLevelForm {
  id: number | string | null;
  name: string;
  code: string;
  sales_amount_min: number;
  sales_amount_max: string;
  reward_rate: number;
  status: number;
  sort_order: number;
  remark: string;
}

function createDefaultForm(): MemberLevelForm {
  return {
    id: null,
    name: "",
    code: "",
    sales_amount_min: 0,
    sales_amount_max: "",
    reward_rate: 0,
    status: 1,
    sort_order: 0,
    remark: "",
  };
}

const canManage = computed(() => hasPerm(MEMBER_LEVEL_MANAGE));

const levels = ref<MemberLevelRecord[]>([]);
const loading = ref(false);

async function loadLevels() {
  loading.value = true;
  try {
    levels.value = await memberLevelApi.list();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

const dialogVisible = ref(false);
const saving = ref(false);
const formRef = ref<FormInstance>();
const form = reactive<MemberLevelForm>(createDefaultForm());

// 等级名称/门槛/返利是档位判定的三个输入，缺一个后端都会拒绝；上限另有数字校验
const rules: FormRules = {
  name: [{ required: true, message: "请输入等级名称", trigger: "blur" }],
  sales_amount_min: [{ required: true, message: "请输入累计销售额下限", trigger: "blur" }],
  reward_rate: [{ required: true, message: "请输入返利比例", trigger: "blur" }],
};

function formatPercent(value: unknown): string {
  return `${Number(value || 0).toFixed(2)}%`;
}

function resetForm() {
  Object.assign(form, createDefaultForm());
  formRef.value?.clearValidate();
}

function openCreate() {
  resetForm();
  dialogVisible.value = true;
}

function openEdit(row: MemberLevelRecord) {
  Object.assign(form, {
    id: row.id,
    name: String(row.name || ""),
    code: String(row.code || ""),
    sales_amount_min: Number(row.sales_amount_min || 0),
    // 后端 null 表示不封顶，表单里用空串承载，提交时再还原成 null
    sales_amount_max:
      row.sales_amount_max === null || row.sales_amount_max === undefined
        ? ""
        : String(row.sales_amount_max),
    reward_rate: Number(row.reward_rate || 0),
    status: Number(row.status ?? 1),
    sort_order: Number(row.sort_order || 0),
    remark: String(row.remark || ""),
  });
  dialogVisible.value = true;
}

function buildPayload(): MemberLevelPayload | null {
  const maxValue = form.sales_amount_max.trim();
  if (maxValue !== "" && Number.isNaN(Number(maxValue))) {
    ElMessage.warning("累计销售额上限必须是有效数字");
    return null;
  }

  return {
    name: form.name.trim(),
    code: form.code.trim() || null,
    sales_amount_min: Number(form.sales_amount_min || 0),
    sales_amount_max: maxValue === "" ? null : Number(maxValue),
    reward_rate: Number(form.reward_rate || 0),
    status: Number(form.status ?? 1),
    sort_order: Number(form.sort_order || 0),
    remark: form.remark.trim() || null,
  };
}

async function submitForm() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  const payload = buildPayload();
  if (!payload) return;

  saving.value = true;
  try {
    if (form.id) {
      await memberLevelApi.update(form.id, payload);
      ElMessage.success("会员等级已更新");
    } else {
      await memberLevelApi.create(payload);
      ElMessage.success("会员等级已创建");
    }
    dialogVisible.value = false;
    await loadLevels();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

async function confirmRemove(row: MemberLevelRecord) {
  try {
    await ElMessageBox.confirm(`确认删除等级「${fieldValue(row.name)}」吗？`, "删除会员等级", {
      type: "warning",
      confirmButtonText: "确认删除",
      cancelButtonText: "取消",
    });
  } catch {
    return;
  }

  try {
    await memberLevelApi.remove(row.id);
    ElMessage.success("会员等级已删除");
    await loadLevels();
  } catch {
    // 失败提示由请求层统一给出
  }
}

onMounted(loadLevels);
</script>

<style lang="scss" scoped>
.level-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.level-form__span {
  grid-column: 1 / -1;
}

// 时间列要求单行，表格变窄时不换行折行
.cell-nowrap {
  white-space: nowrap;
}
</style>
