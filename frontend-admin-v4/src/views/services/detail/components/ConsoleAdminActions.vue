<template>
  <div class="console-admin-actions">
    <el-button v-if="canReinstall" size="small" @click="reinstallVisible = true">重装系统</el-button>
    <el-button v-if="canRescue" size="small" @click="rescueVisible = true">救援模式</el-button>
    <el-button v-if="canPasswordReset" size="small" @click="resetVisible = true">重置密码</el-button>
    <el-button size="small" @click="nameVisible = true">改名</el-button>
    <el-button size="small" @click="remarkVisible = true">备注</el-button>
    <el-button size="small" @click="openUpstream">上游绑定</el-button>
    <el-button size="small" @click="openPricing">调价</el-button>
    <el-button v-if="canProvision" size="small" @click="openProvision">上游开通</el-button>
    <el-button v-if="canSuspend" type="warning" plain size="small" @click="openSuspend">暂停</el-button>
    <el-button v-if="canUnsuspend" type="success" plain size="small" @click="resumeService">
      恢复
    </el-button>
    <el-button v-if="canRefund" type="danger" plain size="small" @click="openRefund">退款</el-button>

    <NameDialog
      v-model="nameVisible"
      :user-id="userId"
      :service-id="serviceId"
      :detail="detail"
      @refresh="emit('refresh')"
    />
    <RemarkDialog
      v-model="remarkVisible"
      :user-id="userId"
      :service-id="serviceId"
      :detail="detail"
      @refresh="emit('refresh')"
    />
    <PasswordResetDialog
      v-model="resetVisible"
      :user-id="userId"
      :service-id="serviceId"
      :detail="detail"
      @refresh="emit('refresh')"
    />
    <ReinstallDialog
      v-model="reinstallVisible"
      :user-id="userId"
      :service-id="serviceId"
      @refresh="emit('refresh')"
    />
    <RescueDialog
      v-model="rescueVisible"
      :user-id="userId"
      :service-id="serviceId"
      @refresh="emit('refresh')"
    />

    <!-- 上游绑定：两个字段必须成对，否则上游派生的 IP / 系统 / 状态会被清空（v3 validateUpstreamPair） -->
    <el-dialog v-model="upstreamVisible" title="上游绑定" width="460px" append-to-body>
      <el-form ref="upstreamFormRef" :model="upstreamForm" :rules="upstreamRules" label-width="96px">
        <el-form-item label="供应商" prop="supplier_id">
          <el-select
            v-model="upstreamForm.supplier_id"
            placeholder="选择供应商"
            clearable
            filterable
            class="w-full"
          >
            <el-option v-for="item in supplierOptions" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="上游主机 ID" prop="upstream_host_id">
          <el-input-number v-model="upstreamForm.upstream_host_id" :min="1" class="w-full" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="upstreamVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitUpstream">保存</el-button>
      </template>
    </el-dialog>

    <!-- 调价：成交价 + 按续费周期逐项锁定（v3 createLockedPricingForm 的同口径） -->
    <el-dialog v-model="pricingVisible" title="调价" width="620px" append-to-body>
      <el-form label-width="96px">
        <el-form-item label="成交价">
          <el-input-number v-model="pricingForm.amount" :min="0" :precision="2" :step="1" class="w-full" />
        </el-form-item>
        <el-form-item label="锁定计价">
          <el-checkbox v-model="pricingForm.clear_locked_pricing">清空已锁定的周期价格</el-checkbox>
        </el-form-item>
      </el-form>

      <el-table v-if="!pricingForm.clear_locked_pricing && pricingRows.length" :data="pricingRows" size="small" border>
        <el-table-column prop="label" label="续费周期" width="120" />
        <el-table-column label="基础价" width="120">
          <template #default="scope">{{ formatMoney(scope.row.baseAmount) }}</template>
        </el-table-column>
        <el-table-column label="启用锁价" width="100" align="center">
          <template #default="scope">
            <el-switch v-model="scope.row.enabled" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="手工价">
          <template #default="scope">
            <el-input-number
              v-model="scope.row.manual_amount"
              :min="0"
              :precision="2"
              :disabled="!scope.row.enabled"
              size="small"
              class="w-full"
            />
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="pricingVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitPricing">保存</el-button>
      </template>
    </el-dialog>

    <!-- 上游开通 -->
    <el-dialog v-model="provisionVisible" title="上游开通" width="480px" append-to-body>
      <el-alert
        class="mb-12"
        type="info"
        :closable="false"
        show-icon
        title="将为该实例在上游创建主机；已绑定上游时勾选「强制」才会重复开通"
      />
      <el-form label-width="96px">
        <el-form-item label="强制">
          <el-checkbox v-model="provisionForm.force">忽略已绑定状态，强制重新开通</el-checkbox>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="provisionForm.remark" type="textarea" :rows="3" placeholder="备注会写进操作日志" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="provisionVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitProvision">确认开通</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="suspendVisible" title="暂停实例" width="460px" append-to-body>
      <el-alert
        class="mb-12"
        type="warning"
        :closable="false"
        show-icon
        title="暂停后实例将停止服务，到期时间不再推进；客户侧会收到通知"
      />
      <el-form label-width="76px">
        <el-form-item label="原因">
          <el-input
            v-model="suspendReason"
            type="textarea"
            :rows="3"
            maxlength="255"
            show-word-limit
            placeholder="暂停原因（会通知客户）"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="suspendVisible = false">取消</el-button>
        <el-button type="warning" :loading="submitting" @click="submitSuspend">确认暂停</el-button>
      </template>
    </el-dialog>

    <!-- 退款：金额取后端可退金额（不可改），原路退回按 can_original 禁用，原因必填 -->
    <el-dialog v-model="refundVisible" title="实例退款" width="480px" append-to-body>
      <el-form ref="refundFormRef" :model="refundForm" :rules="refundRules" label-width="96px">
        <el-form-item label="退款方式" prop="refund_method">
          <el-radio-group v-model="refundForm.refund_method">
            <el-radio value="balance">退回余额</el-radio>
            <el-radio value="original" :disabled="!canOriginalRefund">原路退回</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="退款金额">
          <el-input :model-value="formatMoney(refundAmount)" disabled />
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="refundForm.remark" type="textarea" :rows="3" placeholder="退款原因（必填）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="refundVisible = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="submitRefund">确认退款</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import type { FormInstance, FormRules } from "element-plus";
import { serviceApi } from "@/api/services";
import { formatMoney } from "@/utils/format";
import NameDialog from "@/views/services/detail/console/dialogs/NameDialog.vue";
import PasswordResetDialog from "@/views/services/detail/console/dialogs/PasswordResetDialog.vue";
import ReinstallDialog from "@/views/services/detail/console/dialogs/ReinstallDialog.vue";
import RemarkDialog from "@/views/services/detail/console/dialogs/RemarkDialog.vue";
import RescueDialog from "@/views/services/detail/console/dialogs/RescueDialog.vue";
import type { ConsoleServiceDetail } from "@/views/services/detail/console/types";

