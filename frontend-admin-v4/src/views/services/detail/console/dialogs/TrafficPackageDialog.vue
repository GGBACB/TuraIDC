<template>
  <el-dialog
    v-model="visible"
    title="购买流量包"
    width="min(36rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <div v-loading="trafficLoading" element-loading-text="正在加载流量包" class="traffic-body">
      <template v-if="trafficData?.supported !== false && trafficPackages.length">
        <div class="traffic-summary">
          <div>
            <span>当前流量</span>
            <strong>
              {{ trafficData?.traffic?.usage_label || detail?.traffic?.usage_label || "0G" }} /
              {{ trafficData?.traffic?.limit_label || detail?.traffic?.limit_label || "不限" }}
            </strong>
          </div>
          <div>
            <span>剩余流量</span>
            <strong>
              {{ trafficData?.traffic?.remaining_label || detail?.traffic?.remaining_label || "不限" }}
            </strong>
          </div>
        </div>

        <el-radio-group v-model="trafficForm.target_value" class="traffic-group" @change="handleTrafficPackageChange">
          <el-radio-button
            v-for="(item, itemIndex) in trafficPackages"
            :key="itemIndex"
            :value="Number(item.target_value || 0)"
          >
            <span class="traffic-option">
              <strong>{{ item.target_label || item.label || `${item.target_value}G` }}</strong>
              <em>¥{{ formatMoney(item.price || 0) }}</em>
            </span>
          </el-radio-button>
        </el-radio-group>

        <div class="traffic-total-line">
          <span>{{ selectedTrafficPackage?.target_label || selectedTrafficPackage?.label || "已选档位" }}</span>
          <strong>{{ trafficQuoting ? "报价中" : `¥${trafficPayableAmount}` }}</strong>
        </div>
      </template>
      <el-empty
        v-else-if="!trafficLoading"
        :description="trafficData?.message || '暂无可购买流量包'"
        :image-size="72"
      />
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button
        type="primary"
        :loading="trafficSubmitting"
        :disabled="trafficLoading || trafficQuoting || !trafficForm.target_value || !trafficPackages.length"
        @click="submitTrafficPackageOrder"
      >
        创建账单
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { formatMoney } from "@/utils/format";
import { useConsoleTrafficPackages } from "../composables/useConsoleTrafficPackages";
import type { ConsoleServiceDetail } from "../types";

const props = defineProps<{
  modelValue: boolean;
  userId: number | string;
  serviceId: number | string;
  /** 实例详情：弹窗打开前先用它兜底展示当前流量 */
  detail?: ConsoleServiceDetail | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "refresh"): void;
}>();

const serviceId = computed(() => Number(props.serviceId || 0));

const {
  trafficVisible,
  trafficLoading,
  trafficQuoting,
  trafficSubmitting,
  trafficData,
  trafficForm,
  trafficPackages,
  selectedTrafficPackage,
  trafficPayableAmount,
  openTrafficPackageDialog,
  handleTrafficPackageChange,
  submitTrafficPackageOrder,
} = useConsoleTrafficPackages({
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
    if (value) void openTrafficPackageDialog();
    else trafficVisible.value = false;
  },
  { immediate: true },
);

watch(trafficVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>

<style lang="scss" scoped>
.traffic-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 140px;
}

.traffic-summary {
  display: flex;
  gap: 32px;

  div {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  strong {
    font-size: 16px;
  }
}

.traffic-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.traffic-option {
  display: flex;
  gap: 8px;
  align-items: baseline;

  em {
    font-style: normal;
    color: var(--el-color-danger);
  }
}

.traffic-total-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);

  strong {
    font-size: 18px;
    color: var(--el-color-danger);
  }
}
</style>
