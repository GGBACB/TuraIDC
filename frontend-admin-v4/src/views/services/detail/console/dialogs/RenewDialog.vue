<template>
  <el-dialog
    v-model="visible"
    title="实例续费"
    width="min(34rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <div v-loading="renewLoading" element-loading-text="正在加载续费信息" class="renew-body">
      <template v-if="renewData">
        <el-radio-group v-model="renewForm.billing_cycle" class="renew-cycle-group" @change="handleRenewCycleChange">
          <el-radio-button
            v-for="(cycle, cycleIndex) in renewData.cycles || []"
            :key="cycleIndex"
            :value="cycle.billing_cycle"
          >
            {{ cycle.billing_cycle_label }} · ¥{{ formatMoney(cycle.amount) }}
          </el-radio-button>
        </el-radio-group>

        <div v-if="renewCoupons.length" class="renew-coupon-row">
          <span class="renew-label">续费优惠</span>
          <el-select
            :model-value="renewForm.user_coupon_id || undefined"
            clearable
            placeholder="选择优惠券"
            class="renew-coupon-select"
            @change="handleRenewCouponChange"
          >
            <el-option
              v-for="coupon in renewCoupons"
              :key="coupon.id"
              :label="`${coupon.name} · ${coupon.discount_label}`"
              :value="coupon.id"
            />
          </el-select>
        </div>

        <div v-if="renewHasAgentDiscount" class="renew-agent-discount">
          <span class="renew-original-amount">原价 ¥{{ renewOriginalAmount }}</span>
          <span class="renew-agent-label">
            代理折扣（{{ renewAgentGroupName }}）{{ renewAgentDiscountRate / 10 }}折
          </span>
        </div>

        <div class="renew-total-line">
          <span>本次应付</span>
          <strong>¥{{ renewAmount }}</strong>
        </div>
      </template>
      <el-empty v-else-if="!renewLoading" description="未获取到可续费周期" :image-size="72" />
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="renewSubmitting" :disabled="!renewForm.billing_cycle" @click="submitRenew">
        创建续费账单
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { formatMoney } from "@/utils/format";
import { useConsoleRenew } from "../composables/useConsoleRenew";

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
  renewVisible,
  renewLoading,
  renewSubmitting,
  renewData,
  renewForm,
  renewAmount,
  renewOriginalAmount,
  renewAgentDiscountRate,
  renewAgentGroupName,
  renewHasAgentDiscount,
  renewCoupons,
  openRenewDialog,
  handleRenewCycleChange,
  handleRenewCouponChange,
  submitRenew,
} = useConsoleRenew({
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
    if (value) void openRenewDialog();
    else renewVisible.value = false;
  },
  { immediate: true },
);

watch(renewVisible, (value) => {
  if (!value && props.modelValue) visible.value = false;
});
</script>

<style lang="scss" scoped>
.renew-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 120px;
}

.renew-cycle-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.renew-coupon-row {
  display: flex;
  gap: 12px;
  align-items: center;
}

.renew-label {
  flex: none;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.renew-coupon-select {
  flex: 1;
}

.renew-agent-discount {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.renew-original-amount {
  font-size: 13px;
  color: var(--el-text-color-placeholder);
  text-decoration: line-through;
}

.renew-agent-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-primary);
}

.renew-total-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);

  strong {
    font-size: 20px;
    color: var(--el-color-danger);
  }
}
</style>