type Row = Record<string, unknown>;

const props = defineProps<{
  userId: string | number;
  serviceId: number | string;
  service: Row;
}>();

const emit = defineEmits<{ (event: "refresh"): void }>();

const detail = computed(() => props.service as unknown as ConsoleServiceDetail);

const actions = computed<Row>(() => {
  const value = props.service.actions;
  return value && typeof value === "object" ? (value as Row) : {};
});

const upstream = computed<Row>(() => {
  const value = props.service.upstream;
  return value && typeof value === "object" ? (value as Row) : {};
});

const status = computed(() => Number(props.service.status ?? -1));
const upstreamHostId = computed(() => Number(upstream.value.host_id || 0));

const available = computed<string[]>(() => {
  const list = actions.value.available;
  return Array.isArray(list) ? list.map((item) => String(item)) : [];
});

const canReinstall = computed(() => Boolean(actions.value.reinstall));
const canRescue = computed(() => Boolean(actions.value.rescue ?? actions.value.reinstall));
const canPasswordReset = computed(() => actions.value.password_reset !== false);
const canProvision = computed(() => Boolean(actions.value.upstream_provision));

/**
 * 暂停 / 恢复的判定照 v3：必须已绑定上游（host_id>0），
 * 暂停只对「运行中(status=1)」，恢复只对「已暂停(status=2)」——
 * 写错状态码会让暂停后的实例永远看不到恢复入口。
 */
const canSuspend = computed(() => status.value === 1 && upstreamHostId.value > 0);
const canUnsuspend = computed(() => status.value === 2 && upstreamHostId.value > 0);

/** 退款：v3 是「不在 开通中/已退款/已取消」且后端 actions 里给了 refund */
const canRefund = computed(() => ![0, 5, 6].includes(status.value) && available.value.includes("refund"));

const nameVisible = ref(false);
const remarkVisible = ref(false);
const resetVisible = ref(false);
const reinstallVisible = ref(false);
const rescueVisible = ref(false);
const upstreamVisible = ref(false);
const pricingVisible = ref(false);
const provisionVisible = ref(false);
const suspendVisible = ref(false);
const refundVisible = ref(false);
const submitting = ref(false);

