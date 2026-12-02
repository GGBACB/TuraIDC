<template>
  <el-dialog
    v-model="visible"
    title="编辑备注"
    width="min(28rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <el-input
      v-model="remarkForm.remark"
      type="textarea"
      :autosize="{ minRows: 4, maxRows: 6 }"
      :maxlength="120"
      show-word-limit
      placeholder="填写实例备注，便于识别"
    />
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="remarkSubmitting" @click="submitRemark">保存备注</el-button>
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

const { remarkVisible, remarkSubmitting, remarkForm, openRemarkDialog, submitRemark } = useConsoleDialogs({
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
    if (value) openRemarkDialog();
    else remarkVisible.value = false;
  },
  { immediate: true },
);

watch(remarkVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>
