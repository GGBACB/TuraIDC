<template>
  <el-dialog
    v-model="visible"
    title="新增安全组规则"
    width="min(34rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <el-form label-position="top">
      <el-form-item label="方向" required>
        <el-select v-model="ruleForm.direction" placeholder="请选择方向" class="w-full">
          <el-option
            v-for="item in directionOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="String(item.value)"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="协议" required>
        <el-select v-model="ruleForm.protocol" placeholder="请选择协议" class="w-full" @change="onProtocolChange">
          <el-option
            v-for="item in protocolOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="String(item.value)"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="端口" required>
        <el-input
          v-model="ruleForm.port"
          :placeholder="
            isPortDisabled
              ? isAllPortProtocol
                ? '全部端口（自动填充）'
                : '该协议无端口（自动处理）'
              : '例如 22 或 80-90'
          "
          :disabled="isPortDisabled"
        />
      </el-form-item>
      <el-form-item label="IP 范围" required>
        <el-input v-model="ruleForm.ip" placeholder="例如 0.0.0.0/0" />
      </el-form-item>
      <el-form-item label="备注">
        <el-input
          v-model="ruleForm.description"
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
      <el-button type="primary" :loading="securityState.submitting" @click="submitSecurityRule">创建规则</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useConsoleSecurity } from "../composables/useConsoleSecurity";
import type { ConsoleSelectOption } from "../types";

const props = defineProps<{
  modelValue: boolean;
  userId: number | string;
  serviceId: number | string;
  /** 规则挂到哪个安全组：安全组列表里当前选中的那条 */
  groupId: number | string;
  directions?: ConsoleSelectOption[];
  protocols?: ConsoleSelectOption[];
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "refresh"): void;
}>();

const serviceId = computed(() => Number(props.serviceId || 0));
const directionOptions = computed(() => props.directions || []);
const protocolOptions = computed(() => props.protocols || []);

const {
  securityState,
  activeSecurityGroupId,
  ruleVisible,
  ruleForm,
  isPortDisabled,
  isAllPortProtocol,
  onProtocolChange,
  openSecurityRuleDialog,
  submitSecurityRule,
} = useConsoleSecurity({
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
      ruleVisible.value = false;
      return;
    }
    // 选项与目标安全组由外层传入：弹窗自己再拉一次安全组会多打两轮上游接口
    securityState.directions = directionOptions.value;
    securityState.protocols = protocolOptions.value;
    activeSecurityGroupId.value = Number(props.groupId || 0);
    openSecurityRuleDialog();
  },
  { immediate: true },
);

watch(ruleVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>

<style lang="scss" scoped>
.w-full {
  width: 100%;
}
</style>
