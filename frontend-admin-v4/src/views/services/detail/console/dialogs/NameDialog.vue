<template>
  <el-dialog
    v-model="visible"
    title="修改实例名称"
    width="min(28rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <el-input v-model="nameForm.name" :maxlength="120" placeholder="填写便于识别的实例名称" />
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="nameSubmitting" @click="submitName">保存名称</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, toRef, watch } from "vue";
import { useConsoleDialogs } from "../composables/useConsoleDialogs";
import { normalizeConsoleDetail } from "../composables/useConsoleCore";
import type { ConsoleServiceDetail } from "../types";

const props = defineProps<{
  modelValue: boolean;
  userId: number | string;
  serviceId: number | string;
  detail?: ConsoleServiceDetail | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "refresh"): void;
}>();

const serviceId = computed(() => Number(props.serviceId || 0));
const detail = toRef(() => props.detail || normalizeConsoleDetail());

const { nameVisible, nameSubmitting, nameForm, openNameDialog, submitName } = useConsoleDialogs({
  userId: props.userId,
  serviceId,
  detail,
  onSuccess: () => emit("refresh"),
});

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit("update:modelValue", value),
});

watch(
  () => props.modelValue,
  (value) => {
    if (value) openNameDialog();
    else nameVisible.value = false;
  },
  { immediate: true },
);

// 提交成功后 composable 会把内部 visible 置 false，这里同步关掉外层弹窗
watch(nameVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>
