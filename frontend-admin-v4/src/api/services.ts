import request from "@/utils/request";
import type { PageParams } from "./common";

type Row = Record<string, unknown>;

export interface ServiceListParams extends PageParams {
  keyword?: string;
  status?: string | number;
  product_type?: string;
  user_id?: string | number;
  start_date?: string;
  end_date?: string;
}

/**
 * 实例接口
 *
 * 图拉控制台的全部读写都挂在 `/users/{user}/services/{service}` 下——
 * 服务端按「用户 + 实例」双重归属校验，所以这里每个方法都要两个 id，不能只传服务 id。
 */
export const serviceApi = {
  list: (params: ServiceListParams) =>
    request<{ list?: Row[]; total?: number }>({ url: "/v2/admin/services", params }),

  batchCustomHostnames: (data: { service_ids: Array<number | string>; custom_hostname: string }) =>
    request<unknown>({ url: "/v2/admin/services/custom-hostnames/batch", method: "post", data }),

  detail: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}` }),

  connection: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/connection` }),

  remoteStatus: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/remote-status` }),

  config: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/config` }),

  /** 控制台能力矩阵：哪些 tab / 操作对这台实例可用，按钮显隐全看它 */
  capabilities: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/console/capabilities` }),

  moduleStatus: (userId: number | string, serviceId: number | string, type: string = "host") =>
    request<Row>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/module-status`,
      // 后端要求 type（host/reinstall/repassword），不带会 422「参数验证失败」
      params: { type },
    }),

  operationLogs: (userId: number | string, serviceId: number | string, params?: Record<string, unknown>) =>
    request<{ list?: Row[]; total?: number }>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/operation-logs`,
      params,
    }),

  monitor: (userId: number | string, serviceId: number | string, params?: Record<string, unknown>) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/monitor`, params }),

  monitorBatch: (
    userId: number | string,
    serviceId: number | string,
    params?: Record<string, unknown>,
  ) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/monitor/batch`, params }),

  trafficPackages: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/traffic-packages` }),

  upgradePreview: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/upgrades` }),

  natForwardings: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/nat-forwardings` }),

  securityGroups: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/security-groups` }),

  securityGroupRules: (userId: number | string, serviceId: number | string, groupId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/security-groups/${groupId}/rules` }),

  vnc: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/vnc` }),

  snapshots: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/snapshots` }),

  createSnapshot: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/snapshots`,
      method: "post",
      data,
    }),

  deleteSnapshot: (userId: number | string, serviceId: number | string, snapshotId: number | string) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/snapshots/${snapshotId}`,
      method: "delete",
    }),

  restoreSnapshot: (userId: number | string, serviceId: number | string, snapshotId: number | string) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/snapshots/${snapshotId}/restore`,
      method: "post",
    }),

  iso: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/iso` }),

  mountIso: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({ url: `/v2/admin/users/${userId}/services/${serviceId}/iso`, method: "post", data }),

  unmountIso: (userId: number | string, serviceId: number | string) =>
    request<unknown>({ url: `/v2/admin/users/${userId}/services/${serviceId}/iso`, method: "delete" }),

  setIsoBootOrder: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/iso/bootorder`,
      method: "put",
      data,
    }),

  hostConfig: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/host-config`,
      method: "post",
      data,
    }),

  /** 实例元信息回写（上游绑定、金额、锁定计价都走这里，与 v3 updateServiceMeta 同源） */
  updateMeta: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/meta`,
      method: "put",
      data,
    }),

  provisionUpstream: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/upstream-provision`,
      method: "post",
      data,
    }),

  /** 上游绑定用的供应商下拉：只取启用中的前 100 条（与 v3 同口径） */
  listSupplierOptions: async () => {
    const result = await request<{ list?: Row[] }>({
      url: "/v2/admin/suppliers",
      params: { status: 1, page: 1, page_size: 100 },
    });
    const rows = Array.isArray(result?.list) ? result.list : [];
    return rows.map((row) => ({
      id: Number(row.id ?? 0),
      label: String(row.name || row.label || row.provider_key || `供应商 #${row.id ?? ""}`),
    }));
  },

  // ── 写操作（破坏性操作在页面上必须二次确认） ──
  power: (userId: number | string, serviceId: number | string, action: string) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/power-actions`,
      method: "post",
      data: { action },
    }),

  resetPassword: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/password-resets`,
      method: "post",
      data,
    }),

  reinstallOptions: (userId: number | string, serviceId: number | string) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/reinstallations/options` }),

  reinstall: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/reinstallations`,
      method: "post",
      data,
    }),

  renewPreview: (userId: number | string, serviceId: number | string, params?: Record<string, unknown>) =>
    request<Row>({ url: `/v2/admin/users/${userId}/services/${serviceId}/renewals`, params }),

  renew: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/renewals`,
      method: "post",
      data,
    }),

  updateAutoRenew: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/renewals/auto`,
      method: "put",
      data,
    }),

  updateName: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/name`,
      method: "put",
      data,
    }),

  updateRemark: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/remark`,
      method: "put",
      data,
    }),

  rescue: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/rescue`,
      method: "post",
      data,
    }),

  suspend: (userId: number | string, serviceId: number | string, data: Record<string, unknown> = {}) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/suspend`,
      method: "post",
      data,
    }),

  unsuspend: (userId: number | string, serviceId: number | string) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/unsuspend`,
      method: "post",
    }),

  refund: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/refunds`,
      method: "post",
      data,
    }),

  createAreaTicket: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/console/tickets`,
      method: "post",
      data,
    }),

  quoteTrafficPackage: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/traffic-packages/quote`,
      method: "post",
      data,
    }),

  orderTrafficPackage: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/traffic-packages/orders`,
      method: "post",
      data,
    }),

  quoteUpgrade: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/upgrades/quotes`,
      method: "post",
      data,
    }),

  orderUpgrade: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/upgrades/orders`,
      method: "post",
      data,
    }),

  createNatForwarding: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/nat-forwardings`,
      method: "post",
      data,
    }),

  deleteNatForwarding: (userId: number | string, serviceId: number | string, forwardingId: number | string) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/nat-forwardings/${forwardingId}`,
      method: "delete",
    }),

  createSecurityGroup: (userId: number | string, serviceId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/security-groups`,
      method: "post",
      data,
    }),

  deleteSecurityGroup: (userId: number | string, serviceId: number | string, groupId: number | string) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/security-groups/${groupId}`,
      method: "delete",
    }),

  applySecurityGroup: (userId: number | string, serviceId: number | string, groupId: number | string) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/security-groups/${groupId}/apply`,
      method: "post",
    }),

  createSecurityRule: (userId: number | string, serviceId: number | string, groupId: number | string, data: Row) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/security-groups/${groupId}/rules`,
      method: "post",
      data,
    }),

  deleteSecurityRule: (
    userId: number | string,
    serviceId: number | string,
    groupId: number | string,
    ruleId: number | string,
  ) =>
    request<unknown>({
      url: `/v2/admin/users/${userId}/services/${serviceId}/security-groups/${groupId}/rules/${ruleId}`,
      method: "delete",
    }),
};

export default serviceApi;
