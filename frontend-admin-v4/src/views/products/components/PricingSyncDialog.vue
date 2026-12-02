<template>
  <el-dialog
    :model-value="visible"
    title="按月价同步到其他周期"
    width="620px"
    @update:model-value="(value: boolean) => emit('update:visible', value)"
  >
    <p class="source-line">来源：月付价 ¥{{ monthlyPriceText }}</p>

    <el-checkbox-group v-model="selectedCycles" class="cycle-list">
      <div v-for="row in rows" :key="row.cycle" class="cycle-row">
        <el-checkbox :value="row.cycle">{{ row.label }}</el-checkbox>
        <span class="cycle-row__months">{{ row.months }} 个月</span>
        <span class="cycle-row__current">{{ row.current }}</span>
        <span class="cycle-row__arrow">→</span>
        <strong class="cycle-row__next">{{ row.next }}</strong>
        <el-tag v-if="row.hasCurrent" size="small" type="warning" effect="light">已有价格</el-tag>
      </div>
    </el-checkbox-group>

    <div class="overwrite-row">
      <el-switch v-model="overwrite" />
      <div class="overwrite-row__text">
        <strong>覆盖已有价格</strong>
        <span>关闭时只写入当前为空的周期，已有价格原样保留。</span>
      </div>
    </div>

    <div class="notice">
      <strong>不会一并复制的东西</strong>
      <ul>
        <li>代理折扣组（按分组统一生效，与周期无关）</li>
        <li>优惠券（作用范围独立配置）</li>
        <li>预设优惠规则（在定价策略里维护）</li>
      </ul>
    </div>

    <p v-if="!monthlyValid" class="blocked">月付价必须大于 0 才能同步</p>

    <template #footer>
      <el-button @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :loading="submitting" :disabled="!canSubmit" @click="submit">确认同步</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { BILLING_CYCLE_MONTHS, BILLING_CYCLE_OPTIONS } from "@/api/coupons";
import { productApi, type ProductPricingSyncResult } from "@/api/products";

/**
 * 按月价同步到其他周期。
 *
 * 一次性动作、不建立持续联动：预览用整数分本地算，真正落库的金额只由服务端决定，
 * 提交后以返回的 pricing 回填表单。
 */
const props = withDefaults(
  defineProps<{
    visible?: boolean;
    productId?: number | string | null;
    monthlyPrice?: number | string | null;
    currentPrices?: Record<string, number | string | null | undefined>;
  }>(),
  { visible: false, productId: null, monthlyPrice: 0, currentPrices: () => ({}) },
);

const emit = defineEmits<{
  "update:visible": [value: boolean];
  synced: [result: ProductPricingSyncResult];
}>();

const targetCycles = ["quarterly", "semiannually", "annually"];
const selectedCycles = ref<string[]>([...targetCycles]);
const overwrite = ref(true);
const submitting = ref(false);

function toCents(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

function centsToText(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const monthlyValid = computed(() => toCents(props.monthlyPrice) > 0);
const monthlyPriceText = computed(() => centsToText(toCents(props.monthlyPrice)));
const canSubmit = computed(() => Boolean(props.productId) && monthlyValid.value && selectedCycles.value.length > 0);

const rows = computed(() =>
  targetCycles.map((cycle) => {
    const months = BILLING_CYCLE_MONTHS[cycle] ?? 0;
    const currentCents = toCents(props.currentPrices?.[cycle]);
    return {
      cycle,
      label: BILLING_CYCLE_OPTIONS.find((item) => item.value === cycle)?.label || cycle,
      months,
      next: centsToText(toCents(props.monthlyPrice) * months),
      current: centsToText(currentCents),
      hasCurrent: currentCents > 0,
    };
  }),
);

// 每次打开都回到「全选 + 覆盖」，上一次的勾选不该悄悄延续到下一次覆盖
watch(
  () => props.visible,
  (visible) => {
    if (!visible) return;
    selectedCycles.value = [...targetCycles];
    overwrite.value = true;
  },
);

async function submit() {
  if (!props.productId) return;
  if (!monthlyValid.value) {
    ElMessage.warning("月付价必须大于 0");
    return;
  }
  const toCycles = targetCycles.filter((cycle) => selectedCycles.value.includes(cycle));
  if (!toCycles.length) {
    ElMessage.warning("至少选择一个周期");
    return;
  }

  submitting.value = true;
  try {
    const result = await productApi.copyPricing(props.productId, {
      from_cycle: "monthly",
      to_cycles: toCycles,
      overwrite: overwrite.value,
    });
    emit("synced", result);
    emit("update:visible", false);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.source-line {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.cycle-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.cycle-row {
  display: flex;
  gap: 10px;
  align-items: center;
  font-variant-numeric: tabular-nums;
}

.cycle-row__months {
  min-width: 72px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

.cycle-row__current {
  color: var(--el-text-color-secondary);
  text-decoration: line-through;
}

.cycle-row__arrow {
  color: var(--el-text-color-placeholder);
}

.cycle-row__next {
  color: var(--el-color-primary);
}

.overwrite-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin-top: 14px;
}

.overwrite-row__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.overwrite-row__text span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.notice {
  padding: 10px 12px;
  margin-top: 14px;
  background: var(--el-fill-color-light);
  border-radius: 6px;
}

.notice ul {
  padding-left: 18px;
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--el-text-color-secondary);
}

.blocked {
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--el-color-danger);
}
</style>
