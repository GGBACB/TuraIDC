<template>
  <!-- 自动化策略：一组一行，点开抽屉只改这一组，逐组保存 -->
  <el-table
    :data="rows"
    class="automation-table"
    row-key="key"
    @row-click="(row: { key: string }) => openSection(row)"
  >
    <el-table-column label="策略组" min-width="320">
      <template #default="scope">
        <div class="automation-cell">
          <span class="automation-cell__title">{{ scope.row.title }}</span>
          <span class="automation-cell__desc">{{ scope.row.desc }}</span>
        </div>
      </template>
    </el-table-column>
    <el-table-column label="开关" width="90" align="center">
      <template #default="scope">
        <el-tag
          v-if="scope.row.switchCount"
          :type="scope.row.enabledCount ? 'success' : 'info'"
          effect="light"
          size="small"
        >
          {{ scope.row.enabledCount }} / {{ scope.row.switchCount }}
        </el-tag>
        <span v-else class="automation-cell__empty">—</span>
      </template>
    </el-table-column>
    <el-table-column label="关键参数" min-width="380">
      <template #default="scope">
        <span class="automation-cell__summary">{{ scope.row.summary }}</span>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="90" align="center">
      <template #default="scope">
        <el-button link type="primary" @click.stop="openSection({ key: String(scope.row.key) })">
          编辑
        </el-button>
      </template>
    </el-table-column>
  </el-table>

  <!-- 自动化策略：只渲染被点开的那一组，保存也只提交这一组的键 -->
  <el-drawer
    v-model="drawerVisible"
    :title="editingSection?.title || '编辑策略'"
    size="560px"
    destroy-on-close
    @closed="handleClosed"
  >
    <el-form v-if="editingSection" class="automation-form" :disabled="!canManage" @submit.prevent>
      <div v-for="field in editingSection.fields" :key="field.key" class="automation-field">
        <span class="automation-field__label">{{ field.label }}</span>
        <div class="automation-field__control">
          <el-switch
            v-if="field.type === 'switch'"
            :model-value="boolValue(field)"
            @update:model-value="(value: unknown) => setValue(field, value)"
          />
          <el-select
            v-else-if="field.type === 'select'"
            :model-value="textValue(field)"
            clearable
            :placeholder="field.placeholder"
            style="width: 180px"
            @update:model-value="(value: unknown) => setValue(field, value ?? '')"
          >
            <el-option
              v-for="option in field.options || []"
              :key="String(option.value)"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
          <el-input-number
            v-else-if="field.type === 'number'"
            :model-value="numberValue(field)"
            :min="field.min"
            :max="field.max"
            :controls="false"
            style="width: 180px"
            @update:model-value="(value: unknown) => setValue(field, value ?? null)"
          />
          <el-time-picker
            v-else-if="field.type === 'time'"
            :model-value="textValue(field)"
            format="HH:mm:ss"
            value-format="HH:mm:ss"
            clearable
            style="width: 180px"
            @update:model-value="(value: unknown) => setValue(field, value ?? '')"
          />
          <el-input
            v-else
            :model-value="textValue(field)"
            :maxlength="field.maxlength"
            :placeholder="field.placeholder"
            style="width: 180px"
            @update:model-value="(value: unknown) => setValue(field, value)"
          />
        </div>
      </div>
    </el-form>

    <template #footer>
      <el-button @click="drawerVisible = false">取消</el-button>
      <el-button
        type="primary"
        :loading="saving"
        :disabled="!canManage || !groupLoaded"
        @click="save"
      >
        保存本组
      </el-button>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
import { settingsApi } from "@/api/settings";

import { buildPayload, validateFields } from "../settingsForm";
import type { FieldValue, SettingsField, SettingsSection } from "../types";

/**
 * 自动化策略面板：一组一行 + 抽屉逐组编辑。
 *
 * 抽屉只渲染被点开的那一组、只提交这一组的键；取消/关闭时用快照还原表单，
 * 否则列表摘要会显示未保存的值。
 */
