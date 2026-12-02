import type { SettingsGroup } from "@/api/settings";

export type FieldType =
  "input" | "textarea" | "switch" | "select" | "number" | "image" | "time" | "color" | "radius";

export type FieldValue = string | number | boolean | null;

export type SettingsTabName =
  "site-info" | "site-hero" | "automation" | "log-archive" | "referral-settings";

export interface FieldOption {
  label: string;
  value: string | number;
}

export interface SettingsField {
  key: string;
  label: string;
  group: SettingsGroup;
  type?: FieldType;
  default?: FieldValue;
  help?: string;
  /** 页内视图分组名（与 settings 的 group 无关）；仅 layout=grouped 的分区用到 */
  block?: string;
  placeholder?: string;
  options?: FieldOption[];
  maxlength?: number;
  min?: number;
  max?: number;
  rows?: number;
  wide?: boolean;
  required?: boolean;
  pattern?: RegExp;
  patternMessage?: string;
}

export interface SettingsSection {
  key: string;
  /** grouped：字段按 block 拆成多张卡；缺省为单卡平铺 */
  layout?: "grouped";
  title: string;
  desc?: string;
  fields: SettingsField[];
}