const upstreamFormRef = ref<FormInstance>();
const refundFormRef = ref<FormInstance>();

const supplierOptions = ref<Array<{ id: number | string; label: string }>>([]);
const upstreamForm = reactive<{ supplier_id?: number | string; upstream_host_id?: number }>({});

const upstreamRules: FormRules = {
  supplier_id: [
    {
      validator: (_rule, value, callback) => {
        // 只填主机 ID 会把 supplier_id 写成 null，上游派生字段随之清空
        if (!value && upstreamForm.upstream_host_id) callback(new Error("填了上游主机 ID 就必须选择供应商"));
        else callback();
      },
      trigger: "blur",
    },
  ],
  upstream_host_id: [
    {
      validator: (_rule, value, callback) => {
        if (value && !upstreamForm.supplier_id) callback(new Error("选择了供应商就必须填上游主机 ID"));
        else callback();
      },
      trigger: "blur",
    },
  ],
};

interface PricingRow {
  cycle: string;
  label: string;
  baseAmount: number;
  enabled: boolean;
  manual_amount?: number;
}

const pricingForm = reactive<{ amount?: number; clear_locked_pricing: boolean }>({
  amount: undefined,
  clear_locked_pricing: false,
});
const pricingRows = ref<PricingRow[]>([]);

const provisionForm = reactive({ force: false, remark: "" });
const suspendReason = ref("");

const refundForm = reactive<{ refund_method: string; remark: string }>({
  refund_method: "balance",
  remark: "",
});

const refundRules: FormRules = {
  refund_method: [{ required: true, message: "请选择退款方式", trigger: "change" }],
  remark: [{ required: true, message: "请填写退款原因", trigger: "blur" }],
};

/** 可退金额以服务端算出的为准：退款金额不允许手改，避免与流水对不上 */
const refundAmount = computed(() => {
  const refund = props.service.refund;
  const refundRecord = refund && typeof refund === "object" ? (refund as Row) : {};
  const order = props.service.order;
  const orderRecord = order && typeof order === "object" ? (order as Row) : {};
  const value = refundRecord.amount ?? props.service.amount ?? orderRecord.amount ?? 0;
  return Number(value) || 0;
});

const canOriginalRefund = computed(() => {
  const refund = props.service.refund;
  const record = refund && typeof refund === "object" ? (refund as Row) : {};
  return record.can_original !== false;
});

const CYCLE_LABELS: Record<string, string> = {
  hourly: "小时",
  daily: "天",
  weekly: "周",
  monthly: "月",
  quarterly: "季",
  semiannually: "半年",
  annually: "年",
  biennially: "两年",
  triennially: "三年",
  onetime: "一次性",
};

async function openUpstream(): Promise<void> {
  upstreamForm.supplier_id = Number(upstream.value.supplier_id || 0) || undefined;
  upstreamForm.upstream_host_id = Number(upstream.value.host_id || 0) || undefined;
  upstreamVisible.value = true;
  if (supplierOptions.value.length) return;
  try {
    supplierOptions.value = await serviceApi.listSupplierOptions();
  } catch {
    supplierOptions.value = [];
  }
}

async function openPricing(): Promise<void> {
  pricingForm.amount = Number(props.service.amount ?? 0) || undefined;
  pricingForm.clear_locked_pricing = false;
  pricingVisible.value = true;
  pricingRows.value = [];
  try {
    // 续费周期与已有的手工锁定价都从续费预览取（v3 也是这条链路）
    const payload = await serviceApi.renewPreview(props.userId, props.serviceId);
    const preview = (payload?.preview || payload || {}) as Row;
    const cycles = Array.isArray(preview.cycles) ? (preview.cycles as Row[]) : [];
    pricingRows.value = cycles.map((item) => {
      const cycle = String(item.billing_cycle || "");
      const locked = item.locked_pricing && typeof item.locked_pricing === "object" ? (item.locked_pricing as Row) : {};
      return {
        cycle,
        label: String(item.billing_cycle_label || CYCLE_LABELS[cycle] || cycle || "-"),
        baseAmount: Number(item.amount ?? 0) || 0,
        enabled: Boolean(locked.enabled),
        manual_amount: locked.manual_amount === null || locked.manual_amount === undefined
          ? undefined
          : Number(locked.manual_amount),
      };
    });
  } catch {
    pricingRows.value = [];
  }
}

function openProvision(): void {
  provisionForm.force = false;
  provisionForm.remark = "";
  provisionVisible.value = true;
}