const props = defineProps<{
  sections: SettingsSection[];
  form: Record<string, FieldValue>;
  canManage: boolean;
  /** 由父级按分组记录"读回来了没有"，决定该组能不能保存 */
  isGroupLoaded: (fields: SettingsField[]) => boolean;
}>();

const emit = defineEmits<{ saved: [] }>();

const drawerVisible = ref(false);
const saving = ref(false);
const editingKey = ref("");
const snapshot = ref<Record<string, FieldValue>>({});
const saved = ref(false);

const editingSection = computed(
  () => props.sections.find((section) => section.key === editingKey.value) || null,
);

const groupLoaded = computed(() =>
  editingSection.value ? props.isGroupLoaded(editingSection.value.fields) : false,
);

function textValue(field: SettingsField): string {
  const value = props.form[field.key];
  return value === null || value === undefined ? "" : String(value);
}

function numberValue(field: SettingsField): number | undefined {
  const value = Number(props.form[field.key]);
  return Number.isFinite(value) ? value : undefined;
}

function boolValue(field: SettingsField): boolean {
  const raw = props.form[field.key];
  return raw === true || raw === 1 || raw === "1" || raw === "true";
}

function setValue(field: SettingsField, value: unknown): void {
  // 同上：共享 reactive 对象，就地写
  // eslint-disable-next-line vue/no-mutating-props
  props.form[field.key] = value as FieldValue;
}

/** 列表里的「关键参数」：跳过开关，取前两个数值/下拉/时间的当前值 */
function sectionSummary(section: SettingsSection): string {
  const parts: string[] = [];
  for (const field of section.fields) {
    if (field.type === "switch") continue;
    const raw = textValue(field);
    if (!raw) continue;
    const unit = /小时/.test(field.label) ? "小时" : /天/.test(field.label) ? "天" : "";
    const label = field.label
      .replace(/（[^）]*）/g, "")
      .replace(/多少天|多少小时|天数/g, "")
      .replace(/^\S+任务\s*/, "")
      .replace(/[·.]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const value =
      field.type === "select"
        ? field.options?.find((option) => String(option.value) === raw)?.label || raw
        : raw;
    parts.push(`${label} ${value}${unit}`);
    if (parts.length >= 2) break;
  }
  return parts.join(" · ") || "—";
}

const rows = computed(() =>
  props.sections.map((section) => {
    const switches = section.fields.filter((field) => field.type === "switch");
    return {
      key: section.key,
      title: section.title || section.key,
      desc: section.desc || "",
      switchCount: switches.length,
      enabledCount: switches.filter((field) => boolValue(field)).length,
      summary: sectionSummary(section),
    };
  }),
);

function openSection(row: { key: string }): void {
  const section = props.sections.find((item) => item.key === row.key);
  snapshot.value = section
    ? Object.fromEntries(section.fields.map((field) => [field.key, props.form[field.key]]))
    : {};
  saved.value = false;
  editingKey.value = row.key;
  drawerVisible.value = true;
}

function handleClosed(): void {
  if (saved.value) return;
  // form 是父级传进来的同一个 reactive 对象，抽屉与页面共享编辑态，这里必须就地写回
  // eslint-disable-next-line vue/no-mutating-props
  for (const [key, value] of Object.entries(snapshot.value)) props.form[key] = value;
  snapshot.value = {};
}

async function save(): Promise<void> {
  const section = editingSection.value;
  if (!section) return;
  if (!props.canManage) {
    ElMessage.warning("当前账号无系统配置管理权限");
    return;
  }
  const message = validateFields(section.fields, props.form);
  if (message) {
    ElMessage.warning(message);
    return;
  }
  if (!groupLoaded.value) {
    ElMessage.warning("该组配置未读取成功，请刷新后重试");
    return;
  }

  saving.value = true;
  try {
    const payload = buildPayload(section.fields, props.form);
    await Promise.all(
      Object.entries(payload).map(([group, settings]) => settingsApi.save(group, settings)),
    );
    ElMessage.success(`${section.title || "该组"}已保存`);
    saved.value = true;
    drawerVisible.value = false;
    // 留空的数字框不下发，重载一次让列表摘要与再次打开都显示服务端真值
    emit("saved");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}
</script>
