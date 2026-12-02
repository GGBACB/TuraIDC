<template>
  <div class="console-cell">
    <span class="console-cell__label">{{ label }}</span>
    <div class="console-cell__value" :class="{ 'is-warning': warning }">
      <el-tooltip
        v-if="truncated"
        :content="value"
        placement="bottom"
        :show-after="200"
        popper-class="console-cell-tooltip"
      >
        <strong ref="textRef" class="console-cell__text">{{ value }}</strong>
      </el-tooltip>
      <strong v-else ref="textRef" class="console-cell__text" :class="{ 'is-strong': strong }">{{ value }}</strong>
      <el-tooltip v-if="copyable && value && value !== '--'" :content="`复制${label}`" placement="top">
        <el-button link class="console-cell__copy" :aria-label="`复制${label}`" @click="emit('copy', value)">
          <el-icon><CopyDocument /></el-icon>
        </el-button>
      </el-tooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CopyDocument } from "@element-plus/icons-vue";
import { nextTick, onMounted, onUpdated, ref } from "vue";

/**
 * 控制台信息格：标签 + 值 + 可选复制。
 *
 * 值被 ellipsis 截断时挂 tooltip —— IP、面板地址这类长值在窄屏会占两行，
 * 既不整齐也挤掉同行其他字段，截断 + 悬浮看全文是 v3 的口径。
 */
withDefaults(
  defineProps<{
    label: string;
    value: string;
    strong?: boolean;
    copyable?: boolean;
    warning?: boolean;
  }>(),
  { strong: false, copyable: false, warning: false },
);

const emit = defineEmits<{ (e: "copy", value: string): void }>();

const textRef = ref<HTMLElement | null>(null);
const truncated = ref(false);

function checkTruncated() {
  const el = textRef.value;
  truncated.value = Boolean(el && el.scrollWidth > el.clientWidth);
}

onMounted(async () => {
  await nextTick();
  checkTruncated();
});

onUpdated(async () => {
  await nextTick();
  checkTruncated();
});
</script>

<style lang="scss" scoped>
.console-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.console-cell__label {
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.console-cell__value {
  display: flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  font-size: 14px;
  line-height: 22px;
  color: var(--el-text-color-primary);
}

.console-cell__value.is-warning {
  color: var(--el-color-warning);
}

.console-cell__text {
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 400;
  white-space: nowrap;
}

.console-cell__text.is-strong {
  font-weight: 600;
}

.console-cell__copy {
  flex: none;
  padding: 0;
  color: var(--el-color-primary);
}
</style>