function openSuspend(): void {
  suspendReason.value = "";
  suspendVisible.value = true;
}

function openRefund(): void {
  refundForm.refund_method = canOriginalRefund.value ? "balance" : "balance";
  refundForm.remark = "";
  refundVisible.value = true;
}

async function submitUpstream(): Promise<void> {
  const valid = await upstreamFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  submitting.value = true;
  try {
    await serviceApi.updateMeta(props.userId, props.serviceId, {
      supplier_id: upstreamForm.supplier_id ? Number(upstreamForm.supplier_id) : null,
      upstream_host_id: upstreamForm.upstream_host_id ? Number(upstreamForm.upstream_host_id) : null,
    });
    upstreamVisible.value = false;
    ElMessage.info("已保存，正在等待上游派生字段回填");
    emit("refresh");
    // v3 绑定后会轮询回填：上游同步有延迟，不轮询就只能看到旧信息
    startBindPolling();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

let bindPoller: ReturnType<typeof setInterval> | null = null;

function startBindPolling(): void {
  stopBindPolling();
  let tries = 0;
  const expected = Number(upstreamForm.upstream_host_id || 0);
  bindPoller = setInterval(async () => {
    tries += 1;
    try {
      const record = (await serviceApi.detail(props.userId, props.serviceId)) as Row;
      const hostId = Number(((record.upstream as Row | undefined)?.host_id as number) || 0);
      if (expected === 0 || hostId === expected) {
        stopBindPolling();
        ElMessage.success("上游信息已同步");
        emit("refresh");
        return;
      }
    } catch {
      // 轮询期间失败不打断，到次数上限再提示
    }
    if (tries >= 12) {
      stopBindPolling();
      ElMessage.warning("上游信息还没同步完成，可稍后点「同步信息」再试");
    }
  }, 5000);
}

function stopBindPolling(): void {
  if (bindPoller) clearInterval(bindPoller);
  bindPoller = null;
}

onUnmounted(stopBindPolling);

async function submitPricing(): Promise<void> {
  submitting.value = true;
  try {
    const lockedPricing = pricingRows.value.reduce<Record<string, { enabled: boolean; manual_amount: number | null }>>(
      (resultMap, row) => {
        if (!row.cycle) return resultMap;
        resultMap[row.cycle] = {
          enabled: Boolean(row.enabled),
          manual_amount:
            row.manual_amount === undefined || row.manual_amount === null ? null : Number(row.manual_amount),
        };
        return resultMap;
      },
      {},
    );
    await serviceApi.updateMeta(props.userId, props.serviceId, {
      amount: pricingForm.amount,
      ...(pricingForm.clear_locked_pricing
        ? { clear_locked_pricing: true }
        : Object.keys(lockedPricing).length
          ? { locked_pricing: lockedPricing }
          : {}),
    });
    pricingVisible.value = false;
    ElMessage.success("价格已更新");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

async function submitProvision(): Promise<void> {
  submitting.value = true;
  try {
    await serviceApi.provisionUpstream(props.userId, props.serviceId, {
      force: provisionForm.force,
      remark: provisionForm.remark,
    });
    provisionVisible.value = false;
    ElMessage.success("已提交上游开通");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

async function submitSuspend(): Promise<void> {
  submitting.value = true;
  try {
    await serviceApi.suspend(props.userId, props.serviceId, { reason: suspendReason.value });
    suspendVisible.value = false;
    ElMessage.success("实例已暂停");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

async function resumeService(): Promise<void> {
  try {
    await ElMessageBox.confirm("确认恢复该实例的服务？", "恢复确认", {
      type: "warning",
      confirmButtonText: "确认恢复",
      cancelButtonText: "取消",
    });
  } catch {
    return;
  }
  submitting.value = true;
  try {
    await serviceApi.unsuspend(props.userId, props.serviceId);
    ElMessage.success("实例已恢复");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}

async function submitRefund(): Promise<void> {
  const valid = await refundFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  try {
    await ElMessageBox.confirm(
      `确认退款 ${formatMoney(refundAmount.value)}？退款会写入资金流水，不可撤销。`,
      "退款确认",
      { type: "warning", confirmButtonText: "确认退款", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }
  submitting.value = true;
  try {
    await serviceApi.refund(props.userId, props.serviceId, {
      refund_method: refundForm.refund_method,
      amount: refundAmount.value,
      remark: refundForm.remark,
    });
    refundVisible.value = false;
    ElMessage.success("退款已提交");
    emit("refresh");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.console-admin-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.console-admin-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
</style>
