<template>
  <el-dialog
    v-model="visible"
    title="实例改配"
    width="min(45rem, calc(100vw - 2rem))"
    destroy-on-close
    append-to-body
  >
    <div class="host-config">
      <!-- 两句口径必须在表单最上面：留空≠清零，以及这是不经订单计费的手工操作 -->
      <el-alert
        type="info"
        :closable="false"
        show-icon
        title="留空表示不修改该项：只有填了值的项才会提交，留空不会被当成清零。"
      />
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="这是运营手工改配，不生成订单、不走本平台计费。改完请自行到账务侧处理差价与后续续费金额。"
      />

      <section class="host-config__section">
        <h4>计算</h4>
        <div class="host-config__grid">
          <div class="host-config__item">
            <span>CPU 核数</span>
            <el-input-number v-model="form.cpu" :min="1" :max="256" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("cpu") }}</p>
          </div>
          <div class="host-config__item">
            <span>内存（MB）</span>
            <el-input-number v-model="form.memory" :min="128" :max="1048576" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("memory") }}</p>
          </div>
        </div>
      </section>

      <section class="host-config__section">
        <h4>网络</h4>
        <div class="host-config__grid">
          <div class="host-config__item">
            <span>入带宽（Mbps）</span>
            <el-input-number v-model="form.in_bw" :min="1" :max="100000" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("in_bw") }}</p>
          </div>
          <div class="host-config__item">
            <span>出带宽（Mbps）</span>
            <el-input-number v-model="form.out_bw" :min="1" :max="100000" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("out_bw") }}</p>
          </div>
          <div class="host-config__item">
            <span>流量上限（GB）</span>
            <el-input-number v-model="form.flow" :min="1" :max="10485760" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("flow") }}</p>
          </div>
          <div class="host-config__item">
            <span>附加 IPv4 数量</span>
            <el-input-number v-model="form.ip_num" :min="1" :max="253" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("ip_num") }}</p>
          </div>
          <div class="host-config__item">
            <span>IPv4 地址组</span>
            <el-input v-model="form.ip_group" clearable :maxlength="64" placeholder="例如 hk-ips，留空表示不修改" />
          </div>
          <div class="host-config__item">
            <span>附加 IPv6 数量</span>
            <el-input-number v-model="form.ipv6_num" :min="1" :max="253" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("ipv6_num") }}</p>
          </div>
        </div>
      </section>

      <section class="host-config__section">
        <h4>存储</h4>
        <div class="host-config__grid">
          <div class="host-config__item">
            <span>数据盘容量（GB）</span>
            <el-input-number v-model="form.disk_size" :min="1" :max="65536" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("disk_size") }}</p>
          </div>
          <div class="host-config__item">
            <span>数据盘 ID</span>
            <el-input-number v-model="form.disk_id" :min="1" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">正整数</p>
          </div>
        </div>
        <el-alert
          v-if="diskIdMissing"
          type="info"
          :closable="false"
          show-icon
          class="host-config__note"
          title="已填数据盘容量但没填数据盘 ID：后端会自行挑一块数据盘。需要指定具体磁盘时请补上 ID。"
        />
      </section>

      <section class="host-config__section">
        <h4>配额</h4>
        <div class="host-config__grid">
          <div class="host-config__item">
            <span>快照数</span>
            <el-input-number v-model="form.snap_num" :min="0" :max="1024" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("snap_num") }}</p>
          </div>
          <div class="host-config__item">
            <span>备份数</span>
            <el-input-number v-model="form.backup_num" :min="0" :max="1024" :controls="false" placeholder="留空不修改" />
            <p class="host-config__range">{{ rangeHint("backup_num") }}</p>
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">确认改配</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ElMessage } from "element-plus";
import { computed, reactive, ref, watch } from "vue";
import { serviceApi } from "@/api/services";
import { resolveErrorMessage } from "../composables/useConsoleCore";
import type { ServiceHostConfigPayload } from "../types";

/**
 * 管理端「实例改配」对话框。
 *
 * 为什么只在管理端：改规格会改变上游资源占用，但本平台没有「按配置项补差价」的订单模型，
 * 所以入口不放进用户控制台，文案里也明确写清这是运营手工操作、不经订单与计费。
 *
 * 交互口径：每个输入框留空 = 不改该项（后端把不传/空值当「不动」，传 0 也不是清零），
 * 因此这里只提交真正填了值的字段；范围校验在前端按后端同一套 min/max 先做一遍。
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
  /** 范围说明；空串表示只要求正整数 */
  rangeLabel?: string;
}

