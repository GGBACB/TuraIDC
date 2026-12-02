import type { SettingsValue } from "@/api/settings";

/**
 * 设置表单的纯函数层
 *
 * 只依赖字段声明与值，不碰组件状态——这样"保存哪些键、怎么校验"才能被单测钉住
 * （A4 的保存范围、A6 的数字留空语义都在这里）。
 */

/** 与 SettingsField 结构兼容的最小形状：调用方直接传 SettingsField[] 即可 */
export interface FormField {
  key: string;
  group: string;
  label: string;
  type?: string;
  min?: number;
  max?: number;
  required?: boolean;
  pattern?: RegExp;
  patternMessage?: string;
}

export type FormValue = string | number | boolean | null | undefined;

/** 数字/圆角字段被清空：不是 0，而是"未填写"（留空=不修改） */
export function isBlankNumber(field: FormField, raw: FormValue): boolean {
  if (field.type !== "number" && field.type !== "radius") return false;
  return raw === "" || raw === null || raw === undefined;
}

function toSettingValue(field: FormField, raw: FormValue): SettingsValue {
  if (field.type === "switch") {
    return raw === true || raw === 1 || raw === "1" || raw === "true" ? 1 : 0;
  }
  if (field.type === "number" || field.type === "radius") return Number(raw);
  return raw === null || raw === undefined ? "" : String(raw);
}

/** 只把给定字段组装成 { 分组: { 键: 值 } }；清空的数字键不下发（A6） */
export function buildPayload(
  fields: readonly FormField[],
  form: Record<string, FormValue>,
): Record<string, Record<string, SettingsValue>> {
  return fields.reduce<Record<string, Record<string, SettingsValue>>>((payload, field) => {
    const raw = form[field.key];
    if (isBlankNumber(field, raw)) return payload;
    payload[field.group] = {
      ...(payload[field.group] || {}),
      [field.key]: toSettingValue(field, raw),
    };
    return payload;
  }, {});
}

/**
 * 校验给定字段，返回首个错误文案；全部通过返回 null
 *
 * 返回文案而不是直接弹提示：调用方（页面 / 抽屉）决定怎么呈现，纯函数才可测。
 */
export function validateFields(
  fields: readonly FormField[],
  form: Record<string, FormValue>,
): string | null {
  for (const field of fields) {
    const value = form[field.key];
    if (field.required && field.type !== "switch" && !String(value ?? "").trim()) {
      return `请填写${field.label}`;
    }
    // 清空数字框 ≠ 填 0：按"未填写"处理，既不做范围校验，提交时也不下发该键
    if (isBlankNumber(field, value)) continue;
    if (field.type === "number" || field.type === "radius") {
      const num = Number(value);
      if (!Number.isFinite(num)) return `${field.label}必须是数字`;
      if (field.min !== undefined && num < field.min) return `${field.label}不能小于 ${field.min}`;
      if (field.max !== undefined && num > field.max) return `${field.label}不能大于 ${field.max}`;
    }
    if (field.pattern && !field.pattern.test(String(value ?? "").trim())) {
      return field.patternMessage || `${field.label}格式不正确`;
    }
  }
  return null;
}
