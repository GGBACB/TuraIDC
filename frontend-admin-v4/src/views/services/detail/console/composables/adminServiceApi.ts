import request from "@/utils/request";
import { serviceApi } from "@/api/services";
import type {
  ApiEnvelope,
  ConsoleServiceDetail,
  FinanceLedgerRecord,
  FinanceLedgerSummary,
  MonitorBatchPayload,
  NatForwardingPayload,
  PagedList,
  SecurityGroupPayload,
  SecurityRulePayload,
  ServiceConsoleAreaTicket,
  ServiceConsoleCapabilities,
  ServiceOperationLogPayload,
  ServiceReinstallOptionsPayload,
  ServiceRenewPreview,
  ServiceTrafficPackagePreview,
  ServiceTrafficPackageQuote,
  ServiceVncPayload,
} from "../types";

type Row = Record<string, unknown>;

/**
 * 实例控制台 API 适配层。
 *
 * v3 每个方法返回 `{ code, message, data }` 信封，而 v4 的 request 已经把
 * 业务 data 解包好了。这里重新包回 `{ data }`，好处是 13 个 composable
 * 可以逐行照 v3 移植（`res.data.xxx` 不用改），同时把「用户 + 实例」双 id
 * 的拼装集中到一处，不在每个 composable 里重复传 userId。
 */
export interface ServiceConsoleApi {
  serviceDetail: (id: number, params?: Row) => Promise<ApiEnvelope<ConsoleServiceDetail>>;
  serviceRemoteStatus: (id: number) => Promise<ApiEnvelope<Partial<ConsoleServiceDetail>>>;
  serviceConsoleCapabilities: (id: number) => Promise<ApiEnvelope<ServiceConsoleCapabilities | null>>;
  serviceModuleStatus: (id: number, params?: Row) => Promise<ApiEnvelope<Row>>;
  serviceOperationLogs: (id: number, params?: Row) => Promise<ApiEnvelope<ServiceOperationLogPayload>>;
  serviceMonitorBatch: (id: number, params?: Row) => Promise<ApiEnvelope<MonitorBatchPayload>>;
  serviceNatForwardings: (id: number) => Promise<ApiEnvelope<NatForwardingPayload>>;
  createNatForwarding: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  deleteNatForwarding: (id: number, forwardingId: number) => Promise<ApiEnvelope<Row>>;
  serviceSecurityGroups: (id: number, params?: Row) => Promise<ApiEnvelope<SecurityGroupPayload>>;
  serviceSecurityGroupRules: (id: number, groupId: number | string) => Promise<ApiEnvelope<SecurityRulePayload>>;
  createSecurityGroup: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  applySecurityGroup: (id: number, groupId: number | string) => Promise<ApiEnvelope<Row>>;
  deleteSecurityGroup: (id: number, groupId: number | string) => Promise<ApiEnvelope<Row>>;
  createSecurityRule: (id: number, groupId: number | string, data: Row) => Promise<ApiEnvelope<Row>>;
  deleteSecurityRule: (id: number, groupId: number | string, ruleId: number) => Promise<ApiEnvelope<Row>>;
  serviceVnc: (id: number) => Promise<ApiEnvelope<ServiceVncPayload>>;
  serviceTrafficPackages: (id: number) => Promise<ApiEnvelope<ServiceTrafficPackagePreview>>;
  quoteTrafficPackage: (id: number, data: Row) => Promise<ApiEnvelope<ServiceTrafficPackageQuote>>;
  createTrafficPackageOrder: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  serviceRenewPreview: (id: number, params?: Row) => Promise<ApiEnvelope<ServiceRenewPreview>>;
  createRenewOrder: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  updateAutoRenew: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  servicePower: (id: number, action: string) => Promise<ApiEnvelope<Row>>;
  serviceReinstallOptions: (id: number) => Promise<ApiEnvelope<ServiceReinstallOptionsPayload>>;
  serviceReinstall: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  serviceResetPassword: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  serviceRescue: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  updateServiceName: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  updateServiceRemark: (id: number, data: Row) => Promise<ApiEnvelope<Row>>;
  createServiceConsoleAreaTicket: (id: number) => Promise<ApiEnvelope<ServiceConsoleAreaTicket>>;
  serviceConsoleAreaContentUrl: (id: number, ticket: string, moduleKey: string) => string;
  financeLedger: (params?: Row) => Promise<ApiEnvelope<PagedList<FinanceLedgerRecord> & { summary?: FinanceLedgerSummary }>>;
  financeLedgerSummary: (params?: Row) => Promise<ApiEnvelope<FinanceLedgerSummary>>;
}