const props = defineProps<{
  modelValue: boolean;
  userId: number | string;
  serviceId: number | string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "refresh"): void;
}>();

/** 与后端 ServiceHostConfigService::FIELD_RULES 逐项对齐（同一套 min/max） */
const FIELD_RULES: FieldRule[] = [
  { key: "cpu", label: "CPU 核数", min: 1, max: 256 },
  { key: "memory", label: "内存", min: 128, max: 1048576 },
  { key: "in_bw", label: "入带宽", min: 1, max: 100000 },
  { key: "out_bw", label: "出带宽", min: 1, max: 100000 },
  { key: "flow", label: "流量上限", min: 1, max: 10485760 },
  { key: "ip_num", label: "附加 IPv4 数量", min: 1, max: 253 },
  { key: "ipv6_num", label: "附加 IPv6 数量", min: 1, max: 253 },
  { key: "disk_size", label: "数据盘容量", min: 1, max: 65536 },
  { key: "disk_id", label: "数据盘 ID", min: 1, max: Number.MAX_SAFE_INTEGER, rangeLabel: "" },
  { key: "snap_num", label: "快照数", min: 0, max: 1024 },
  { key: "backup_num", label: "备份数", min: 0, max: 1024 },
];

function createForm() {
  return {
    cpu: undefined as number | undefined,
    memory: undefined as number | undefined,
    in_bw: undefined as number | undefined,
    out_bw: undefined as number | undefined,
    flow: undefined as number | undefined,
    ip_num: undefined as number | undefined,
    ipv6_num: undefined as number | undefined,
    disk_size: undefined as number | undefined,
    disk_id: undefined as number | undefined,
    snap_num: undefined as number | undefined,
    backup_num: undefined as number | undefined,
    ip_group: "",
  };
}

const form = reactive(createForm());
const submitting = ref(false);

const ruleMap = new Map(FIELD_RULES.map((rule) => [rule.key, rule] as const));

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit("update:modelValue", value),
});

/** 输入框下面的范围说明：让运营在填之前就知道边界，而不是提交后被弹窗纠正 */
function rangeHint(key: NumericKey) {
  const rule = ruleMap.get(key);
  if (!rule) return "";
  return rule.rangeLabel === "" ? "正整数" : `可填 ${rule.min}–${rule.max}`;
}

const diskIdMissing = computed(
  () => form.disk_size !== undefined && form.disk_size !== null && (form.disk_id === undefined || form.disk_id === null),
);

watch(
  () => props.modelValue,
  (value) => {
    if (value) Object.assign(form, createForm());
  },
  { immediate: true },
);

/** 只收填了值的字段；null 与 undefined 都按「不改」处理 */
function buildPayload(): ServiceHostConfigPayload {
  const payload: ServiceHostConfigPayload = {};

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

    // el-input-number 清空时会回 null，这里统一按数字再判一次
    const numeric = Number(value);
    if (!Number.isInteger(numeric)) {
      return `${rule.label}必须是整数`;
    }
    if (numeric < rule.min || numeric > rule.max) {
      return `${rule.label}需要在 ${rule.min}–${rule.max} 之间`;
    }
  }

  return "";
}

async function submit() {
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
    ElMessage.success(String((response as { message?: string } | undefined)?.message || "改配已提交"));
    emit("refresh");
    visible.value = false;
  } catch (error: unknown) {
    // 上游原因必须原样透出（「当前上游不支持在线变更规格」「CPU 不能低于当前值」等）
    ElMessage.error(resolveErrorMessage(error, "改配失败"));
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.host-config {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 62vh;
  overflow: auto;
}

.host-config__section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.host-config__section h4 {
  position: relative;
  padding-left: 10px;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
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
  gap: 12px 16px;
}

.host-config__item {
  display: flex;
  flex-direction: column;
  gap: 4px;

  > span {
    font-size: 13px;
    color: var(--el-text-color-regular);
  }

  :deep(.el-input-number) {
    width: 100%;
  }
}

.host-config__range {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--el-text-color-placeholder);
}

.host-config__note {
  margin-top: 4px;
}

@media (width <= 640px) {
  .host-config__grid {
    grid-template-columns: 1fr;
  }
}
</style>
