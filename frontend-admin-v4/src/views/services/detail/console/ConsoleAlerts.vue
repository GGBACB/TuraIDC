<template>
  <div v-if="alerts.length" class="console-alerts">
    <el-alert
      v-for="alert in alerts"
      :key="alert.key"
      :type="alert.type"
      :closable="false"
      show-icon
      class="console-alerts__item"
    >
      <template #title>
        <span>{{ alert.text }}</span>
        <el-button v-if="alert.action" link type="primary" class="console-alerts__action" @click="emit('renew')">
          {{ alert.action }}
        </el-button>
      </template>
    </el-alert>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { normalizeConsoleDetail } from "./composables/useConsoleCore";
import type { ConsoleServiceDetail } from "./types";

/**
 * 实例控制台顶部提示条：到期 / 即将到期 / 只读。
 *
 * 与 v3 一致按「到期时间 → 7 天内到期 → 无控制能力」的优先级只展示一条到期提示，
 * 只读提示与到期提示可以同时出现（只读是能力问题，到期是时间问题）。
 */
const props = defineProps<{
  service: ConsoleServiceDetail;
  /** 是否具备完整控制能力（由父级按 actions.module_status / upstream.host_id 判定） */
  canManage?: boolean;
}>();

const emit = defineEmits<{ (e: "renew"): void }>();

const detail = computed(() => normalizeConsoleDetail(props.service || {}));

const remainingMs = computed(() => {
  if (!detail.value.expires_at) return null;
  const expiresAt = new Date(String(detail.value.expires_at).replace(/-/g, "/")).getTime();
  if (!Number.isFinite(expiresAt)) return null;
  return expiresAt - Date.now();
});

const alerts = computed(() => {
  const list: Array<{ key: string; type: "error" | "warning" | "info"; text: string; action?: string }> = [];
  const remaining = remainingMs.value;

  if (remaining !== null && remaining <= 0) {
    list.push({
      key: "expired",
      type: "error",
      text: `实例已于 ${detail.value.expires_at} 到期，续费后可恢复业务。`,
      action: "立即续费",
    });
  } else if (remaining !== null && remaining <= 7 * 24 * 60 * 60 * 1000) {
    list.push({
      key: "expiring",
      type: "warning",
      text: `实例将于 ${detail.value.expires_at} 到期，建议提前续费避免业务中断。`,
      action: "立即续费",
    });
  }

  if (props.canManage === false) {
    list.push({
      key: "readonly",
      type: "info",
      text: "当前实例未接入完整控制能力，页面将以只读模式展示基础信息。",
    });
  }

  return list;
});
</script>

<style lang="scss" scoped>
.console-alerts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.console-alerts__action {
  margin-left: 8px;
}
</style>
