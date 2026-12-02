import { ElMessage, ElMessageBox } from "element-plus";
import { ref } from "vue";
import type { Ref } from "vue";
import type { ConsoleRuntimeInfo, ConsoleServiceDetail } from "../types";
import { createServiceConsoleApi } from "./adminServiceApi";
import { mergeConsoleDetail, normalizeConsoleDetail, resolveErrorMessage } from "./useConsoleCore";

export const POWER_LABELS: Record<string, string> = {
  on: "开机",
  off: "关机",
  reboot: "重启",
  hard_off: "强制关机",
  hard_reboot: "强制重启",
};

export const OPTIMISTIC_POWER_DETAIL: Record<string, { runtime: ConsoleRuntimeInfo }> = {
  on: { runtime: { power_state: "starting", power_label: "开机中", description: "开机中" } },
  off: { runtime: { power_state: "stopping", power_label: "关机中", description: "关机中" } },
  hard_off: { runtime: { power_state: "stopping", power_label: "关机中", description: "关机中" } },
  reboot: { runtime: { power_state: "rebooting", power_label: "重启中", description: "重启中" } },
  hard_reboot: { runtime: { power_state: "rebooting", power_label: "重启中", description: "重启中" } },
};

export interface UseConsolePowerOptions {
  userId: number | string;
  serviceId: Ref<number>;
  detail: Ref<ConsoleServiceDetail>;
  /** 指令下发后延迟刷新实例状态（上游状态机要几秒才变） */
  onRefresh?: () => void | Promise<void>;
  /** 乐观状态文案（父级页头用它做「开机中」这类即时反馈） */
  setOperationStatus?: (type: string, label: string) => void;
  clearOperationStatus?: (type?: string) => void;
  /** 乐观回滚时把上一次详情交回外层（父级持有同一个 detail ref 时可省略） */
  restoreDetail?: (detail: ConsoleServiceDetail) => void;
}

export function useConsolePower(options: UseConsolePowerOptions) {
  const { serviceId, detail, onRefresh, setOperationStatus, clearOperationStatus, restoreDetail } = options;

  const clientApi = createServiceConsoleApi(options.userId);
  const powerSubmitting = ref(false);

  async function handlePowerAction(action: string) {
    const label = POWER_LABELS[action] || action;

    try {
      await ElMessageBox.confirm(
        `确认对实例 ${detail.value.name || `#${serviceId.value}`} 执行“${label}”操作吗？`,
        `${label}确认`,
        {
          // 强制关机/强制重启会直接断电，用红色确认按钮，避免和普通开关机混为一谈
          type: ["hard_off", "hard_reboot"].includes(action) ? "error" : "warning",
          confirmButtonText: `确认${label}`,
          cancelButtonText: "取消",
        },
      );
    } catch {
      return;
    }

    const previousDetail = normalizeConsoleDetail(detail.value);
    const optimisticPatch = OPTIMISTIC_POWER_DETAIL[action];
    if (optimisticPatch) {
      detail.value = mergeConsoleDetail(detail.value, optimisticPatch);
      setOperationStatus?.("power", String(optimisticPatch.runtime.power_label || `${label}中`));
    } else {
      setOperationStatus?.("power", `${label}中`);
    }

    powerSubmitting.value = true;
    try {
      const payload = await clientApi.servicePower(serviceId.value, action);
      ElMessage.success(String(payload.data?.message || `${label}指令已下发`));
      window.setTimeout(() => {
        void onRefresh?.();
      }, 1500);
    } catch (error: unknown) {
      detail.value = previousDetail;
      restoreDetail?.(previousDetail);
      clearOperationStatus?.("power");
      ElMessage.error(resolveErrorMessage(error, `${label}失败`));
    } finally {
      powerSubmitting.value = false;
    }
  }

  return {
    powerSubmitting,
    handlePowerAction,
    POWER_LABELS,
    OPTIMISTIC_POWER_DETAIL,
  };
}

export interface UseConsoleAutoRenewOptions {
  userId: number | string;
  serviceId: Ref<number>;
  detail: Ref<ConsoleServiceDetail>;
  onSuccess?: () => void;
}

export function useConsoleAutoRenew(options: UseConsoleAutoRenewOptions) {
  const { serviceId, detail, onSuccess } = options;

  const clientApi = createServiceConsoleApi(options.userId);
  const autoRenewLoading = ref(false);

  async function handleToggleAutoRenew(value: boolean) {
    const enabled = Boolean(value);
    autoRenewLoading.value = true;
    const previous = detail.value.auto_renew;
    // 先落乐观值：el-switch 是受控组件，不回写的话开关会弹回去
    detail.value = mergeConsoleDetail(detail.value, { auto_renew: enabled ? 1 : 0 });
    try {
      await clientApi.updateAutoRenew(serviceId.value, { auto_renew: enabled ? 1 : 0 });
      ElMessage.success(enabled ? "自动续费已开启" : "自动续费已关闭");
      onSuccess?.();
    } catch (error: unknown) {
      detail.value = mergeConsoleDetail(detail.value, { auto_renew: previous });
      ElMessage.error(resolveErrorMessage(error, "自动续费更新失败"));
    } finally {
      autoRenewLoading.value = false;
    }
  }

  return {
    autoRenewLoading,
    handleToggleAutoRenew,
  };
}
