<template>
  <el-dialog
    v-model="visible"
    title="新增安全组"
    width="min(30rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <el-form label-position="top">
      <el-form-item label="名称" required>
        <el-input v-model="groupForm.name" :maxlength="64" placeholder="请输入安全组名称" />
      </el-form-item>
      <el-form-item label="描述">
        <el-input
          v-model="groupForm.description"
          type="textarea"
          :autosize="{ minRows: 3, maxRows: 5 }"
          :maxlength="200"
          show-word-limit
          placeholder="选填"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="securityState.submitting" @click="submitSecurityGroup">创建</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useConsoleSecurity } from "../composables/useConsoleSecurity";

const props = defineProps<{
  modelValue: boolean;
  userId: number | string;
  serviceId: number | string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "refresh"): void;
}>();

const serviceId = computed(() => Number(props.serviceId || 0));

const { groupVisible, groupForm, securityState, openSecurityGroupDialog, submitSecurityGroup } = useConsoleSecurity({
  userId: props.userId,
  serviceId,
  onSuccess: () => emit("refresh"),
});

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit("update:modelValue", value),
});

watch(
  () => props.modelValue,
  (value) => {
    if (value) openSecurityGroupDialog();
    else groupVisible.value = false;
  },
  { immediate: true },
);

watch(groupVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>
