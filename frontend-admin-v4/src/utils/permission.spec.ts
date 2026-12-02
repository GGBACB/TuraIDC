import { setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";

import { store } from "@/stores";
import { useUserStore } from "@/stores/user";
import { hasFeature, hasPerm } from "./permission";

/** permissions 是从 userInfo 派生的 computed，测试里换 userInfo 而不是直接写 permissions */
function loginWith(permissions: string[], features: Record<string, boolean> = {}) {
  const user = useUserStore();
  user.userInfo = { permissions } as never;
  user.features = features;
}

describe("hasPerm（权限判定是安全面）", () => {
  beforeEach(() => {
    setActivePinia(store);
    loginWith([]);
  });

  it("超管 * 命中任何权限码", () => {
    loginWith(["*"]);
    expect(hasPerm("supplier.secret_reveal")).toBe(true);
  });

  it("数组按「任一命中」处理", () => {
    loginWith(["user.list"]);
    expect(hasPerm(["user.manage", "user.list"])).toBe(true);
    expect(hasPerm(["order.list", "order.manage"])).toBe(false);
  });

  it("拼错的码不匹配（A2 的教训：必须用常量）", () => {
    loginWith(["supplier.secret_reveal"]);
    expect(hasPerm("supplier.secret_reveal")).toBe(true);
    expect(hasPerm("supplier.secret.reveal")).toBe(false);
  });
});

describe("hasFeature 插件门控", () => {
  beforeEach(() => {
    setActivePinia(store);
    loginWith([]);
  });

  it("未声明 feature 视为放行", () => {
    expect(hasFeature(undefined)).toBe(true);
  });

  it("feature 未启用时返回 false", () => {
    expect(hasFeature("auto_refund")).toBe(false);
    loginWith([], { auto_refund: true });
    expect(hasFeature("auto_refund")).toBe(true);
  });
});
