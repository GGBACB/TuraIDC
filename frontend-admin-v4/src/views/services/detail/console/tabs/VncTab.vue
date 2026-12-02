<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="tab-head">
          <span class="tab-head__title">VNC 控制台</span>
          <div class="tab-head__actions">
            <el-button type="primary" :loading="vncLoading" @click="handleOpenVnc()">连接 VNC</el-button>
            <el-button :loading="vncLoading" @click="handleOpenVnc('window')">新窗口打开</el-button>
          </div>
        </div>
      </template>

      <p class="vnc-hint">
        {{ vncUrl ? "VNC 控制台已在当前页面载入。" : "点击连接后将向后端申请一次性 VNC 地址。" }}
      </p>

      <div class="vnc-shell">
        <iframe
          v-if="vncUrl"
          :key="vncUrl"
          class="vnc-frame"
          :src="vncUrl"
          title="VNC 控制台"
          allow="clipboard-read; clipboard-write; fullscreen"
          referrerpolicy="no-referrer"
        />
        <div v-else class="vnc-empty">等待连接</div>
      </div>
    </el-card>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useConsoleVnc } from "../composables/useConsoleVnc";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();



const serviceId = computed(() => Number(props.serviceId || 0));

const { vncUrl, vncLoading, handleOpenVnc } = useConsoleVnc({ userId: props.userId, serviceId });


</script>

<style lang="scss" scoped>
.console-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tab-head__title {
  font-size: 14px;
  font-weight: 600;
}

.tab-head__actions {
  display: flex;
  gap: 8px;
}

.vnc-hint {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.vnc-shell {
  min-height: 520px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
}

.vnc-frame {
  width: 100%;
  height: 620px;
  border: 0;
}

.vnc-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 520px;
  font-size: 13px;
  color: var(--el-text-color-placeholder);
}
</style>
