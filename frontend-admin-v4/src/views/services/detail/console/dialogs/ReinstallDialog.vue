<template>
  <el-dialog
    v-model="visible"
    title="重装系统"
    width="min(34rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <div v-loading="reinstallState.loading" element-loading-text="正在加载系统列表" class="dialog-form">
      <el-form label-position="top">
        <el-form-item label="系统分组">
          <el-select
            :model-value="reinstallState.os_group"
            placeholder="请选择系统分组"
            class="w-full"
            @change="handleReinstallGroupChange"
          >
            <el-option
              v-for="(group, groupIndex) in reinstallGroupedOptions"
              :key="groupIndex"
              :label="group.group_name"
              :value="group.group_name"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="系统版本">
          <el-select
            :model-value="reinstallState.os_id"
            placeholder="请选择系统版本"
            class="w-full"
            @change="handleReinstallVersionChange"
          >
            <el-option
              v-for="item in currentReinstallOptions"
              :key="item.os_id"
              :label="item.name"
              :value="String(item.os_id || '')"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="重装会清空系统盘数据且不可恢复，提交前会再确认一次。"
      />
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button
        type="primary"
        :loading="reinstallSubmitting"
        :disabled="!reinstallState.os_id"
        @click="submitReinstall"
      >
        提交重装
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useConsoleReinstall } from "../composables/useConsoleReinstall";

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

const {
  reinstallVisible,
  reinstallSubmitting,
  reinstallState,
  reinstallGroupedOptions,
  currentReinstallOptions,
  openReinstallDialog,
  handleReinstallGroupChange,
  handleReinstallVersionChange,
  submitReinstall,
} = useConsoleReinstall({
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
    if (value) void openReinstallDialog();
    else reinstallVisible.value = false;
  },
  { immediate: true },
);

watch(reinstallVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>

<style lang="scss" scoped>
.dialog-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 120px;
}

.w-full {
  width: 100%;
}
</style>
