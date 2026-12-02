import { describe, expect, it } from "vitest";

import { buildPayload, isBlankNumber, validateFields } from "./settingsForm";

const numberField = {
  key: "expire_suspend_after_days",
  group: "automation",
  label: "到期后多少天暂停",
  type: "number",
  min: 0,
  max: 365,
};
const switchField = {
  key: "expire_suspend_enabled",
  group: "automation",
  label: "到期自动暂停",
  type: "switch",
};
const textField = { key: "service_email", group: "basic", label: "合作邮箱", required: true };

describe("buildPayload（A4 保存范围 / A6 数字留空）", () => {
  it("只组装传入的字段，不夹带其它分组的键", () => {
    const payload = buildPayload([textField], { service_email: "a@b.com", site_name: "别的分组" });
    expect(Object.keys(payload)).toEqual(["basic"]);
    expect(payload.basic).toEqual({ service_email: "a@b.com" });
  });

  it("开关落 1/0，数字按数值提交", () => {
    const payload = buildPayload([switchField, numberField], {
      expire_suspend_enabled: true,
      expire_suspend_after_days: "7",
    });
    expect(payload.automation).toEqual({ expire_suspend_enabled: 1, expire_suspend_after_days: 7 });
  });

  it("数字框清空时不下发该键（不会写成 0）", () => {
    const payload = buildPayload([switchField, numberField], {
      expire_suspend_enabled: false,
      expire_suspend_after_days: "",
    });
    expect(payload.automation).toEqual({ expire_suspend_enabled: 0 });
    expect("expire_suspend_after_days" in (payload.automation || {})).toBe(false);
  });

  it("显式填 0 仍然提交 0", () => {
    const payload = buildPayload([numberField], { expire_suspend_after_days: 0 });
    expect(payload.automation.expire_suspend_after_days).toBe(0);
  });
});

describe("validateFields（A6 校验口径）", () => {
  it("必填为空时报「请填写X」", () => {
    expect(validateFields([textField], { service_email: "  " })).toBe("请填写合作邮箱");
  });

  it("清空的数字字段跳过范围校验（留空=不修改）", () => {
    expect(validateFields([{ ...numberField, min: 1 }], { expire_suspend_after_days: "" })).toBe(
      null,
    );
  });

  it("数字超范围时按 min/max 报错", () => {
    expect(validateFields([{ ...numberField, min: 1 }], { expire_suspend_after_days: 0 })).toBe(
      "到期后多少天暂停不能小于 1",
    );
    expect(validateFields([{ ...numberField, max: 10 }], { expire_suspend_after_days: 11 })).toBe(
      "到期后多少天暂停不能大于 10",
    );
  });

  it("正则不匹配时用自定义文案", () => {
    const field = {
      key: "schedule_time",
      group: "automation",
      label: "执行时点",
      pattern: /^\d{2}:(00|15|30|45):00$/,
      patternMessage: "时点必须是 00:00:00 这类格式",
    };
    expect(validateFields([field], { schedule_time: "03:07" })).toBe(
      "时点必须是 00:00:00 这类格式",
    );
  });
});

describe("isBlankNumber", () => {
  it("只对 number/radius 生效", () => {
    expect(isBlankNumber(numberField, "")).toBe(true);
    expect(isBlankNumber({ ...textField }, "")).toBe(false);
  });
});
