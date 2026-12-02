import { beforeEach, describe, expect, it } from "vitest";

import { setActivePinia } from "pinia";
import { adminRoutes, type AdminRouteItem } from "@/router/routes";
import { hasPerm } from "@/utils/permission";
import { store } from "@/stores";
import { useUserStore } from "@/stores/user";
import { SettingsPermissions } from "@/api/settings";

function routesByName(name: string): AdminRouteItem | undefined {
  const visit = (items: AdminRouteItem[]): AdminRouteItem[] =>
    items.flatMap((item) => [item, ...visit(item.children || [])]);
  return visit(adminRoutes).find((route) => route.name === name);
}

function setPermissions(permissions: string[]) {
  useUserStore().userInfo = { permissions } as never;
}

describe("Admin site settings permission contract", () => {
  beforeEach(() => {
    setActivePinia(store);
    setPermissions([]);
  });

  it("requires the API read permission to enter settings-backed pages", () => {
    expect(routesByName("AdminSiteSettings")?.meta.permission).toBe(SettingsPermissions.VIEW);
    expect(routesByName("AdminProductDisplay")?.meta.permission).toBe(SettingsPermissions.VIEW);
    expect(routesByName("AdminNavConfig")?.meta.permission).toBe(SettingsPermissions.VIEW);
    expect(routesByName("AdminFooterConfig")?.meta.permission).toBe(SettingsPermissions.VIEW);
  });

  it("does not treat site.view/site.manage as permission to write /settings", () => {
    setPermissions([SettingsPermissions.SITE_VIEW, SettingsPermissions.SITE_MANAGE]);
    expect(hasPerm(SettingsPermissions.MANAGE)).toBe(false);
  });

  it("permits writes only when settings.manage is present", () => {
    setPermissions([SettingsPermissions.VIEW]);
    expect(hasPerm(SettingsPermissions.MANAGE)).toBe(false);
    setPermissions([SettingsPermissions.MANAGE]);
    expect(hasPerm(SettingsPermissions.MANAGE)).toBe(true);
  });

  it("keeps Hero read/manage permissions aligned with its dedicated API", () => {
    expect(routesByName("AdminSiteHeroLegacy")?.meta.permission).toBe(SettingsPermissions.CONTENT_LIST);
    setPermissions([SettingsPermissions.CONTENT_LIST]);
    expect(hasPerm(SettingsPermissions.CONTENT_MANAGE)).toBe(false);
    setPermissions([SettingsPermissions.CONTENT_MANAGE]);
    expect(hasPerm(SettingsPermissions.CONTENT_MANAGE)).toBe(true);
  });
});
