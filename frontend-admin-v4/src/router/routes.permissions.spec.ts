import { describe, expect, it } from "vitest";

import { adminRoutes } from "@/router/routes";

function flattenRoutes(items: typeof adminRoutes): typeof adminRoutes {
  return items.flatMap((item) => [item, ...flattenRoutes(item.children || [])]);
}

describe("站点设置路由权限", () => {
  const routes = flattenRoutes(adminRoutes);

  it("普通配置页的读取权限与 GET /settings 的后端权限一致", () => {
    const settings = routes.find((route) => route.name === "AdminSiteSettings");
    const productDisplay = routes.find((route) => route.name === "AdminProductDisplay");

    expect(settings?.meta.permission).toBe("settings.view");
    expect(productDisplay?.meta.permission).toBe("settings.view");
  });

  it("导航与页脚可查看配置，但写权限另由 settings.manage 控制", () => {
    const nav = routes.find((route) => route.name === "AdminNavConfig");
    const footer = routes.find((route) => route.name === "AdminFooterConfig");

    expect(nav?.meta.permission).toBe("settings.view");
    expect(footer?.meta.permission).toBe("settings.view");
  });

  it("Hero 读取按 content.list 保护，管理操作单独要求 content.manage", () => {
    const hero = routes.find((route) => route.name === "AdminSiteHeroLegacy");
    expect(hero?.meta.permission).toBe("content.list");
  });
});
