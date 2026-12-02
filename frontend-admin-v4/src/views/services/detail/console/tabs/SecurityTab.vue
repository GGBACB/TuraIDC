<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="tab-head">
          <span class="tab-head__title">安全组</span>
          <div class="tab-head__actions">
            <el-button :loading="securityState.loading" @click="loadSecurityGroups(true)">刷新</el-button>
            <el-button
              v-if="securityState.canCreate"
              type="primary"
              :disabled="securityState.supported === false"
              @click="groupDialogVisible = true"
            >
              新建安全组
            </el-button>
          </div>
        </div>
      </template>

      <el-alert
        v-if="securityState.error"
        type="warning"
        :closable="false"
        show-icon
        :title="securityState.error"
      />
      <el-empty
        v-else-if="securityState.supported === false"
        :description="securityState.message || '当前实例暂不支持安全组'"
        :image-size="80"
      />
      <template v-else>
        <div v-if="securityState.groups.length" class="group-list">
          <article
            v-for="group in securityState.groups"
            :key="group.id"
            class="group-card"
            :class="{ 'is-active': activeSecurityGroup?.id === group.id }"
            @click="group.can_view !== false && selectSecurityGroup(group)"
          >
            <div class="group-card__main">
              <div class="group-card__title">
                <strong>{{ group.name || `安全组 #${group.id}` }}</strong>
                <el-tag size="small" effect="plain">ID {{ group.id }}</el-tag>
                <el-tag v-if="group.is_applied" size="small" type="success" effect="light">已应用</el-tag>
                <el-tag v-else size="small" effect="light">未应用</el-tag>
              </div>
              <p>{{ group.description || '暂无备注说明' }}</p>
            </div>
            <div class="group-card__actions">
              <el-button
                v-if="group.can_view !== false"
                size="small"
                :disabled="securityState.submitting"
                @click.stop="selectSecurityGroup(group)"
              >
                查看
              </el-button>
              <el-button
                v-if="!group.is_applied"
                size="small"
                type="primary"
                plain
                :disabled="!group.can_apply || group.apply_disabled || securityState.submitting"
                @click.stop="applySecurityGroup(group)"
              >
                应用
              </el-button>
              <el-button
                v-if="group.can_delete !== false"
                size="small"
                type="danger"
                plain
                :disabled="!group.can_delete || group.delete_disabled || securityState.submitting"
                @click.stop="deleteSecurityGroup(group)"
              >
                删除
              </el-button>
            </div>
          </article>
        </div>
        <el-empty
          v-else
          :description="securityState.canCreate ? '当前没有安全组，可先创建后再添加规则' : '当前没有可应用的安全组'"
          :image-size="80"
        />

        <div v-if="activeSecurityGroup" class="rules-panel">
          <div class="rules-panel__head">
            <div class="rules-panel__title">
              <strong>{{ activeSecurityGroup.name || `安全组 #${activeSecurityGroup.id}` }} 规则</strong>
              <span>{{ securityState.rules.length }} 条规则</span>
            </div>
            <el-button
              type="primary"
              :disabled="!activeSecurityGroup.can_add_rule || securityState.submitting"
              @click="ruleDialogVisible = true"
            >
              新增规则
            </el-button>
          </div>

          <el-table
            v-loading="securityState.rulesLoading"
            :data="securityState.rules"
            row-key="id"
            size="small"
            border
          >
            <el-table-column label="方向" width="100">
              <template #default="scope">{{ fieldValue(scope.row.direction_label || scope.row.direction) }}</template>
            </el-table-column>
            <el-table-column label="协议" width="110">
              <template #default="scope">{{ fieldValue(scope.row.protocol_label || scope.row.protocol) }}</template>
            </el-table-column>
            <el-table-column label="端口" min-width="120">
              <template #default="scope">{{ fieldValue(scope.row.port) }}</template>
            </el-table-column>
            <el-table-column label="来源" min-width="150">
              <template #default="scope">{{ fieldValue(scope.row.ip) }}</template>
            </el-table-column>
            <el-table-column label="说明" min-width="180">
              <template #default="scope">{{ fieldValue(scope.row.description) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" align="center">
              <template #default="scope">
                <el-button link type="danger" :disabled="securityState.submitting" @click="deleteSecurityRule(scope.row)">
                  删除
                </el-button>
              </template>
            </el-table-column>
            <template #empty>
              <el-empty description="该安全组还没有规则" :image-size="64" />
            </template>
          </el-table>
        </div>
      </template>
    </el-card>

    <SecurityGroupDialog
      v-model="groupDialogVisible"
      :user-id="userId"
      :service-id="serviceId"
      @refresh="handleGroupCreated"
    />
    <SecurityRuleDialog
      v-if="activeSecurityGroup"
      v-model="ruleDialogVisible"
      :user-id="userId"
      :service-id="serviceId"
      :group-id="activeSecurityGroup.id || 0"
      :directions="securityState.directions"
      :protocols="securityState.protocols"
      @refresh="handleRuleCreated"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { fieldValue } from "@/utils/format";
import SecurityGroupDialog from "../dialogs/SecurityGroupDialog.vue";
import SecurityRuleDialog from "../dialogs/SecurityRuleDialog.vue";
import { useConsoleSecurity } from "../composables/useConsoleSecurity";
import type { ConsoleServiceDetail, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const serviceId = computed(() => Number(props.serviceId || 0));
const groupDialogVisible = ref(false);
const ruleDialogVisible = ref(false);

const {
  securityState,
  activeSecurityGroup,
  loadSecurityGroups,
  selectSecurityGroup,
  applySecurityGroup,
  deleteSecurityGroup,
  deleteSecurityRule,
} = useConsoleSecurity({
  userId: props.userId,
  serviceId,
  onSuccess: () => emit("refresh"),
});

function handleGroupCreated() {
  void loadSecurityGroups();
}

function handleRuleCreated() {
  // 规则已由弹窗刷新，这里只把「实例有变更」这件事告诉父级
  emit("refresh");
}

onMounted(() => {
  void loadSecurityGroups();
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

.group-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
}

.group-card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 12px 14px;
  cursor: pointer;
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  transition: border-color 0.2s;

  &:hover,
  &.is-active {
    border-color: var(--el-color-primary);
  }

  p {
    margin: 6px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.group-card__title {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.group-card__actions {
  display: flex;
  flex: none;
  gap: 6px;
}

.rules-panel {
  margin-top: 20px;
}

.rules-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.rules-panel__title {
  display: flex;
  gap: 10px;
  align-items: baseline;

  span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
