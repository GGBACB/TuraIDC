<template>
  <el-dialog
    :model-value="visible"
    title="描述自动同步设置"
    width="520px"
    @update:model-value="(value: boolean) => emit('update:visible', value)"
  >
    <el-form label-width="140px">
      <el-form-item label="参与定时同步">
        <el-switch v-model="enabled" :active-value="1" :inactive-value="0" />
      </el-form-item>
    </el-form>
    <p class="sync-hint">开启后，这些商品的描述会在定时任务里从上游重新拉取；全局节拍在系统设置里配置。</p>
    <p v-if="targetCount > 0" class="sync-hint">本次作用商品：{{ targetCount }} 个</p>
    <p v-if="scheduleHint" class="sync-hint">{{ scheduleHint }}</p>
    <template #footer>
      <el-button @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { productApi } from "@/api/products";

/**
 * 描述同步设置：商品列表勾选（scope=products）与分组（scope=group）共用。
 *
 * 开关只表达「是否参与定时同步」，全局节拍只读回显——同一份节拍不该出现两个改入口。
 */
const props = withDefaults(
  defineProps<{
    visible: boolean;
    scope: "products" | "group";
    productIds?: number[];
    groupId?: number;
    groupLevel?: number;
    targetCount?: number;
  }>(),
  { productIds: () => [], groupId: 0, groupLevel: 2, targetCount: 0 },
);

const emit = defineEmits<{
  "update:visible": [value: boolean];
  success: [];
}>();

const enabled = ref(0);
const submitting = ref(false);
const scheduleHint = ref("");

const targetCount = computed(() => (props.scope === "group" ? props.targetCount : props.productIds.length));

const SCHEDULE_LABELS: Record<string, string> = {
  every_fifteen_minutes: "每 15 分钟",
  every_thirty_minutes: "每 30 分钟",
  hourly: "每小时",
  daily: "每天",
};

async function loadScheduleHint() {
  try {
    const settings = await productApi.descriptionSyncSettings();
    const mode = String(settings?.schedule_mode || "");
    if (!mode) {
      scheduleHint.value = "";
      return;
    }
    scheduleHint.value = `当前全局节拍：${SCHEDULE_LABELS[mode] || mode} ${settings?.schedule_time || ""}`.trim();
  } catch {
    scheduleHint.value = "";
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (!visible) return;
    enabled.value = 0;
    submitting.value = false;
    void loadScheduleHint();
  },
);

async function submit() {
  submitting.value = true;
  try {
    if (props.scope === "group") {
      await productApi.updateGroupDescriptionAutoSync(props.groupId, {
        level: props.groupLevel,
        enabled: enabled.value,
      });
    } else {
      await productApi.updateDescriptionAutoSync({ product_ids: props.productIds, enabled: enabled.value });
    }
    ElMessage.success(enabled.value ? "已开启描述自动同步" : "已关闭描述自动同步");
    emit("update:visible", false);
    emit("success");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.sync-hint {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 20px;
  color: var(--el-text-color-secondary);
}
</style>
