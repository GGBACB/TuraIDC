import request from "@/utils/request";

/**
 * 站点/系统设置相关权限码
 *
 * 后端 AdminPermissions 里这几个码是独立常量（settings.* / site.*），v4 的 auth.ts 目前
 * 只收录了 P0 用到的业务码，这里就近定义，避免为一个常量去改公共文件。
 */
export const SettingsPermissions = {
  VIEW: "settings.view",
  MANAGE: "settings.manage",
  SECRET_REVEAL: "settings.secret_reveal",
  SITE_VIEW: "site.view",
  SITE_MANAGE: "site.manage",
  CONTENT_LIST: "content.list",
  CONTENT_MANAGE: "content.manage",
} as const;

/** 设置分组名，与后端 SettingService 的组键一一对应 */
export type SettingsGroup =
  | "basic"
  | "system"
  | "notification"
  | "automation"
  | "log_archive"
  | "referral"
  | "finance"
  | "account";

/** 设置值：开关落库为 1/0，数字按数字提交，其余按字符串 */
export type SettingsValue = string | number | null;

export interface SettingItem {
  group?: string;
  key: string;
  value?: unknown;
  /** 敏感项（密钥类）：读取时只下发掩码 */
  sensitive?: boolean;
  /** 是否已配置过值 */
  configured?: boolean;
  display_value?: string | number | null;
}

export interface SettingListResult {
  list?: SettingItem[];
  total?: number;
  page?: number;
  page_size?: number;
}

export const settingsApi = {
  /**
   * 按分组读取设置
   *
   * 后端这个接口是分页的（默认 page_size=100 且上限也是 100）。分组字段数会随版本增长，
   * 这里显式要满一页，避免哪天键变多之后表单后半段悄悄拿不到值而回显成默认值。
   */
  list: (group: SettingsGroup | string) =>
    request<SettingListResult>({
      url: "/v2/admin/settings",
      params: { group, page: 1, page_size: 100 },
    }),
  save: (group: string, settings: Record<string, SettingsValue>) =>
    request<unknown>({
      url: "/v2/admin/settings",
      method: "post",
      data: { group, settings },
    }),
  revealSecret: (group: string, key: string) =>
    request<{ group?: string; key?: string; value?: unknown }>({
      url: `/v2/admin/settings/${encodeURIComponent(group)}/secrets/${encodeURIComponent(key)}`,
    }),
};

/** 首页轮播项：字段与后端 UpdateHomeHeroRequest 的校验规则一致 */
export interface HomeHeroSlide {
  key?: string;
  rail_title?: string;
  title?: string;
  desc?: string;
  primary_text?: string;
  primary_path?: string;
  secondary_text?: string;
  secondary_path?: string;
  image?: string;
  video?: string;
  /** 停用开关：后台关掉后官网不渲染该条（缺省视为启用） */
  enabled?: boolean;
  /** 图片/视频独立开关：只影响该媒体的展示 */
  image_enabled?: boolean;
  video_enabled?: boolean;
  /** 视觉向字段由后端按索引补齐，读回来时原样带回即可 */
  shape?: string;
  ribbon?: string;
  ribbon_type?: string;
}

export interface HomeHeroFeature {
  key?: string;
  kicker?: string;
  title?: string;
  desc?: string;
  path?: string;
  /** 停用开关：缺省视为启用 */
  enabled?: boolean;
}

export interface HomeHeroVideoOption {
  path?: string;
  url?: string;
  filename?: string;
  size?: number;
}

export interface HomeHeroPayload {
  slides?: HomeHeroSlide[];
  features?: HomeHeroFeature[];
  defaults?: { slides?: HomeHeroSlide[]; features?: HomeHeroFeature[] };
  options?: { videos?: HomeHeroVideoOption[] };
}

export const siteHeroApi = {
  get: () => request<HomeHeroPayload>({ url: "/v2/admin/site/home-hero" }),
  save: (data: { slides: HomeHeroSlide[]; features: HomeHeroFeature[] }) =>
    request<HomeHeroPayload>({
      url: "/v2/admin/site/home-hero",
      method: "post",
      data,
    }),
};

export interface MediaFileItem {
  id?: number | string;
  filename?: string;
  path?: string;
  url?: string;
  mime_type?: string;
  size?: number;
  type?: string;
  group?: string;
  created_at?: string;
}

export interface MediaListParams {
  group?: string;
  keyword?: string;
  type?: string;
  page?: number;
  page_size?: number;
}

export const mediaApi = {
  list: (params: MediaListParams = {}) =>
    request<{ list?: MediaFileItem[]; total?: number }>({
      url: "/v2/admin/media-files",
      params: { page: 1, page_size: 100, ...params },
    }),
  /**
   * 上传：必须显式声明 multipart，否则请求层默认的 JSON 头会让后端收不到文件。
   * timeout 是整次请求总时长：图片 60s、视频 300s；100MB 视频在极慢网络下仍可能超时。
   */
  upload: (file: File, group = "site-settings", onProgress?: (percent: number) => void) => {
    const data = new FormData();
    data.append("file", file);
    data.append("group", group);
    const isVideo = String(file.type || "").startsWith("video/");
    return request<MediaFileItem>({
      url: "/v2/admin/media-files",
      method: "post",
      data,
      headers: { "Content-Type": "multipart/form-data" },
      timeout: isVideo ? 300_000 : 60_000,
      onUploadProgress: (event) => {
        if (!onProgress || !event.total) return;
        onProgress(Math.round((event.loaded / event.total) * 100));
      },
    });
  },
};

export default settingsApi;
