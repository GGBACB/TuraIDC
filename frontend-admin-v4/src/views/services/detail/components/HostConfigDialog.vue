<template>
  <el-dialog
    :model-value="modelValue"
    title="实例改配"
    width="720px"
    destroy-on-close
    append-to-body
    @update:model-value="(value: boolean) => emit('update:modelValue', value)"
  >
    <div class="host-config">
      <!-- 两句口径必须放在表单最上面：留空≠清零，且这是不经订单计费的手工操作 -->
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="留空的项一律按「不改动」处理，填 0 也不会把资源清零"
      />
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="改配只调整上游实例规格，不生成订单、不补差价；计费口径请在订单侧自行处理"
      />

      <el-form label-position="top" class="host-config__form">
        <section class="host-config__section">
          <h4>计算</h4>
          <div class="host-config__grid">
            <el-form-item label="CPU 核数">
              <el-input-number v-model="form.cpu" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("cpu") }}</p>
            </el-form-item>
            <el-form-item label="内存（MB）">
              <el-input-number v-model="form.memory" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("memory") }}</p>
            </el-form-item>
          </div>
        </section>

        <section class="host-config__section">
          <h4>网络</h4>
          <div class="host-config__grid">
            <el-form-item label="入方向带宽（Mbps）">
              <el-input-number v-model="form.in_bw" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("in_bw") }}</p>
            </el-form-item>
            <el-form-item label="出方向带宽（Mbps）">
              <el-input-number v-model="form.out_bw" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("out_bw") }}</p>
            </el-form-item>
            <el-form-item label="流量上限（GB）">
              <el-input-number v-model="form.flow" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("flow") }}</p>
            </el-form-item>
            <el-form-item label="附加 IPv4 数量">
              <el-input-number v-model="form.ip_num" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("ip_num") }}</p>
            </el-form-item>
            <el-form-item label="IPv4 分组">
              <el-input v-model="form.ip_group" clearable maxlength="50" placeholder="留空不改" />
            </el-form-item>
            <el-form-item label="附加 IPv6 数量">
              <el-input-number v-model="form.ipv6_num" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("ipv6_num") }}</p>
            </el-form-item>
          </div>
        </section>

        <section class="host-config__section">
          <h4>存储</h4>
          <div class="host-config__grid">
            <el-form-item label="数据盘容量（GB）">
              <el-input-number v-model="form.disk_size" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("disk_size") }}</p>
            </el-form-item>
            <el-form-item label="数据盘 ID">
              <el-input-number v-model="form.disk_id" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("disk_id") }}</p>
            </el-form-item>
          </div>
          <!-- 只填容量不填盘 ID 时后端自行挑盘：提示一句，避免运营以为必须两项一起填 -->
          <el-alert
            v-if="diskIdMissing"
            type="info"
            :closable="false"
            show-icon
            title="未指定数据盘 ID 时将按容量由上游自行选择磁盘"
          />
        </section>

        <section class="host-config__section">
          <h4>配额</h4>
          <div class="host-config__grid">
            <el-form-item label="快照配额">
              <el-input-number v-model="form.snap_num" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("snap_num") }}</p>
            </el-form-item>
            <el-form-item label="备份配额">
              <el-input-number v-model="form.backup_num" :precision="0" :controls="false" placeholder="留空不改" class="host-config__input" />
              <p class="host-config__range">{{ rangeHint("backup_num") }}</p>
            </el-form-item>
          </div>
        </section>
      </el-form>
    </div>

    <template #footer>
      <el-button @click="close">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">提交改配</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { serviceApi } from "@/api/services";

/**
 * 管理端「实例改配」对话框。
 *
 * 为什么只在管理端：改规格会改变上游资源占用，但本平台没有「按配置项补差价」的订单模型，
 * 所以入口不放进用户控制台，文案里也明确写清这是运营手工操作、不经订单与计费。
 *
 * 交互口径与 v3 一致：每个输入框留空 = 不改该项（后端把不传/空值当「不动」），
 * 因此只提交真正填了值的字段；范围校验在前端先做一遍给中文提示，
 * 不把明显的非法值丢给后端与上游。
 */

type NumericKey =
  | "cpu"
  | "memory"
  | "in_bw"
  | "out_bw"
  | "flow"
  | "ip_num"
  | "ipv6_num"
  | "disk_size"
  | "disk_id"
  | "snap_num"
  | "backup_num";

interface FieldRule {
  key: NumericKey;
  label: string;
  min: number;
  max: number;
  /** 为 true 时范围说明只写「正整数」，不列上限 */
  positiveOnly?: boolean;
}

const props = withDefaults(
  defineProps<{
    modelValue?: boolean;
    userId: number | string;
    serviceId: number | string;
  }>(),
  { modelValue: false },
);

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void;
  (event: "success", payload: Record<string, unknown>): void;
}>();

