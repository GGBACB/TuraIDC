<template>
  <el-dialog
    v-model="visible"
    title="重置实例密码"
    width="min(30rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <el-form label-position="top" class="dialog-form">
      <el-form-item label="新密码" required>
        <div class="password-row">
          <el-input
            v-model="passwordForm.password"
            type="password"
            show-password
            placeholder="至少 8 位"
            autocomplete="new-password"
          />
          <el-tooltip content="生成强密码" placement="top">
            <el-button class="dice-button" aria-label="生成强密码" @click="generateStrongPassword">
              <el-icon><MagicStick /></el-icon>
            </el-button>
          </el-tooltip>
        </div>
      </el-form-item>
      <el-form-item label="确认密码" required>
        <el-input
          v-model="passwordForm.password_confirmation"
          type="password"
          show-password
          placeholder="再次输入新密码"
          autocomplete="new-password"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="passwordSubmitting" @click="submitResetPassword">提交</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { MagicStick } from "@element-plus/icons-vue";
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

const {
  passwordVisible,
  passwordSubmitting,
  passwordForm,
  openPasswordDialog,
  generateStrongPassword,
  submitResetPassword,
} = useConsoleDialogs({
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
    if (value) openPasswordDialog();
    else passwordVisible.value = false;
  },
  { immediate: true },
);

watch(passwordVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>

<style lang="scss" scoped>
.password-row {
  display: flex;
  gap: 8px;
  width: 100%;
}

.dice-button {
  flex: none;
}
</style>
