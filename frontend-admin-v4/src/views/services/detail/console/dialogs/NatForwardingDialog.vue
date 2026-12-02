<template>
  <el-dialog
    v-model="visible"
    title="添加端口转发"
    width="min(30rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <el-form label-width="96px" label-position="right">
      <el-form-item label="名称" required>
        <el-input v-model="natForm.name" :maxlength="255" placeholder="例如：Web 服务" />
      </el-form-item>
      <el-form-item label="公网端口">
        <el-input v-model="natForm.ext_port" :maxlength="5" placeholder="留空由上游分配" />
      </el-form-item>
      <el-form-item label="内网端口" required>
        <el-input v-model="natForm.int_port" :maxlength="5" placeholder="例如：80" />
      </el-form-item>
      <el-form-item label="协议" required>
        <el-select v-model="natForm.protocol" placeholder="请选择协议" class="w-full">
          <el-option
            v-for="protocol in natState.protocols"
            :key="String(protocol.value)"
            :value="String(protocol.value)"
            :label="protocol.label"
          />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="natState.submitting" @click="submitNatForwarding">创建</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useConsoleTabs } from "../composables/useConsoleTabs";
import type { ConsoleSelectOption } from "../types";

const props = defineProps<{
  modelValue: boolean;
  userId: number | string;
  serviceId: number | string;
  /** 可转发的协议由列表接口下发，弹窗不再重复请求 */
  protocols?: ConsoleSelectOption[];
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "refresh"): void;
}>();

const serviceId = computed(() => Number(props.serviceId || 0));

const { natState, natVisible, natForm, openNatForwardingDialog, submitNatForwarding } = useConsoleTabs({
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
    if (!value) {
      natVisible.value = false;
      return;
    }
    natState.protocols = props.protocols || [];
    openNatForwardingDialog();
  },
  { immediate: true },
);

watch(natVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>

<style lang="scss" scoped>
.w-full {
  width: 100%;
}
</style>
