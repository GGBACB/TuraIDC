import request from "@/utils/request";
import { settingsApi, type SettingsValue } from "./settings";

export type NotificationChannel = "email" | "sms";
export type NotificationAudience = "user" | "admin";

export interface NotificationTemplateItem {
  channel: NotificationChannel | string;
  code: string;
  name?: string;
  description?: string;
  audience?: NotificationAudience | string;
  subject?: string | null;
  content?: string;
  provider_template_id?: string;
  is_enabled?: boolean | number | string;
  variables?: string[];
  provider_variables?: string[];
  /** 后端告知每个字段落在 notification 分组的哪个设置键上 */
  setting_keys?: Record<string, string>;
}

export interface NotificationTemplateListResult {
  list?: NotificationTemplateItem[];
  total?: number;
}

export interface NotificationTemplateTestSendPayload {
  channel: NotificationChannel | string;
  code: string;
  recipient: string;
}

export interface NotificationTemplateTestSendResult {
  status?: string;
  success_count?: number;
  failed_count?: number;
  results?: Array<{ recipient?: string; status?: string; error?: string }>;
}

/**
 * 模板四个字段对应的设置键
 *
 * 后端在 setting_keys 里给了键名，但老数据可能没带，兜底规则与后端
 * NotificationTemplateService 的命名约定一致（email_template_subject_<code> 等）。
 */
export function resolveTemplateSettingKeys(template: NotificationTemplateItem) {
  const keys = template.setting_keys || {};
  return {
    subject: keys.subject || `email_template_subject_${template.code}`,
    content: keys.content || `${template.channel}_template_content_${template.code}`,
    enabled: keys.enabled || `${template.channel}_template_enabled_${template.code}`,
    providerTemplateId:
      keys.provider_template_id || `sms_template_provider_template_id_${template.code}`,
  };
}

/** 模板开关与正文最终都写回 notification 分组 */
export function buildTemplateSettings(
  template: NotificationTemplateItem,
  values: {
    content: string;
    enabled: boolean;
    subject?: string;
    providerTemplateId?: string;
  },
): Record<string, SettingsValue> {
  const keys = resolveTemplateSettingKeys(template);
  const settings: Record<string, SettingsValue> = {
    [keys.content]: values.content,
    [keys.enabled]: values.enabled ? 1 : 0,
  };
  if (template.channel === "email") settings[keys.subject] = values.subject ?? "";
  if (template.channel === "sms") settings[keys.providerTemplateId] = values.providerTemplateId ?? "";
  return settings;
}

export const notificationApi = {
  /** 模板目录：email 走邮件模板页，sms 走短信模板页，返回全量（不分页） */
  templates: (channel: NotificationChannel) =>
    request<NotificationTemplateListResult>({
      url: "/v2/admin/notification-templates",
      params: { channel },
    }),
  testSend: (payload: NotificationTemplateTestSendPayload) =>
    request<NotificationTemplateTestSendResult>({
      url: "/v2/admin/notification-templates/test-send",
      method: "post",
      data: payload,
    }),
  saveTemplate: (settings: Record<string, SettingsValue>) =>
    settingsApi.save("notification", settings),
};

export default notificationApi;
