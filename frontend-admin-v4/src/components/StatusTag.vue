<template>
  <el-tag v-if="text !== '-'" :type="type" effect="light" :size="size || 'small'">
    {{ text }}
  </el-tag>
  <span v-else class="status-tag__empty">-</span>
</template>

<script setup lang="ts">
import { computed } from "vue";

type TagType = "primary" | "success" | "warning" | "danger" | "info";
export type StatusMap = Record<string, { label?: string; tagType?: string }>;

const props = defineProps<{
  /** 原始状态值（数字或字符串） */
  status?: unknown;
  /** 状态字典，直接用 `@/shared/statusConfig` 里的 MAP */
  map?: StatusMap;
  /** 后端已给的文案，字典缺失时兜底 */
  label?: string;
  size?: "small" | "default" | "large";
}>();

const config = computed(() => (props.map || {})[String(props.status ?? "")] || {});

const text = computed(() => String(config.value.label || props.label || "-"));

const type = computed<TagType>(() => {
  const tagType = config.value.tagType;
  if (tagType === "primary" || tagType === "success" || tagType === "warning" || tagType === "danger")
    return tagType;
  if (tagType === "info") return "info";
  return "primary";
});
</script>

<style lang="scss" scoped>
.status-tag__empty {
  color: var(--el-text-color-placeholder);
}
</style>
