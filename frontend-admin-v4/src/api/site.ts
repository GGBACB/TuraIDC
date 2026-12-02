import request from "@/utils/request";

/**
 * 站点公开配置：管理端据此取品牌主色与圆角，内部界面与官网保持同一套视觉
 */
export interface SiteConfig {
  site_name?: string;
  site_logo?: string;
  site_favicon?: string;
  brand_primary_color?: string;
  brand_radius?: string;
  [key: string]: string | undefined;
}

export const siteApi = {
  config: () =>
    request<SiteConfig>({
      url: "/v2/site/config",
      // 公开接口，未登录也能取，避免登录页拿不到品牌色
      withToken: false,
      silent: true,
    }),
};

export default siteApi;