import { ElMessage, ElMessageBox } from "element-plus";
import { computed, reactive, ref } from "vue";
import type { Ref } from "vue";
import type { ServiceReinstallOption } from "../types";
import { createServiceConsoleApi } from "./adminServiceApi";
import { resolveErrorMessage } from "./useConsoleCore";

export interface UseConsoleReinstallOptions {
  userId: number | string;
  serviceId: Ref<number>;
  /** 提交成功后通知外层刷新实例（系统/运行态会变） */
  onSuccess?: () => void;
}

interface ReinstallGroupOption {
  group_name: string;
  items: ServiceReinstallOption[];
}

export function useConsoleReinstall(options: UseConsoleReinstallOptions) {
  const { serviceId, onSuccess } = options;

  const clientApi = createServiceConsoleApi(options.userId);

  const reinstallVisible = ref(false);
  const reinstallSubmitting = ref(false);
  const reinstallState = reactive({
    loading: false,
    os: [] as ServiceReinstallOption[],
    os_group: "",
    os_id: "",
  });

  const reinstallGroupedOptions = computed<ReinstallGroupOption[]>(() => {
    const groups: Record<string, ReinstallGroupOption> = {};
    for (const item of reinstallState.os) {
      const groupName = String(item.group_name || "默认分组");
      if (!groups[groupName]) {
        groups[groupName] = { group_name: groupName, items: [] };
      }
      groups[groupName].items.push(item);
    }
    return Object.values(groups);
  });

  const currentReinstallOptions = computed<ServiceReinstallOption[]>(
    () => reinstallGroupedOptions.value.find((item) => item.group_name === reinstallState.os_group)?.items || [],
  );

  async function openReinstallDialog() {
    reinstallVisible.value = true;
    reinstallState.loading = true;
    reinstallState.os = [];
    reinstallState.os_group = "";
    reinstallState.os_id = "";
    try {
      const res = await clientApi.serviceReinstallOptions(serviceId.value);
      const payload = res.data || {};
      reinstallState.os = Array.isArray(payload.os) ? payload.os : [];
      const firstGroup = reinstallGroupedOptions.value[0];
      reinstallState.os_group = firstGroup?.group_name || "";
      reinstallState.os_id = String(firstGroup?.items?.[0]?.os_id || "");
    } catch (error: unknown) {
      ElMessage.error(resolveErrorMessage(error, "加载重装系统选项失败"));
    } finally {
      reinstallState.loading = false;
    }
  }

  function handleReinstallGroupChange(value: unknown) {
    reinstallState.os_group = String(value || "");
    const group = reinstallGroupedOptions.value.find((item) => item.group_name === reinstallState.os_group);
    reinstallState.os_id = String(group?.items?.[0]?.os_id || "");
  }

  function handleReinstallVersionChange(value: unknown) {
    reinstallState.os_id = String(value || "");
  }

  async function submitReinstall() {
    if (!reinstallState.os_id) {
      ElMessage.warning("请选择系统版本");
      return;
    }

    try {
      await ElMessageBox.confirm(
        "重装系统后，当前系统盘中的所有数据将被永久清除且不可恢复，确定要重装系统吗？",
        "确认重装系统",
        { type: "error", confirmButtonText: "确认重装", cancelButtonText: "取消" },
      );
    } catch {
      return;
    }

    reinstallSubmitting.value = true;
    try {
      const res = await clientApi.serviceReinstall(serviceId.value, { os_id: reinstallState.os_id });
      const payload = res.data || {};
      reinstallVisible.value = false;
      ElMessage.success(String(payload.message || "重装系统任务已提交"));
      onSuccess?.();
    } catch (error: unknown) {
      ElMessage.error(resolveErrorMessage(error, "重装系统失败"));
    } finally {
      reinstallSubmitting.value = false;
    }
  }

  return {
    reinstallVisible,
    reinstallSubmitting,
    reinstallState,
    reinstallGroupedOptions,
    currentReinstallOptions,
    openReinstallDialog,
    handleReinstallGroupChange,
    handleReinstallVersionChange,
    submitReinstall,
  };
}
