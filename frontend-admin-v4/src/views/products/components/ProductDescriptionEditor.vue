<template>
  <div class="description-editor">
    <el-alert
      :type="isManual ? 'success' : 'info'"
      :closable="false"
      :title="
        isManual
          ? '已使用人工描述：下面的内容会原样保存，不再走自动生成。'
          : '留空时按商品规格自动生成描述；也可以直接在这里改为人工描述。'
      "
    />

    <div v-if="!isManual && autoHtml" class="preview">
      <span class="preview__title">自动生成预览</span>
      <!-- eslint-disable-next-line vue/no-v-html -- autoHtml 已由后端富文本白名单消毒 -->
      <div class="preview__body" v-html="autoHtml" />
    </div>

    <div v-if="!isManual && autoItems.length" class="auto-items">
      <el-tag v-for="item in autoItems" :key="item.key" size="small" effect="light">
        {{ item.label }}：{{ item.value }}
      </el-tag>
    </div>

    <el-radio-group v-model="activeMode" @change="handleModeChange">
      <el-radio-button value="structured">结构化</el-radio-button>
      <el-radio-button value="advanced">高级（HTML）</el-radio-button>
    </el-radio-group>

    <template v-if="activeMode === 'structured'">
      <div v-if="!rows.length" class="empty-hint">还没有内容，点「新增一行」开始填写。</div>
      <div v-for="(row, index) in rows" :key="row.uid" class="row">
        <el-input v-model="row.key" class="row__key" placeholder="键名，如 CPU" />
        <el-input v-model="row.value" class="row__value" placeholder="值，如 2 核" />
        <div class="row__actions">
          <el-button link :disabled="index === 0" @click="moveRow(index, -1)">上移</el-button>
          <el-button link :disabled="index === rows.length - 1" @click="moveRow(index, 1)">下移</el-button>
          <el-button link type="danger" @click="removeRow(index)">删除</el-button>
        </div>
      </div>
      <el-button class="add-row" plain size="small" @click="addRow">新增一行</el-button>
    </template>

    <template v-else>
      <span class="html-label">描述 HTML（可含图片、加粗、颜色、链接；行内宽度可用 display:inline-block）</span>
      <el-input v-model="htmlDraft" type="textarea" :rows="14" class="html-input" />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ProductDescriptionItem } from "@/api/products";

/**
 * 商品描述编辑器。
 *
 * 结构化模式只能表达「键: 值」；一旦内容里带图片/加粗/链接，拆行会把它们抹平，
 * 所以遇到这类内容直接进高级模式，让运营看到真实源码而不是一张空表。
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string;
    autoHtml?: string;
    autoItems?: ProductDescriptionItem[];
    source?: string;
  }>(),
  { modelValue: "", autoHtml: "", autoItems: () => [], source: "empty" },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();

interface EditorRow {
  uid: number;
  key: string;
  value: string;
}

const STRUCTURED_UNSUPPORTED_TAGS =
  /<(?:img|[biua]|strong|em|span|div|table|thead|tbody|tr|td|th|h[1-6])\b/i;

function preferredMode(html: string): "structured" | "advanced" {
  return STRUCTURED_UNSUPPORTED_TAGS.test(String(html ?? "")) ? "advanced" : "structured";
}

function escapeHtml(value: string) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodePlainText(value: string) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[\t\u00A0 ]+/g, " ")
    .trim();
}

function buildDescriptionHtml(rows: Array<{ key: string; value: string }>) {
  const items = rows
    .map((row) => {
      const key = String(row?.key ?? "").trim();
      const value = String(row?.value ?? "").trim();
      if (!key && !value) return "";
      if (!key) return `<li>${escapeHtml(value)}</li>`;
      return `<li>${escapeHtml(key)}: ${escapeHtml(value)}</li>`;
    })
    .filter(Boolean);
  return items.length ? `<ul>${items.join("")}</ul>` : "";
}

function parseDescriptionRows(html: string): Array<{ key: string; value: string }> {
  const source = String(html ?? "").trim();
  if (!source) return [];
  const rows: Array<{ key: string; value: string }> = [];
  source
    .split(/<\/(?:li|p|ul|ol|div|h[1-6])>|<br\s*\/?>|\r\n|\r|\n/i)
    .map((line) => decodePlainText(line))
    .filter((line) => line !== "")
    .forEach((line) => {
      const matched = line.match(/^([^:：]+)[:：](.*)$/);
      const key = matched ? matched[1].trim() : "";
      if (matched && key) {
        rows.push({ key, value: matched[2].trim() });
        return;
      }
      rows.push({ key: "", value: line });
    });
  return rows;
}

const htmlDraft = ref(String(props.modelValue || ""));
const activeMode = ref<"structured" | "advanced">(preferredMode(htmlDraft.value));

let uidSeed = 0;
function nextUid() {
  uidSeed += 1;
  return uidSeed;
}

function toEditorRows(items: Array<{ key: string; value: string }>): EditorRow[] {
  return items.map((item) => ({ uid: nextUid(), key: item.key, value: item.value }));
}

const rows = ref<EditorRow[]>(toEditorRows(parseDescriptionRows(htmlDraft.value)));

const isManual = computed(() => props.source === "manual" || String(props.modelValue || "").trim() !== "");

let lastEmitted = String(props.modelValue || "");
let rehydrating = false;

function emitHtml(html: string) {
  lastEmitted = html;
  emit("update:modelValue", html);
}

function rehydrateFrom(html: string) {
  rehydrating = true;
  htmlDraft.value = html;
  rows.value = toEditorRows(parseDescriptionRows(html));
  activeMode.value = preferredMode(html);
  void nextTick(() => {
    rehydrating = false;
  });
}

watch(
  () => props.modelValue,
  (value) => {
    const next = String(value || "");
    if (next === lastEmitted) return;
    lastEmitted = next;
    rehydrateFrom(next);
  },
);

watch(
  rows,
  () => {
    if (rehydrating || activeMode.value !== "structured") return;
    emitHtml(buildDescriptionHtml(rows.value.map((row) => ({ key: row.key, value: row.value }))));
  },
  { deep: true },
);

watch(htmlDraft, (value) => {
  if (rehydrating || activeMode.value !== "advanced") return;
  emitHtml(value);
});

function handleModeChange(value: unknown) {
  const next = value === "advanced" ? "advanced" : "structured";
  if (next === "advanced") {
    htmlDraft.value = buildDescriptionHtml(rows.value.map((row) => ({ key: row.key, value: row.value })));
  } else {
    rehydrateFrom(htmlDraft.value);
  }
  activeMode.value = next;
}

function addRow() {
  rows.value = [...rows.value, { uid: nextUid(), key: "", value: "" }];
}

function removeRow(index: number) {
  rows.value = rows.value.filter((_row, position) => position !== index);
}

function moveRow(index: number, offset: number) {
  const target = index + offset;
  if (target < 0 || target >= rows.value.length) return;
  const next = [...rows.value];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  rows.value = next;
}
</script>

<style lang="scss" scoped>
.description-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.preview__title {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.preview__body {
  overflow-wrap: anywhere;

  :deep(ul) {
    padding-left: 16px;
    margin: 0;
  }
}

.auto-items {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.empty-hint {
  font-size: 13px;
  color: var(--el-text-color-placeholder);
}

.row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.row__key {
  width: 200px;
}

.row__value {
  flex: 1;
}

.row__actions {
  flex-shrink: 0;
}

.add-row {
  align-self: flex-start;
}

.html-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.html-input :deep(textarea) {
  font-family: Consolas, Monaco, "Courier New", monospace;
  font-size: 12px;
}
</style>
