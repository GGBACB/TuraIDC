<template>
  <div class="plugin-actions">
    <el-button
      v-if="!plugin.is_installed && canManage"
      type="primary"
      size="small"
      :loading="actionLoading === actionKey('install')"
      @click="emit('install')"
    >
      安装
    </el-button>
    <template v-else>
      <el-button size="small" @click="emit('config')">
        {{ canManage ? "管理" : "查看" }}
      </el-button>
      <el-button
        v-if="plugin.is_enabled && canManage"
        type="warning"
        plain
        size="small"
        :loading="actionLoading === actionKey('disable')"
        @click="emit('disable')"
      >
        停用
      </el-button>
      <el-tooltip v-else-if="canManage" :content="enableReason" :disabled="!enableReason">
        <el-button
          type="success"
          plain
          size="small"
          :loading="actionLoading === actionKey('enable')"
          :disabled="Boolean(enableReason)"
          @click="emit('enable')"
        >
          启用
        </el-button>
      </el-tooltip>
      <el-button
        v-if="canTest"
        link
        type="primary"
        size="small"
        :loading="actionLoading === actionKey('health')"
        @click="emit('health')"
      >
        检测
      </el-button>
      <el-button v-if="plugin.id && plugin.is_enabled" link type="primary" size="small" @click="emit('logs')">
        日志
      </el-button>
      <el-button
        v-if="canManage && !plugin.is_enabled"
        link
        type="danger"
        size="small"
        :loading="actionLoading === actionKey('delete')"
        @click="emit('delete')"
      >
        删除
      </el-button>
    </template>
  </div>
</template>

<script setup lang="ts">
/** 只声明按钮真正读到的字段，表格行（DefaultRow）与卡片对象都能直接传入 */
export interface PluginActionTarget {
  domain: string;
  slug: string;
  id?: number | string | null;
  is_installed?: boolean;
  is_enabled?: boolean;
  [key: string]: unknown;
}

/**
 * 插件操作按钮组：卡片视图与列表视图共用同一套按钮与权限判断。
 * 两处各写一份的话，启用/停用条件很快会分叉（已装的能停用、未装的能启用之类）。
 * 这里只负责渲染与派发事件，业务动作留在页面里。
 */
const props = withDefaults(
  defineProps<{
    plugin: PluginActionTarget;
    actionLoading: string;
    canManage: boolean;
    canTest: boolean;
    /** 「启用」被禁用的原因；空串表示可启用，判断逻辑留在页面 */
    enableReason?: string;
  }>(),
  { enableReason: "" },
);

const emit = defineEmits<{
  install: [];
  config: [];
  disable: [];
  enable: [];
  health: [];
  logs: [];
  delete: [];
}>();

/** 与父页面 actionKey 保持一致：domain:slug:action */
function actionKey(action: string): string {
  return `${props.plugin.domain}:${props.plugin.slug}:${action}`;
}
</script>

<style lang="scss" scoped>
.plugin-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;

  .el-button + .el-button {
    margin-left: 0;
  }
}
</style>