/** 与后端 ChangeServiceHostConfigRequest / ServiceHostConfigService::FIELD_RULES 逐项对齐 */
const FIELD_RULES: FieldRule[] = [
  { key: "cpu", label: "CPU 核数", min: 1, max: 256 },
  { key: "memory", label: "内存", min: 128, max: 1048576 },
  { key: "in_bw", label: "入方向带宽", min: 1, max: 100000 },
  { key: "out_bw", label: "出方向带宽", min: 1, max: 100000 },
  { key: "flow", label: "流量上限", min: 1, max: 10485760 },
  { key: "ip_num", label: "附加 IPv4 数量", min: 1, max: 253 },
  { key: "ipv6_num", label: "附加 IPv6 数量", min: 1, max: 253 },
  { key: "disk_size", label: "数据盘容量", min: 1, max: 65536 },
  // 盘 ID 后端只校验 >=1，不给上限
  { key: "disk_id", label: "数据盘 ID", min: 1, max: Number.MAX_SAFE_INTEGER, positiveOnly: true },
  { key: "snap_num", label: "快照配额", min: 0, max: 1024 },
  { key: "backup_num", label: "备份配额", min: 0, max: 1024 },
];

interface HostConfigForm {
  cpu?: number | null;
  memory?: number | null;
  in_bw?: number | null;
  out_bw?: number | null;
  flow?: number | null;
  ip_num?: number | null;
  ipv6_num?: number | null;
  disk_size?: number | null;
  disk_id?: number | null;
  snap_num?: number | null;
  backup_num?: number | null;
  ip_group: string;
}

function createForm(): HostConfigForm {
  return {
    cpu: undefined,
    memory: undefined,
    in_bw: undefined,
    out_bw: undefined,
    flow: undefined,
    ip_num: undefined,
    ipv6_num: undefined,
    disk_size: undefined,
    disk_id: undefined,
    snap_num: undefined,
    backup_num: undefined,
    ip_group: "",
  };
}

const form = reactive<HostConfigForm>(createForm());
const submitting = ref(false);

const ruleMap = new Map(FIELD_RULES.map((rule) => [rule.key, rule] as const));

/** 输入框下面的范围说明：让运营在填之前就知道边界，而不是提交后被弹窗纠正 */
function rangeHint(key: NumericKey): string {
  const rule = ruleMap.get(key);
  if (!rule) return "";
  return rule.positiveOnly ? "正整数" : `可填范围 ${rule.min} – ${rule.max}`;
}

const diskIdMissing = computed(
  () => Boolean(form.disk_size) && (form.disk_id === undefined || form.disk_id === null),
);

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) Object.assign(form, createForm());
  },
);

function close(): void {
  emit("update:modelValue", false);
}

/** 只收填了值的字段；null 与 undefined 都按「不改」处理 */
function buildPayload(): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const rule of FIELD_RULES) {
    const value = form[rule.key];
    if (value === undefined || value === null) continue;
    payload[rule.key] = Number(value);
  }
  const ipGroup = form.ip_group.trim();
  if (ipGroup !== "") payload.ip_group = ipGroup;
  return payload;
}

/** 前端先按后端同一套 min/max 校验，返回第一条中文提示；通过返回空串 */
function validatePayload(): string {
  for (const rule of FIELD_RULES) {
    const value = form[rule.key];
    if (value === undefined || value === null) continue;
    const numeric = Number(value);
    if (!Number.isInteger(numeric)) return `${rule.label}必须是整数`;
    if (numeric < rule.min || numeric > rule.max) {
      return rule.positiveOnly
        ? `${rule.label}需为正整数`
        : `${rule.label}需在 ${rule.min} – ${rule.max} 之间`;
    }
  }
  return "";
}

async function submit(): Promise<void> {
  const invalid = validatePayload();
  if (invalid) {
    ElMessage.warning(invalid);
    return;
  }

  const payload = buildPayload();
  if (Object.keys(payload).length === 0) {
    ElMessage.warning("请至少填写一项要变更的规格");
    return;
  }

  submitting.value = true;
  try {
    const response = await serviceApi.hostConfig(props.userId, props.serviceId, payload);
    // 成功提示用后端/上游原文（多为「已提交变更」这类上游措辞），没有才回落到本地文案
    const message = String(toRecord(response).message || "").trim();
    ElMessage.success(message || "改配已提交");
    emit("success", toRecord(response));
    close();
  } catch {
    // 上游原因由请求层原样透出（「当前上游不支持在线变更规格」等）
  } finally {
    submitting.value = false;
  }
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}
</script>

<style lang="scss" scoped>
.host-config {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.host-config :deep(.el-alert) {
  align-items: flex-start;
}

.host-config__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.host-config__section h4 {
  position: relative;
  padding-left: 10px;
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 650;
  line-height: 22px;
  color: var(--el-text-color-primary);
}

.host-config__section h4::before {
  position: absolute;
  inset: 4px auto 4px 0;
  width: 3px;
  content: "";
  background: var(--el-color-primary);
  border-radius: 2px;
}

.host-config__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

// 输入框与下面的范围说明竖排，副标题不挤到输入框右侧
.host-config__grid :deep(.el-form-item) {
  margin-bottom: 10px;
}

.host-config__grid :deep(.el-form-item__content) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: stretch;
}

.host-config__input {
  width: 100%;
}

.host-config__range {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  line-height: 1.4;
  color: var(--el-text-color-placeholder);
  white-space: nowrap;
}

@media (width <= 640px) {
  .host-config__grid {
    grid-template-columns: 1fr;
  }
}
</style>
