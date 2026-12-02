<template>
  <div class="page-container">
    <el-card v-loading="loading" class="ticket-pre-reply-card" shadow="never">
      <div class="card-toolbar">
        <div class="card-toolbar__summary">
          <strong>工单预回复</strong>
          <span>
            新工单创建后自动以指定管理员身份发出首条回复，减少用户等待；会传送到上游的工单可单独设置内容。
          </span>
        </div>
      </div>

      <el-form ref="formRef" :model="form" :rules="formRules" label-position="top" class="pre-reply-form">
        <el-form-item label="启用预回复">
          <el-switch v-model="form.enabled" />
          <div class="field-desc">关闭时新建工单不自动回复</div>
        </el-form-item>

        <el-form-item prop="admin_user_id">
          <template #label>
            <span :class="{ 'is-required': form.enabled }">预回复管理员</span>
          </template>
          <el-select
            v-model="form.admin_user_id"
            :disabled="!form.enabled"
            filterable
            clearable
            placeholder="选择以谁的名义回复"
            class="field-medium"
          >
            <el-option v-for="admin in adminUsers" :key="admin.id" :label="adminLabel(admin)" :value="admin.id" />
          </el-select>
          <div class="field-desc">仅显示可回复工单的启用管理员</div>
        </el-form-item>

        <el-form-item prop="content">
          <template #label>
            <span :class="{ 'is-required': form.enabled }">回复内容</span>
          </template>
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="4"
            :maxlength="5000"
            :disabled="!form.enabled"
            placeholder="例如：您的工单已收到，请耐心等待管理员回复。"
          />
        </el-form-item>

        <el-form-item label="上游工单预回复内容">
          <el-input
            v-model="form.upstream_content"
            type="textarea"
            :rows="4"
            :maxlength="5000"
            placeholder="例如：该工单已同步给上游服务商，请耐心等待处理。"
          />
          <div class="field-desc">仅对会传递到上游的工单生效，留空则回退上方内容</div>
        </el-form-item>
      </el-form>
    </el-card>

    <div v-if="canManage" class="page-actions">
      <el-button type="primary" :loading="saving" @click="save">保存设置</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FormInstance, FormRules } from "element-plus";
import { ticketApi, TicketPermissions, type TicketAdminUser } from "@/api/tickets";
import { hasPerm } from "@/utils/permission";

// 路由层已挂 ticket.pre_reply_manage，这里再做按钮显隐与保存入口的双保险
const canManage = computed(() => hasPerm(TicketPermissions.PRE_REPLY_MANAGE));

const loading = ref(false);
const saving = ref(false);
const formRef = ref<FormInstance>();
const adminUsers = ref<TicketAdminUser[]>([]);

const form = reactive({
  enabled: false,
  admin_user_id: "" as number | string,
  content: "",
  upstream_content: "",
});

const formRules: FormRules = {
  admin_user_id: [
    {
      validator: (_rule, value, callback) => {
        // 后端未配置时返回 0，同样视为未选择
        if (!form.enabled) return callback();
        return value !== "" && value !== null && value !== undefined && Number(value) > 0
          ? callback()
          : callback(new Error("启用预回复时必须选择管理员账号"));
      },
      trigger: "change",
    },
  ],
  content: [
    {
      validator: (_rule, value, callback) => {
        if (!form.enabled) return callback();
        return String(value || "").trim() !== "" ? callback() : callback(new Error("启用预回复时必须填写回复内容"));
      },
      trigger: "blur",
    },
  ],
};

function adminLabel(admin: TicketAdminUser): string {
  return admin.nickname || admin.username || String(admin.id);
}

async function loadConfig(): Promise<void> {
  loading.value = true;
  try {
    const response = await ticketApi.preReply.config();
    adminUsers.value = response?.admin_users || [];
    const settings = response?.settings || {};
    form.enabled = Boolean(settings.enabled);
    form.admin_user_id = settings.admin_user_id ?? "";
    form.content = settings.content || "";
    form.upstream_content = settings.upstream_content || "";
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

async function save(): Promise<void> {
  if (!canManage.value) {
    ElMessage.error("无权限保存工单预回复设置");
    return;
  }

  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;

  saving.value = true;
  try {
    // 仅启用时提交管理员与内容；停用时只提交开关，后端保留已保存的配置
    await ticketApi.preReply.save({
      enabled: form.enabled,
      ...(form.enabled
        ? {
            admin_user_id: form.admin_user_id,
            content: form.content,
            upstream_content: form.upstream_content,
          }
        : {}),
    });
    ElMessage.success("工单预回复设置已保存");
    // 重新加载，确保表单与后端实际持久化的配置一致
    await loadConfig();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

onMounted(loadConfig);
</script>

<style lang="scss" scoped>
.ticket-pre-reply-card {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.card-toolbar {
  margin-bottom: 16px;
}

.card-toolbar__summary {
  display: flex;
  flex-direction: column;
  gap: 4px;

  strong {
    font-size: 15px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  span {
    font-size: var(--font-size-secondary);
    color: var(--el-text-color-secondary);
  }
}

.pre-reply-form {
  max-width: 720px;

  :deep(.el-form-item) {
    margin-bottom: 20px;
  }

  :deep(.el-form-item__label) {
    font-size: var(--font-size-secondary);
    color: var(--el-text-color-secondary);
  }

  :deep(.el-form-item__label .is-required::before) {
    margin-right: 4px;
    color: var(--el-color-danger);
    content: "*";
  }
}

.field-medium {
  width: 320px;
  max-width: 100%;
}

.field-desc {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-placeholder);
}

.page-actions {
  display: flex;
  flex: 0 0 auto;
  justify-content: flex-end;
}
</style>
