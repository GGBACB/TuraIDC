<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="tab-head">
          <span class="tab-head__title">端口转发</span>
          <div class="tab-head__actions">
            <el-button :loading="natState.loading" @click="loadNatForwardings">刷新</el-button>
            <el-button v-if="natState.can_create" type="primary" :disabled="natState.supported === false" @click="natDialogVisible = true">
              添加端口转发
            </el-button>
          </div>
        </div>
      </template>

      <el-alert v-if="natState.error" type="warning" :closable="false" show-icon :title="natState.error" />
      <el-empty
        v-else-if="natState.supported === false"
        :description="natState.message || '当前实例暂不支持 NAT 转发'"
        :image-size="80"
      />
      <el-table v-else v-loading="natState.loading" :data="natState.list" row-key="id" size="small" border>
        <el-table-column prop="name" label="名称" min-width="140">
          <template #default="scope">{{ fieldValue(scope.row.name) }}</template>
        </el-table-column>
        <el-table-column label="公网地址" min-width="160">
          <template #default="scope">{{ fieldValue(scope.row.external_address) }}</template>
        </el-table-column>
        <el-table-column label="内网端口" width="110" align="center">
          <template #default="scope">{{ fieldValue(scope.row.internal_port) }}</template>
        </el-table-column>
        <el-table-column label="协议" width="100" align="center">
          <template #default="scope">
            {{ fieldValue(scope.row.protocol_label || scope.row.protocol) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center">
          <template #default="scope">
            <el-button
              v-if="scope.row.can_delete !== false"
              link
              type="danger"
              :disabled="natState.submitting"
              @click="deleteNatForwarding(scope.row)"
            >
              删除
            </el-button>
            <span v-else>--</span>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="暂无端口转发规则" :image-size="72" />
        </template>
      </el-table>
    </el-card>

    <NatForwardingDialog
      v-model="natDialogVisible"
      :user-id="userId"
      :service-id="serviceId"
      :protocols="natState.protocols"
      @refresh="handleCreated"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { fieldValue } from "@/utils/format";
import NatForwardingDialog from "../dialogs/NatForwardingDialog.vue";
import { useConsoleTabs } from "../composables/useConsoleTabs";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const serviceId = computed(() => Number(props.serviceId || 0));
const natDialogVisible = ref(false);

const { natState, loadNatForwardings, deleteNatForwarding } = useConsoleTabs({
  userId: props.userId,
  serviceId,
  onSuccess: () => emit("refresh"),
});

function handleCreated() {
  void loadNatForwardings();
  emit("refresh");
}

onMounted(() => {
  void loadNatForwardings();
});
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
</style>