function envelope<T>(data: T): ApiEnvelope<T> {
  return { code: 0, data };
}

export function createServiceConsoleApi(userId: number | string): ServiceConsoleApi {
  const uid = String(userId ?? "");

  return {
    serviceDetail: (id, params) => {
      // refresh=1 要透传给后端才能强制回源；v4 的 serviceApi.detail 只有两个入参，
      // 这里仅在带参数时直接打同一路径，保证「同步信息」的强制刷新语义不丢。
      const pending =
        params && Object.keys(params).length
          ? request<Row>({ url: `/v2/admin/users/${uid}/services/${id}`, params })
          : serviceApi.detail(uid, id);
      return pending.then((data) => envelope((data || {}) as ConsoleServiceDetail));
    },
    serviceRemoteStatus: (id) =>
      serviceApi.remoteStatus(uid, id).then((data) => envelope((data || {}) as Partial<ConsoleServiceDetail>)),
    serviceConsoleCapabilities: (id) =>
      serviceApi
        .capabilities(uid, id)
        .then((data) => envelope((data || null) as ServiceConsoleCapabilities | null)),
    serviceModuleStatus: (id, _params) =>
      serviceApi.moduleStatus(uid, id).then((data) => envelope((data || {}) as Row)),
    serviceOperationLogs: (id, params) =>
      serviceApi
        .operationLogs(uid, id, params)
        .then((data) => envelope((data || { list: [], total: 0 }) as ServiceOperationLogPayload)),
    serviceMonitorBatch: (id, params) =>
      serviceApi.monitorBatch(uid, id, params).then((data) => envelope((data || {}) as MonitorBatchPayload)),
    serviceNatForwardings: (id) =>
      serviceApi.natForwardings(uid, id).then((data) => envelope((data || {}) as NatForwardingPayload)),
    createNatForwarding: (id, data) =>
      serviceApi.createNatForwarding(uid, id, data).then((result) => envelope((result || {}) as Row)),
    deleteNatForwarding: (id, forwardingId) =>
      serviceApi.deleteNatForwarding(uid, id, forwardingId).then((result) => envelope((result || {}) as Row)),
    serviceSecurityGroups: (id, _params) =>
      serviceApi.securityGroups(uid, id).then((data) => envelope((data || {}) as SecurityGroupPayload)),
    serviceSecurityGroupRules: (id, groupId) =>
      serviceApi.securityGroupRules(uid, id, groupId).then((data) => envelope((data || {}) as SecurityRulePayload)),
    createSecurityGroup: (id, data) =>
      serviceApi.createSecurityGroup(uid, id, data).then((result) => envelope((result || {}) as Row)),
    applySecurityGroup: (id, groupId) =>
      serviceApi.applySecurityGroup(uid, id, groupId).then((result) => envelope((result || {}) as Row)),
    deleteSecurityGroup: (id, groupId) =>
      serviceApi.deleteSecurityGroup(uid, id, groupId).then((result) => envelope((result || {}) as Row)),
    createSecurityRule: (id, groupId, data) =>
      serviceApi.createSecurityRule(uid, id, groupId, data).then((result) => envelope((result || {}) as Row)),
    deleteSecurityRule: (id, groupId, ruleId) =>
      serviceApi.deleteSecurityRule(uid, id, groupId, ruleId).then((result) => envelope((result || {}) as Row)),
    serviceVnc: (id) => serviceApi.vnc(uid, id).then((data) => envelope((data || {}) as ServiceVncPayload)),
    serviceTrafficPackages: (id) =>
      serviceApi.trafficPackages(uid, id).then((data) => envelope((data || {}) as ServiceTrafficPackagePreview)),
    quoteTrafficPackage: (id, data) =>
      serviceApi.quoteTrafficPackage(uid, id, data).then((result) => envelope(result as ServiceTrafficPackageQuote)),
    createTrafficPackageOrder: (id, data) =>
      serviceApi.orderTrafficPackage(uid, id, data).then((result) => envelope((result || {}) as Row)),
    serviceRenewPreview: (id, params) =>
      serviceApi.renewPreview(uid, id, params).then((data) => {
        // 后端把预览包在 preview 里，v3 的 composable 只认扁平结构
        const payload = (data || {}) as { preview?: ServiceRenewPreview };
        return envelope((payload.preview || (data || {})) as ServiceRenewPreview);
      }),
    createRenewOrder: (id, data) => serviceApi.renew(uid, id, data).then((result) => envelope((result || {}) as Row)),
    updateAutoRenew: (id, data) => serviceApi.updateAutoRenew(uid, id, data).then((result) => envelope((result || {}) as Row)),
    servicePower: (id, action) =>
      serviceApi.power(uid, id, action).then((result) => envelope((result || {}) as Row)),
    serviceReinstallOptions: (id) =>
      serviceApi
        .reinstallOptions(uid, id)
        .then((data) => envelope((data || {}) as ServiceReinstallOptionsPayload)),
    serviceReinstall: (id, data) => serviceApi.reinstall(uid, id, data).then((result) => envelope((result || {}) as Row)),
    serviceResetPassword: (id, data) =>
      serviceApi.resetPassword(uid, id, data).then((result) => envelope((result || {}) as Row)),
    serviceRescue: (id, data) => serviceApi.rescue(uid, id, data).then((result) => envelope((result || {}) as Row)),
    updateServiceName: (id, data) => serviceApi.updateName(uid, id, data).then((result) => envelope((result || {}) as Row)),
    updateServiceRemark: (id, data) => serviceApi.updateRemark(uid, id, data).then((result) => envelope((result || {}) as Row)),
    createServiceConsoleAreaTicket: (id) =>
      serviceApi
        .createAreaTicket(uid, id, {})
        .then((data) => envelope((data || {}) as ServiceConsoleAreaTicket)),
    /**
     * 自定义区域内容地址：后端签发票据后由 iframe 直接拉取。
     * v4 的 services.ts 没有这个方法（父代理只暴露了签发接口），
     * 所以按 v3 的同一路径在这里拼装，ticket / module 都做 encode。
     */
    serviceConsoleAreaContentUrl: (id, ticket, moduleKey) => {
      const base = String(import.meta.env.VITE_API_BASE || "")
        .trim()
        .replace(/\/+$/, "");
      return `${base}/v2/client/services/${id}/console-area/content?ticket=${encodeURIComponent(
        ticket,
      )}&module=${encodeURIComponent(moduleKey)}`;
    },
    financeLedger: (params) =>
      request<PagedList<FinanceLedgerRecord> & { summary?: FinanceLedgerSummary }>({
        url: `/v2/admin/users/${uid}/balance-logs`,
        params: {
          page: Number(params?.page || 1),
          page_size: Number(params?.page_size || 10),
          ...(params?.event_type ? { event_type: String(params.event_type) } : {}),
          ...(params?.type ? { type: String(params.type) } : {}),
        },
      }).then((data) => envelope((data || { list: [], total: 0 }) as PagedList<FinanceLedgerRecord>)),
    financeLedgerSummary: () =>
      request<PagedList<FinanceLedgerRecord> & { summary?: FinanceLedgerSummary }>({
        url: `/v2/admin/users/${uid}/balance-logs`,
        params: { page: 1, page_size: 1 },
      }).then((data) => envelope((data?.summary || {}) as FinanceLedgerSummary)),
  };
}
