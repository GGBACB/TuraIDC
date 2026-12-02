<template>
  <div class="md-editor" :class="{ 'is-disabled': disabled }">
    <Toolbar
      v-if="editorRef"
      :key="editorKey"
      :editor="editorRef"
      mode="simple"
      class="md-editor__toolbar"
    />
    <Editor
      :key="editorKey"
      v-model="html"
      :style="{ height, overflowY: 'hidden' }"
      :default-config="editorConfig"
      mode="simple"
      @on-created="handleCreated"
      @on-change="handleChange"
    />
  </div>
</template>

<script setup lang="ts">
import "@wangeditor-next/editor/dist/css/style.css";
import { Editor, Toolbar } from "@wangeditor-next/editor-for-vue";
import type { IEditorConfig } from "@wangeditor-next/editor";
import MarkdownIt from "markdown-it";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

import { mediaApi } from "@/api/settings";

/**
 * 富文本编辑器（wangEditor-next，与 vue3-element-admin 模板同一个组件）。
 *
 * 存库仍是 Markdown：官网 ContentDetailPage 用 markdown-it 渲染，
 * 这里在边界上做 md ⇄ html 转换，页面拿到的 v-model 永远是 Markdown。
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string;
    placeholder?: string;
    maxlength?: number;
    disabled?: boolean;
    height?: string;
  }>(),
  {
    modelValue: "",
    placeholder: "请输入内容…",
    maxlength: 30000,
    disabled: false,
    height: "560px",
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();

const html = ref("");
const editorRef = shallowRef();
const editorKey = ref(0);
// 编辑器自己改出来的内容不要再回灌，否则光标会被重置
let selfUpdate = false;

const markdown = new MarkdownIt({ html: false, linkify: true, breaks: true });
const turndown = new TurndownService({
  headingStyle: "atx",
  hr: "---",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "*",
  strongDelimiter: "**",
  linkStyle: "inlined",
});
turndown.use(gfm);
// 编辑器里的空段落不要变成一堆空行
turndown.addRule("dropEmptyParagraph", {
  filter: (node) => node.nodeName === "P" && !(node.textContent || "").trim(),
  replacement: () => "",
});

const editorConfig = computed<Partial<IEditorConfig>>(() => ({
  placeholder: props.placeholder,
  readOnly: props.disabled,
  MENU_CONF: {
    uploadImage: {
      async customUpload(file: File, insertFn: (url: string, alt: string, href: string) => void) {
        const result = await mediaApi.upload(file, "content");
        const url = String(result?.url || result?.path || "");
        if (url) insertFn(url, file.name, url);
      },
    },
  },
}));

function markdownToHtml(value: string): string {
  const source = String(value || "");
  if (!source.trim()) return "<p><br></p>";

  // 纯文本历史数据（不含 Markdown 语法）直接当段落，避免被围成 <pre>
  return markdown.render(source);
}

function htmlToMarkdown(value: string): string {
  const source = String(value || "");
  if (!source.trim() || source === "<p><br></p>") return "";

  return turndown
    .turndown(source)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function applyExternalValue(value: string): void {
  const next = markdownToHtml(value);
  if (next === html.value) return;
  html.value = next;
  // 外部值变化时重建编辑器，避免内部撤销栈把旧内容带回来
  editorRef.value = null;
  editorKey.value += 1;
}

function handleCreated(editor: unknown): void {
  editorRef.value = editor;
}

function handleChange(): void {
  selfUpdate = true;
  const next = htmlToMarkdown(html.value).slice(0, props.maxlength);
  emit("update:modelValue", next);
  void Promise.resolve().then(() => {
    selfUpdate = false;
  });
}

watch(
  () => props.modelValue,
  (value) => {
    if (selfUpdate) return;
    applyExternalValue(String(value || ""));
  },
  { immediate: true },
);

watch(
  () => props.disabled,
  (value) => {
    const editor = editorRef.value as { enable?: () => void; disable?: () => void } | null;
    if (!editor) return;
    if (value) editor.disable?.();
    else editor.enable?.();
  },
);

onBeforeUnmount(() => {
  const editor = editorRef.value as { destroy?: () => void } | null;
  editor?.destroy?.();
});
</script>

<style scoped lang="scss">
.md-editor {
  z-index: 1;
  border: 1px solid var(--el-border-color);
  border-radius: var(--custom-radius);
  overflow: hidden;

  &.is-disabled {
    background: var(--el-disabled-bg-color);
  }

  &__toolbar {
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  :deep(.w-e-text-container) {
    background: var(--el-bg-color);
  }

  :deep(.w-e-text-placeholder) {
    font-style: normal;
  }
}
</style>
