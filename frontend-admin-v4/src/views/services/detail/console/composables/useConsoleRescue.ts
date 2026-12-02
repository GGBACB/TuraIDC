import { ElMessage, ElMessageBox } from "element-plus";
import { reactive, ref } from "vue";
import type { Ref } from "vue";
import { createServiceConsoleApi } from "./adminServiceApi";
import { resolveErrorMessage } from "./useConsoleCore";

export interface UseConsoleRescueOptions {
  userId: number | string;
  serviceId: Ref<number>;
  onSuccess?: () => void;
}

export function useConsoleRescue(options: UseConsoleRescueOptions) {
  const { serviceId, onSuccess } = options;

  const clientApi = createServiceConsoleApi(options.userId);

  const rescueVisible = ref(false);
  const rescueSubmitting = ref(false);
  const rescueState = reactive({
    system: "1" as "1" | "2",
  });

  function openRescueDialog() {
    rescueState.system = "1";
    rescueVisible.value = true;
  }

  async function submitRescue() {
    try {
      await ElMessageBox.confirm(
        "进入救援模式后，实例将重启并挂载救援系统，用于排查系统故障。确认继续吗？",
        "确认进入救援模式",
        { type: "warning", confirmButtonText: "确认进入", cancelButtonText: "取消" },
      );
    } catch {
      return;
    }

    rescueSubmitting.value = true;
    try {
      const res = await clientApi.serviceRescue(serviceId.value, { system: rescueState.system });
      const payload = res.data || {};
      rescueVisible.value = false;
      ElMessage.success(String(payload.message || "救援模式指令已提交"));
      onSuccess?.();
    } catch (error: unknown) {
      ElMessage.error(resolveErrorMessage(error, "进入救援模式失败"));
    } finally {
      rescueSubmitting.value = false;
    }
  }

  return {
    rescueVisible,
    rescueSubmitting,
    rescueState,
    openRescueDialog,
    submitRescue,
  };
}
