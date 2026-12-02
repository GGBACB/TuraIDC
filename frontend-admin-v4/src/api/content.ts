import request from "@/utils/request";
import type { PageParams, PageResult } from "./common";

/** 内容类型：公告 / 帮助中心（与后端 ContentArticle::TYPE_* 一致） */
export type ContentType = "notice" | "help";

/** 内容状态：草稿 / 已发布 / 已下线（与后端 ContentArticle::STATUS_* 一致） */
export const CONTENT_STATUS = {
  DRAFT: 0,
  PUBLISHED: 1,
  OFFLINE: 2,
} as const;

export interface ContentCategoryRecord {
  id: number | string;
  content_type?: string;
  name?: string;
  slug?: string | null;
  description?: string | null;
  status?: number | string;
  sort_order?: number | string;
  articles_count?: number | string;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface ContentCategoryPayload {
  content_type: ContentType;
  name: string;
  slug: string | null;
  description: string | null;
  status: number;
  sort_order: number;
}

export interface ContentArticleRecord {
  id: number | string;
  content_type?: string;
  title?: string;
  category_id?: number | string | null;
  category_name?: string;
  content_category?: ContentCategoryRecord | null;
  slug?: string | null;
  summary?: string | null;
  excerpt?: string | null;
  content?: string;
  keywords?: string | null;
  status?: number | string;
  status_label?: string;
  is_pinned?: number | string;
  is_recommended?: number | string;
  cover_image?: string | null;
  sort_order?: number | string;
  publish_at?: string | null;
  last_published_at?: string | null;
  view_count?: number | string;
  operator?: string | null;
  remark?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

export interface ContentArticleListParams extends PageParams {
  content_type: ContentType;
  keyword?: string;
  category_id?: number | string;
  status?: number | string;
  is_pinned?: number | string;
}

/**
 * 文章提交体
 *
 * 后端 `UpdateContentArticleRequest` 里 content_type / category_id / title / content 都是 required，
 * 所以这不是「部分更新」接口：列表页任何快捷操作都得先取详情再整包提交。
 */
export interface ContentArticlePayload {
  content_type: ContentType;
  category_id: number | string;
  title: string;
  slug: string | null;
  summary: string | null;
  content: string;
  keywords: string | null;
  status: number;
  is_pinned: number;
  is_recommended: number;
  cover_image: string | null;
  sort_order: number;
  publish_at: string | null;
  operator: string | null;
  remark: string | null;
  require_reread?: boolean;
}

export interface MediaFileRecord {
  id?: number | string;
  filename?: string;
  url?: string;
  path?: string;
  mime_type?: string;
  type?: string;
  size?: number | string;
  group?: string;
  width?: number | string | null;
  height?: number | string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface MediaListParams {
  keyword?: string;
  type?: string;
  group?: string;
  page?: number;
  page_size?: number;
}

export interface MediaReindexResult {
  created: number;
  skipped: number;
  total: number;
  unrecognized: string[];
}

/** 重建索引返回的是操作结果封套，真正的统计在 detail.media 里 */
interface MediaReindexAction {
  detail?: { media?: Partial<MediaReindexResult> | null } | null;
}

export interface MediaReferenceResult {
  references?: string[];
}

export interface SettingItem {
  group?: string;
  key: string;
  value?: unknown;
  sensitive?: boolean;
  configured?: boolean;
  display_value?: unknown;
  [key: string]: unknown;
}

export const contentApi = {
  categories: {
    /** 分类下拉与分类管理共用：后端按 contentType 过滤，单页 100 条足够 */
    list: (contentType: ContentType) =>
      request<PageResult<ContentCategoryRecord>>({
        url: "/v2/admin/content/categories",
        params: { content_type: contentType },
      }),
    create: (data: ContentCategoryPayload) =>
      request<ContentCategoryRecord>({
        url: "/v2/admin/content/categories",
        method: "post",
        data,
      }),
    update: (id: number | string, data: ContentCategoryPayload) =>
      request<ContentCategoryRecord>({
        url: `/v2/admin/content/categories/${id}`,
        method: "put",
        data,
      }),
    remove: (id: number | string) =>
      request<null>({ url: `/v2/admin/content/categories/${id}`, method: "delete" }),
  },
  articles: {
    list: (params: ContentArticleListParams) =>
      request<PageResult<ContentArticleRecord>>({
        url: "/v2/admin/content/articles",
        params,
      }),
    detail: (id: number | string) =>
      request<ContentArticleRecord>({ url: `/v2/admin/content/articles/${id}` }),
    create: (data: ContentArticlePayload) =>
      request<ContentArticleRecord>({
        url: "/v2/admin/content/articles",
        method: "post",
        data,
      }),
    update: (id: number | string, data: ContentArticlePayload) =>
      request<ContentArticleRecord>({
        url: `/v2/admin/content/articles/${id}`,
        method: "put",
        data,
      }),
    remove: (id: number | string) =>
      request<null>({ url: `/v2/admin/content/articles/${id}`, method: "delete" }),
  },
};

export const mediaApi = {
  list: (params: MediaListParams) =>
    request<PageResult<MediaFileRecord>>({ url: "/v2/admin/media-files", params }),
  /**
   * 上传：request 实例默认 `Content-Type: application/json`，FormData 必须在调用处
   * 显式覆盖成 multipart，否则 axios 会把 FormData 当 JSON 序列化、后端收不到文件。
   */
  upload: (data: FormData) =>
    request<MediaFileRecord>({
      url: "/v2/admin/media-files",
      method: "post",
      data,
      headers: { "Content-Type": "multipart/form-data" },
    }),
  reindex: () =>
    request<MediaReindexAction>({
      url: "/v2/admin/media-file-reindexes",
      method: "post",
    }).then((response): MediaReindexResult => {
      const media = response?.detail?.media || {};
      return {
        created: Number(media.created ?? 0),
        skipped: Number(media.skipped ?? 0),
        total: Number(media.total ?? 0),
        unrecognized: Array.isArray(media.unrecognized) ? media.unrecognized.map(String) : [],
      };
    }),
  remove: (id: number | string) =>
    request<null>({ url: `/v2/admin/media-files/${id}`, method: "delete" }),
  references: (id: number | string) =>
    request<MediaReferenceResult>({ url: `/v2/admin/media-files/${id}/references` }),
};

/**
 * 商品展示配置
 *
 * 这几个键都在 settings 的 basic 组（SiteConfigPayload::SETTING_GROUP_BASIC），
 * 没有独立端点：读 `GET /settings?group=basic`、写 `POST /settings {group, settings}`。
 */
export const productDisplayApi = {
  list: () =>
    request<PageResult<SettingItem>>({
      url: "/v2/admin/settings",
      params: { group: "basic", page_size: 100 },
    }),
  save: (settings: Record<string, unknown>) =>
    request<unknown>({
      url: "/v2/admin/settings",
      method: "post",
      data: { group: "basic", settings },
    }),
};
