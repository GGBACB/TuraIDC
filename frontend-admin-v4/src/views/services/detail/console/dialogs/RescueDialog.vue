<template>
  <el-dialog
    v-model="visible"
    title="进入救援模式"
    width="min(32rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <el-alert
      type="warning"
      :closable="false"
      show-icon
      title="进入救援模式后实例将重启并挂载救援系统，用于排查系统故障。完成后请在救援系统中执行“exit rescue”或重新安装系统退出。"
      class="mb-12"
    />
    <el-form label-position="top">
      <el-form-item label="救援系统">
        <el-select v-model="rescueState.system" placeholder="请选择救援系统" class="w-full">
          <el-option label="Linux 救援系统" value="1" />
          <el-option label="Windows 救援系统" value="2" />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="warning" :loading="rescueSubmitting" @click="submitRescue">确认进入</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useConsoleRescue } from "../composables/useConsoleRescue";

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

const { rescueVisible, rescueSubmitting, rescueState, openRescueDialog, submitRescue } = useConsoleRescue({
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
    if (value) openRescueDialog();
    else rescueVisible.value = false;
  },
  { immediate: true },
);

watch(rescueVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>

<style lang="scss" scoped>
.mb-12 {
  margin-bottom: 12px;
}

.w-full {
  width: 100%;
}
</style>
