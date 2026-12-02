<template>
  <!-- 站点设置：左右分栏（左侧分组列表）；自动化策略/日志归档/推荐与充值属于独立页，不分栏 -->
  <div class="page-container settings-page" :class="{ 'page-container--split': isSiteGroup }">
    <aside v-if="isSiteGroup" class="page-aside settings-aside">
      <div class="page-aside__inner">
        <button
          v-for="page in SETTING_PAGES"
          :key="page.name"
          type="button"
          class="settings-nav__item"
          :class="{ 'is-active': page.name === activePage }"
          @click="goPage(page.name)"
        >
          <span class="settings-nav__dot" />
          <span class="settings-nav__text">
            <span class="settings-nav__title">{{ page.label }}</span>
            <span class="settings-nav__sub">{{ page.hint }}</span>
          </span>
        </button>
      </div>
    </aside>

    <div :class="isSiteGroup ? 'page-main' : 'settings-single'">
      <el-card v-if="canViewCurrentTab" class="page-content settings-card" shadow="never">
        <div v-if="activeTab !== 'automation'" class="page-filter settings-head">
          <div class="settings-head__left">
            <span class="settings-head__title">{{ currentTab.label }}</span>
            <!-- 轮播分组：新增与恢复默认跟保存同一行，新增在左、保存在右 -->
            <template v-if="activeTab === 'site-hero'">
              <el-button
                v-if="(heroPanel?.heroTab ?? 'slides') === 'slides'"
                type="primary"
                :disabled="!canManageCurrentTab || (heroPanel?.slideCount ?? 0) >= MAX_SLIDES"
                @click="heroPanel?.addSlide()"
              >
                <el-icon><Plus /></el-icon>
                新增轮播
              </el-button>
              <el-button
                v-else
                type="primary"
                :disabled="!canManageCurrentTab || (heroPanel?.featureCount ?? 0) >= MAX_FEATURES"
                @click="heroPanel?.addFeature()"
              >
                <el-icon><Plus /></el-icon>
                新增卡片
              </el-button>
              <el-button :disabled="!canManageCurrentTab" @click="heroPanel?.resetCurrent()">
                恢复默认
              </el-button>
            </template>
          </div>
          <div class="settings-head__right">
            <el-button
              type="primary"
              :loading="saving"
              :disabled="!canManageCurrentTab || !pageLoaded"
              @click="handleSave"
            >
              <el-icon><Check /></el-icon>
              保存设置
            </el-button>
          </div>
        </div>

        <div v-loading="loading" class="settings-body">
          <!-- 读失败时不能只靠“按钮置灰”暗示，得说清楚为什么不能保存 -->
          <el-alert
            v-if="loadError"
            class="settings-load-error"
            :title="loadError"
            type="error"
            :closable="false"
            show-icon
          />
          <!-- el-form 只用来提供 disabled 上下文：无保存权限时所有控件一并置灰，与 v3 一致 -->
          <el-form
            class="settings-form"
            label-position="top"
            :disabled="!canManageCurrentTab"
            @submit.prevent
          >
            <!-- 首页轮播：slides/features 走 home-hero 接口，与设置项的「分组 + 键」模型不同 -->
            <!-- 首页轮播：按模板「菜单管理」的做法——表格列表 + 右侧抽屉编辑，编辑不占页面高度 -->
            <SiteHeroPanel
              v-if="activeTab === 'site-hero'"
              ref="heroPanel"
              :can-manage="canManageSite"
            />
            <!-- 其余四个 tab：品牌预览 + 字段驱动的分区表单 -->
            <template v-else>
              <!-- 改名称 / 主色 / 圆角时，这一条立即反映效果，省得来回切换页面比对 -->
              <section v-if="activePage === 'site-info'" class="settings-preview">
                <div class="settings-preview__brand">
                  <div class="settings-preview__logo">
                    <img v-if="form.logo" :src="assetUrl(form.logo)" alt="站点 Logo" />
                    <span v-else>{{ brandInitial }}</span>
                  </div>
                  <div class="settings-preview__text">
                    <div class="settings-preview__name">{{ form.site_name || "未命名站点" }}</div>
                    <div class="settings-preview__meta">
                      官网 / 用户控制台 / 管理端共用这一套品牌
                    </div>
                  </div>
                </div>
                <div class="settings-preview__sample">
                  <el-button type="primary" :style="{ borderRadius: previewRadius }">
                    主要按钮
                  </el-button>
                  <el-button :style="{ borderRadius: previewRadius }">次要按钮</el-button>
                  <el-tag effect="light" :style="{ borderRadius: previewRadius }">状态标签</el-tag>
                  <el-input
                    placeholder="输入框"
                    :style="{ width: '132px', borderRadius: previewRadius }"
                  />
                </div>
              </section>

              <template v-if="activeTab !== 'automation'">
                <section
                  v-for="section in currentSections"
                  :key="section.key"
                  class="settings-section"
                >
                  <div class="settings-groups">
                    <div
                      v-for="block in sectionBlocks(section)"
                      :key="block.key"
                      class="settings-block"
                    >
                      <h4 v-if="block.title" class="settings-block__title">
                        {{ block.title }}
                      </h4>
                      <div class="settings-rows">
                        <div
                          v-for="field in block.fields"
                          :key="field.key"
                          class="settings-cell"
                          :class="[
                            'is-' + (field.type || 'text'),
                            { 'is-wide': isWideField(field), 'is-switch': field.type === 'switch' },
                          ]"
                        >
                          <el-form-item
                            :label="field.label"
                            :required="field.required"
                            class="settings-item"
                            :class="{ 'is-switch': field.type === 'switch' }"
                          >
                            <el-switch
                              v-if="field.type === 'switch'"
                              :model-value="boolValue(field)"
                              :disabled="!canManageCurrentTab"
                              @update:model-value="(value: unknown) => setValue(field, value)"
                            />
                            <el-select
                              v-else-if="field.type === 'select'"
                              :model-value="textValue(field)"
                              clearable
                              :placeholder="field.placeholder"
                              @update:model-value="(value: unknown) => setValue(field, value ?? '')"
                            >
                              <el-option
                                v-for="option in field.options || []"
                                :key="String(option.value)"
                                :label="option.label"
                                :value="option.value"
                              />
                            </el-select>
                            <el-input-number
                              v-else-if="field.type === 'number'"
                              :model-value="numberValue(field)"
                              :min="field.min"
                              :max="field.max"
                              :controls="false"
                              :placeholder="field.placeholder"
                              @update:model-value="
                                (value: unknown) => setValue(field, value ?? null)
                              "
                            />
                            <el-input
                              v-else-if="field.type === 'textarea'"
                              type="textarea"
                              :model-value="textValue(field)"
                              :autosize="{
                                minRows: field.rows || 3,
                                maxRows: Math.max(field.rows || 3, 6),
                              }"
                              :maxlength="field.maxlength"
                              :placeholder="field.placeholder"
                              @update:model-value="(value: unknown) => setValue(field, value)"
                            />
                            <el-time-picker
                              v-else-if="field.type === 'time'"
                              :model-value="textValue(field)"
                              format="HH:mm:ss"
                              value-format="HH:mm:ss"
                              clearable
                              :placeholder="field.placeholder"
                              @update:model-value="(value: unknown) => setValue(field, value ?? '')"
                            />
                            <!-- 主色：取色器 + 十六进制输入 + 常用色块，三选一都能改 -->
                            <div v-else-if="field.type === 'color'" class="color-field">
                              <el-color-picker
                                :model-value="textValue(field) || null"
                                :predefine="COLOR_PRESETS"
                                @change="(value: unknown) => setValue(field, value ?? '')"
                              />
                              <el-input
                                class="color-field__hex"
                                :model-value="textValue(field)"
                                placeholder="#165DFF"
                                maxlength="7"
                                @update:model-value="(value: unknown) => setValue(field, value)"
                              >
                                <template #suffix>
                                  <el-button
                                    v-if="textValue(field)"
                                    link
                                    type="danger"
                                    @click="setValue(field, '')"
                                  >
                                    清除
                                  </el-button>
                                </template>
                              </el-input>
                              <div class="color-field__swatches">
                                <button
                                  v-for="preset in COLOR_PRESETS.slice(0, 6)"
                                  :key="preset"
                                  type="button"
                                  class="color-field__swatch"
                                  :style="{ background: preset }"
                                  :title="preset"
                                  @click="setValue(field, preset)"
                                />
                              </div>
                            </div>
                            <!-- 圆角：分段选择 + 实时圆角预览 -->
                            <div v-else-if="field.type === 'radius'" class="radius-field">
                              <el-radio-group
                                :model-value="radiusPresetOf(field)"
                                @update:model-value="
                                  (value: unknown) => applyRadiusPreset(field, value)
                                "
                              >
                                <el-radio-button
                                  v-for="option in RADIUS_PRESETS"
                                  :key="String(option.value)"
                                  :value="option.value"
                                >
                                  {{ option.label }}
                                </el-radio-button>
                                <el-radio-button :value="RADIUS_CUSTOM">自定义</el-radio-button>
                              </el-radio-group>
                              <el-input-number
                                v-if="radiusPresetOf(field) === RADIUS_CUSTOM"
                                :model-value="numberValue(field)"
                                :min="0"
                                :max="24"
                                :controls="false"
                                class="radius-field__number"
                                @update:model-value="
                                  (value: unknown) => setValue(field, value ?? 0)
                                "
                              />
                              <span
                                class="radius-field__preview"
                                :style="{ borderRadius: previewRadius }"
                              >
                                Aa
                              </span>
                            </div>
                            <!-- 图片：缩略图 + 替换/清除，替代原来只有一行文字的选择按钮 -->
                            <div v-else-if="field.type === 'image'" class="media-field">
                              <div
                                class="media-field__thumb"
                                :style="{ borderRadius: previewRadius }"
                              >
                                <img
                                  v-if="textValue(field)"
                                  :src="assetUrl(textValue(field))"
                                  alt=""
                                />
                                <el-icon v-else :size="18"><Picture /></el-icon>
                              </div>
                              <div class="media-field__body">
                                <span class="media-field__name">
                                  {{ textValue(field) ? fileName(textValue(field)) : "未设置" }}
                                </span>
                                <div class="media-field__actions">
                                  <el-button
                                    link
                                    type="primary"
                                    :disabled="!canManageCurrentTab"
                                    @click="openMediaDialog({ field })"
                                  >
                                    选择
                                  </el-button>
                                  <el-button
                                    v-if="textValue(field)"
                                    link
                                    type="danger"
                                    @click="setValue(field, '')"
                                  >
                                    清除
                                  </el-button>
                                </div>
                              </div>
                            </div>
                            <el-input
                              v-else
                              :model-value="textValue(field)"
                              :maxlength="field.maxlength"
                              :placeholder="field.placeholder"
                              @update:model-value="(value: unknown) => setValue(field, value)"
                            />
                          </el-form-item>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </template>

              <AutomationPanel
                v-else
                :sections="automationSections"
                :form="form"
                :can-manage="canManageCurrentTab"
                :is-group-loaded="fieldsLoaded"
                @saved="reloadForRoute(true)"
              />
            </template>
          </el-form>
        </div>
      </el-card>
      <el-alert
        v-else
        class="settings-permission-error"
        title="当前账号无权查看此配置页"
        type="error"
        :closable="false"
        show-icon
      />
    </div>

    <MediaPickerDialog
      v-model="mediaDialogVisible"
      :selected-url="mediaTargetValue"
      default-type=""
      @select="applyMedia"
    />
  </div>
</template>

<script setup lang="ts">
import { Check, Picture, Plus } from "@element-plus/icons-vue";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import {
  settingsApi,
  SettingsPermissions,
  type SettingItem,
  type SettingsValue,
} from "@/api/settings";
import { useUserStoreHook } from "@/stores/user";
import { hasPerm } from "@/utils/permission";
import {
  buildPayload as buildFormPayload,
  validateFields as validateFormFields,
} from "./settingsForm";
import AutomationPanel from "./components/AutomationPanel.vue";
import MediaPickerDialog from "./components/MediaPickerDialog.vue";
import SiteHeroPanel from "./components/SiteHeroPanel.vue";
import { PAGE_DEFS, TAB_SECTIONS } from "./settingsSchema";
import type {
  FieldOption,
  FieldValue,
  SettingsField,
  SettingsSection,
  SettingsTabName,
} from "./types";

const route = useRoute();
const router = useRouter();

const MAX_SLIDES = 5;
const MAX_FEATURES = 5;
const RADIUS_CUSTOM = "custom";
const COLOR_PRESETS = ["#165DFF", "#0052D9", "#2BA471", "#E37318", "#D54941", "#8B5CF6"];

/** 圆角预设：档位值与项目既有规范一致（控件 3px / 容器 6px），选自定义则直接填像素 */
const RADIUS_PRESETS: FieldOption[] = [
  { label: "直角（0px）", value: 0 },
  { label: "紧凑（3px）", value: 3 },
  { label: "标准（6px）", value: 6 },
  { label: "柔和（12px）", value: 12 },
];

const activePage = computed(() => resolvePageFromRoute());
/** 只有站点设置的 7 个分组走左侧列表；自动化/归档/推荐是独立页 */
const isSiteGroup = computed(() => SETTING_PAGES.some((page) => page.name === activePage.value));
const activeTab = computed<SettingsTabName>(() => PAGE_DEFS[activePage.value]?.tab ?? "site-info");
const loading = ref(false);
const saving = ref(false);
/** 哪些分组真的读回来了：读失败就不允许保存，否则默认值会被当成用户输入写回去 */
const loadedGroups = ref<Record<string, boolean>>({});
const loadError = ref("");
const form = reactive<Record<string, FieldValue>>({});

const heroPanel = ref<InstanceType<typeof SiteHeroPanel>>();
const mediaDialogVisible = ref(false);
const mediaTargetField = ref<SettingsField | null>(null);

const currentTab = computed(() => PAGE_DEFS[activePage.value] || PAGE_DEFS["site-info"]);
const currentSections = computed<SettingsSection[]>(() => {
  const def = PAGE_DEFS[activePage.value];
  const sections = def?.tab === "site-hero" ? [] : (TAB_SECTIONS[def?.tab ?? "site-info"] ?? []);
  if (!def?.sections) return sections;
  return sections.filter((section) => def.sections?.includes(section.key));
});
const canManage = computed(() => hasPerm(SettingsPermissions.MANAGE));
const canViewSettings = computed(() => hasPerm(SettingsPermissions.VIEW));
/** 自动化策略的分组（面板只管渲染，数据仍由这里取） */
const automationSections = computed<SettingsSection[]>(() => TAB_SECTIONS.automation || []);
/** Hero 专用接口由 content.list/content.manage 保护，不能和 site.* 混用。 */
const canViewHero = computed(() => hasPerm(SettingsPermissions.CONTENT_LIST));
const canManageSite = computed(() => hasPerm(SettingsPermissions.CONTENT_MANAGE));
const canViewCurrentTab = computed(() =>
  activeTab.value === "site-hero" ? canViewHero.value : canViewSettings.value,
);
const canManageCurrentTab = computed(() =>
  activeTab.value === "site-hero" ? canManageSite.value : canManage.value,
);
const mediaTargetValue = computed(() => {
  const field = mediaTargetField.value;
  return field ? String(form[field.key] ?? "") : "";
});

/**
 * 左侧分组（对应字典管理的字典列表）
 *
 * 站点设置只保留一个菜单入口，用 ?group= 切分组，不再拆二级菜单。
 */
const SETTING_PAGES: Array<{ name: string; label: string; hint: string }> = [
  { name: "brand", label: "品牌与外观", hint: "名称 / Logo / 主色 / 圆角" },
  { name: "contact", label: "联系方式", hint: "客服电话 / 邮箱 / 群" },
  { name: "compliance", label: "备案与合规", hint: "ICP / 公安备案" },
  { name: "home-layout", label: "首页布局", hint: "官网区块显隐" },
  { name: "about", label: "关于我们", hint: "关于页正文" },
  { name: "notify-channel", label: "通知渠道", hint: "邮件 / 短信总开关" },
  { name: "hero", label: "首页轮播", hint: "轮播项 / 特色卡片" },
];

/** 当前分组：?group= 优先，回退到路径段（兼容旧地址），默认品牌页 */
function resolvePageFromRoute(): string {
  const raw = route.query.group;
  const group = (Array.isArray(raw) ? raw[0] : raw) || "";
  if (group && PAGE_DEFS[group]) return group;
  const segment =
    String(route.path || "")
      .split("/")
      .filter(Boolean)
      .pop() || "";
  if (PAGE_DEFS[segment]) return segment;
  return "brand";
}

/** 切分组：只改 query，右侧内容跟着换，不重建页面 */
function goPage(name: string): void {
  if (name === activePage.value) return;
  void router.replace({ path: "/admin/content/site", query: { group: name } });
}

function textValue(field: SettingsField): string {
  const value = form[field.key];
  return value === null || value === undefined ? "" : String(value);
}

function numberValue(field: SettingsField): number | undefined {
  const value = form[field.key];
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function boolValue(field: SettingsField): boolean {
  const value = form[field.key];
  return value === true || value === 1 || value === "1" || value === "true";
}

function setValue(field: SettingsField, value: unknown): void {
  form[field.key] = (value ?? "") as FieldValue;
}

/** 短控件（数字/下拉/时点/取色/圆角）收窄，文本与图片铺满栅格 */
/**
 * 每段用几列：开关/数字这类短字段最多三列；带颜色、圆角、图片、长文本的段落压到两列。
 * 按段落字段数取列，避免「两个字段也按三列排」留下半列空白。
 */
/**
 * 分区内的展示分块。
 *
 * layout=grouped 的分区（备案与合规这类字段特别多的）按 field.block 拆成多张卡，
 * 卡片顺序 = 字段首次出现的顺序；其余分区仍是一整块平铺。
 */
function sectionBlocks(
  section: SettingsSection,
): Array<{ key: string; title: string; fields: SettingsField[] }> {
  if (section.layout !== "grouped") {
    return [{ key: section.key, title: "", fields: section.fields }];
  }

  const blocks: Array<{ key: string; title: string; fields: SettingsField[] }> = [];
  for (const field of section.fields) {
    const title = field.block || "其他";
    let block = blocks.find((item) => item.title === title);
    if (!block) {
      block = { key: `${section.key}:${title}`, title, fields: [] };
      blocks.push(block);
    }
    block.fields.push(field);
  }

  return blocks;
}

/** 长内容字段占整行：显式标了 wide、长文本、媒体/颜色/圆角，或者带长路径的输入框 */
function isWideField(field: SettingsField): boolean {
  if (field.wide) return true;
  if (["textarea", "color", "radius", "image", "media"].includes(String(field.type || "")))
    return true;
  return (field.type || "input") === "input" && Number(field.maxlength || 0) >= 80;
}

/** 品牌预览：主色走主题变量（已被 Element Plus 派生），这里只演示圆角与 Logo */
const previewRadius = computed(() => {
  const raw = Number(form.brand_radius);
  const value = Number.isFinite(raw) && raw >= 0 ? raw : 6;
  return `${value}px`;
});

const brandInitial = computed(() => {
  const name = String(form.site_name || "").trim();
  return name ? Array.from(name)[0] : "T";
});

function radiusPresetOf(field: SettingsField): string | number {
  const numeric = Number(form[field.key]);
  const matched = RADIUS_PRESETS.find((option) => Number(option.value) === numeric);
  return matched ? Number(matched.value) : RADIUS_CUSTOM;
}

function applyRadiusPreset(field: SettingsField, value: unknown): void {
  if (value === RADIUS_CUSTOM) {
    const current = Number(form[field.key]);
    if (!Number.isFinite(current) || current < 0) form[field.key] = 8;
    return;
  }
  form[field.key] = Number(value);
}

function settingMap(items: SettingItem[]): Record<string, unknown> {
  return Object.fromEntries(items.map((item) => [item.key, item.value]));
}

function parseFieldValue(field: SettingsField, raw: unknown): FieldValue {
  if (raw === undefined || raw === null || raw === "") {
    return field.default ?? (field.type === "switch" ? false : "");
  }
  if (field.type === "switch") return raw === true || raw === 1 || raw === "1" || raw === "true";
  if (field.type === "number" || field.type === "radius") {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : Number(field.default ?? 0);
  }
  return String(raw);
}

function resetFormDefaults(): void {
  Object.keys(form).forEach((key) => delete form[key]);
  pageFields().forEach((field) => {
    form[field.key] = field.default ?? (field.type === "switch" ? false : "");
  });
}

async function loadSettings(): Promise<void> {
  loading.value = true;
  loadedGroups.value = {};
  resetFormDefaults();
  try {
    const fields = pageFields();
    const groups = Array.from(new Set(fields.map((field) => field.group)));
    const responses = await Promise.all(groups.map((group) => settingsApi.list(group)));
    const maps: Record<string, Record<string, unknown>> = {};
    let failedGroup = "";
    groups.forEach((group, index) => {
      const rows = responses[index]?.list;
      if (!Array.isArray(rows)) {
        failedGroup = group;
        return;
      }
      maps[group] = settingMap(rows);
      // 按组标记：某组读失败只禁用它自己，不要把整页一起拖下水
      loadedGroups.value[group] = true;
    });
    fields.forEach((field) => {
      form[field.key] = parseFieldValue(field, maps[field.group]?.[field.key]);
    });
    loadError.value = failedGroup
      ? `配置分组 ${failedGroup} 未读取成功，该组已禁用保存，请刷新重试`
      : "";
  } catch {
    // 失败提示由请求层统一给出；这里额外置一个页面级标记，让保存按钮停手
    loadError.value = "配置未读取成功，保存已禁用，请刷新重试";
  } finally {
    loading.value = false;
  }
}

function loadCurrentTab(): void {
  if (activeTab.value === "site-hero") {
    // 面板自己 onMounted 加载；这里只在它已挂载时响应强制重载
    heroPanel.value?.load();
    return;
  }
  void loadSettings();
}

/**
 * 当前分组（= 屏幕上看得到的字段）
 *
 * 渲染、读取、校验、组装、保存全部只认这一份：之前保存/校验用的是整个 tab，
 * 在“品牌与外观”保存会连带回写其余分组的旧值，也会被看不见的必填项拦住。
 * 字段集合由页面自己推导（各页 sections 不同），不在此处再倒推 tab。
 */
function pageFields(): SettingsField[] {
  if (activeTab.value === "site-hero") return [];
  return currentSections.value.flatMap((section) => section.fields);
}

/** 数字/圆角字段被清空：不是 0，而是"未填写"（留空=不修改） */
/** 当前页的字段是否都读回来了（site-hero 走自己的接口，不参与判定） */
const pageLoaded = computed(() =>
  activeTab.value === "site-hero" ? true : fieldsLoaded(pageFields()),
);

/** 这些字段所属的分组都读回来了才允许提交 */
function fieldsLoaded(fields: SettingsField[]): boolean {
  return fields.every((field) => loadedGroups.value[field.group] === true);
}

/** 自动化抽屉的可用性跟着自己那组走，不共用页面级标记 */
/** 校验：纯函数返回错误文案，这里负责弹提示（页面与抽屉共用） */
function validateFields(fields: SettingsField[]): boolean {
  const message = validateFormFields(fields, form);
  if (message) {
    ElMessage.warning(message);
    return false;
  }
  return true;
}

function buildSettingsPayload(
  fields: SettingsField[],
): Record<string, Record<string, SettingsValue>> {
  return buildFormPayload(fields, form);
}

function handleSave(): void {
  if (!canManageCurrentTab.value) {
    ElMessage.warning(
      activeTab.value === "site-hero" ? "当前账号无站点管理权限" : "当前账号无保存权限",
    );
    return;
  }
  if (activeTab.value === "site-hero") {
    heroPanel.value?.save();
    return;
  }
  void saveSettings();
}

async function saveSettings(): Promise<void> {
  if (!canManage.value) {
    ElMessage.warning("当前账号无系统配置管理权限");
    return;
  }
  const fields = pageFields();
  // site-hero 走 saveHero；这里为空说明调用错了，不能提交空 payload 还报成功
  if (!fields.length) {
    ElMessage.warning("该页没有可保存的配置项");
    return;
  }
  if (!fieldsLoaded(fields)) {
    ElMessage.warning(loadError.value || "配置未读取成功，请刷新后重试");
    return;
  }
  if (!validateFields(fields)) return;

  saving.value = true;
  try {
    const payload = buildSettingsPayload(fields);
    await Promise.all(
      Object.entries(payload).map(([group, settings]) => settingsApi.save(group, settings)),
    );
    ElMessage.success(`${currentTab.value.label}已保存`);
    // 留空的数字框不下发，重载一次让用户看到服务端仍是原值（而不是以为清空生效了）
    reloadForRoute(true);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

// 抽屉编辑：直接编辑 hero 里那一项（引用同一对象，保存时随整页提交）

/** 视频弹窗选中/确认 URL 后的落点 */

function openMediaDialog(target: { field?: SettingsField; slideIndex?: number }): void {
  mediaTargetField.value = target.field || null;
  mediaDialogVisible.value = true;
}

/** 子组件选中/上传成功后回调：按打开时的目标落到字段或轮播项 */
function applyMedia(url: string): void {
  if (mediaTargetField.value) {
    form[mediaTargetField.value.key] = url;
  }
  ElMessage.success("已选择");
}

function fileName(path: string): string {
  return (
    String(path || "")
      .split("/")
      .pop() || ""
  );
}

/**
 * 站内相对路径（/media/xx.jpg）要按站点根解析
 *
 * 不能用 VITE_API_BASE 拼：那个值带 /api 前缀，而 /media 是静态目录，拼出来是打不开的地址。
 */
function assetUrl(raw: unknown): string {
  const path = String(raw || "").trim();
  if (!path) return "";
  if (/^(?:https?:)?\/\//.test(path)) return path;
  // 开发环境后端在另一个端口：/media 不在 /api 下，用 VITE_MEDIA_ORIGIN 指过去；
  // 生产同源部署时该变量为空，仍按当前 origin 解析。
  const mediaOrigin = String(import.meta.env.VITE_MEDIA_ORIGIN || "").replace(/\/+$/, "");
  const origin =
    mediaOrigin || (typeof window !== "undefined" ? window.location?.origin || "" : "");
  return origin ? `${origin}/${path.replace(/^\/+/, "")}` : path;
}

/**
 * 同一实例里 onMounted / watch / onActivated 都可能触发，按 fullPath 去重，避免重复请求
 *
 * 现在依赖 <component :key="route.fullPath"> 重建，watch 平时不会额外发请求；
 * 一旦以后启用 keep-alive（组件不重建），这里就是唯一的重载入口。
 */
const loadedKey = ref("");

function reloadForRoute(force = false): void {
  const key = route.fullPath;
  if (!force && key === loadedKey.value) return;
  loadedKey.value = key;
  loadCurrentTab();
}

watch(
  () => route.fullPath,
  () => reloadForRoute(),
);

// 权限变了（如角色被改）才强制重载；单纯激活不重复请求
const permissionSignature = computed(() => useUserStoreHook().permissions.join("|"));
watch(permissionSignature, () => reloadForRoute(true));

onMounted(() => reloadForRoute());
onActivated(() => reloadForRoute());
</script>

<style lang="scss" scoped>
.settings-page {
  overflow: hidden;
}

.settings-load-error {
  margin-bottom: 12px;
}

.settings-current {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.settings-current__desc {
  margin-left: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.settings-card {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 0 20px 16px;
    overflow: hidden;
  }
}

.settings-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  padding: 4px 0 8px;
  overflow: auto;
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.settings-alert {
  flex-shrink: 0;
}

// 分区 = 一张卡：标题放卡头，字段按「标签左 / 控件右」的表单栅格排，
// 帮助文案收到控件下一行并单行截断（长解释不占版式高度）
.settings-section {
  padding: 18px 20px 20px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--custom-radius);

  & + & {
    margin-top: var(--page-gap);
  }

  &__head {
    display: flex;
    gap: 16px;
    align-items: flex-start;
    justify-content: space-between;
    padding-bottom: 12px;
    margin-bottom: 14px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  &__title {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--el-text-color-primary);
  }

  &__desc {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: var(--el-text-color-secondary);
  }

  &__actions {
    display: flex;
    flex-shrink: 0;
    gap: 8px;
  }
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 32px;
}

.settings-field {
  display: grid;
  grid-template-areas: "label control" ". help";
  grid-template-columns: 128px minmax(0, 1fr);
  gap: 2px 12px;
  align-items: start;
  min-width: 0;
  padding: 5px 0;

  &--full {
    grid-column: 1 / -1;
  }

  &--switch {
    align-items: center;

    .settings-field__label {
      padding-top: 0;
    }
  }

  &__label {
    grid-area: label;
    padding-top: 7px;
    font-size: 13px;
    font-weight: 400;
    color: var(--el-text-color-regular);
    text-align: right;

    em {
      margin-right: 2px;
      font-style: normal;
      color: var(--el-text-color-secondary);
    }
  }

  &__required {
    margin-left: 2px;
    color: var(--el-color-danger);
  }

  &__help {
    grid-area: help;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }

  &__control {
    grid-area: control;
    min-width: 0;

    &.is-medium {
      max-width: 240px;
    }

    :deep(.el-select),
    :deep(.el-input) {
      width: 100%;
    }
  }
}
.color-field {
  display: flex;
  gap: 10px;
  align-items: center;

  &__text {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
}

.radius-field {
  display: flex;
  gap: 10px;
  align-items: center;
}

.hero-card {
  padding: 14px 16px 16px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);

  &__head {
    display: flex;
    gap: 10px;
    align-items: center;
    margin-bottom: 12px;
  }

  &__index {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    font-size: 12px;
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 50%;
  }

  &__name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    white-space: nowrap;
  }

  &__actions {
    display: flex;
    flex-shrink: 0;
    gap: 4px;
  }
}

.media-field {
  display: flex;
  gap: 12px;
  align-items: center;

  &__preview {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 96px;
    height: 54px;
    overflow: hidden;
    background: var(--el-fill-color);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__empty {
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }

  &__picker {
    display: flex;
    flex: 1 1 auto;
    gap: 8px;
    align-items: center;
    min-width: 0;
    height: 32px;
    padding: 0 12px;
    font-size: 13px;
    color: var(--el-text-color-regular);
    text-align: left;
    cursor: pointer;
    background: var(--el-fill-color-blank);
    border: 1px solid var(--el-border-color);
    border-radius: 4px;

    span {
      flex: 1 1 auto;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &:hover {
      border-color: var(--el-border-color-hover);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }
  }
}

.media-dialog {
  &__toolbar {
    display: flex;
    gap: 10px;
    align-items: center;
    margin-bottom: 12px;
  }

  &__progress {
    width: 140px;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    max-height: 420px;
    overflow: auto;
  }
}

.media-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px;
  overflow: hidden;
  cursor: pointer;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  &.is-selected {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 1px var(--el-color-primary) inset;
  }

  &__thumb {
    width: 100%;
    height: 88px;
    object-fit: cover;
    background: var(--el-fill-color);
    border-radius: 4px;
  }

  &__name {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }
}

.hidden-input {
  display: none;
}

@media (width <= 1100px) {
  .settings-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
.settings-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--custom-radius);

  &__brand {
    display: flex;
    gap: 12px;
    align-items: center;
    min-width: 0;
  }

  &__logo {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    overflow: hidden;
    font-size: 18px;
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: var(--custom-radius);

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  }

  &__text {
    min-width: 0;
  }

  &__name {
    font-size: 15px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__meta {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__sample {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;

    :deep(.el-button + .el-button) {
      margin-left: 0;
    }
  }
}

.settings-section + .settings-section {
  margin-top: var(--page-gap);
}

.settings-item {
  margin-bottom: 10px;

  :deep(.el-form-item__label) {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-regular);
  }

  &__help {
    width: 100%;
    margin-top: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }

  &.is-switch {
    :deep(.el-form-item__content) {
      min-height: 32px;
    }
  }
}

.color-field {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  align-items: center;
  width: 100%;

  &__hex {
    width: 120px;
  }

  &__swatches {
    display: flex;
    gap: 6px;
  }

  &__swatch {
    width: 20px;
    height: 20px;
    padding: 0;
    cursor: pointer;
    border: 1px solid var(--el-border-color);
    border-radius: 4px;
  }
}

.radius-field {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  align-items: center;
  width: 100%;

  :deep(.el-radio-group) {
    display: flex;
    flex-wrap: nowrap;
    gap: 6px;
  }

  :deep(.el-radio-button__inner) {
    padding: 8px 12px;
    font-size: 12px;
    border-left: 1px solid var(--el-border-color);
    border-radius: var(--custom-radius);
  }

  &__number {
    width: 88px;
  }

  &__preview {
    display: grid;
    place-items: center;
    width: 32px;
    height: 28px;
    font-size: 12px;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border: 1px solid var(--el-color-primary-light-7);
  }
}

.media-field {
  display: flex;
  gap: 10px;
  align-items: center;

  &__preview {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 72px;
    height: 44px;
    overflow: hidden;
    color: var(--el-text-color-placeholder);
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--el-border-radius-base);

    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__thumb {
    display: grid;
    flex: none;
    place-items: center;
    width: 64px;
    height: 44px;
    overflow: hidden;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-lighter);
    border: 1px dashed var(--el-border-color);

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__name {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    color: var(--el-text-color-regular);
    white-space: nowrap;
  }

  &__actions {
    display: flex;
    gap: 4px;

    :deep(.el-button + .el-button) {
      margin-left: 0;
    }
  }
}
/* 轮播/卡片折叠列表：头部一行概要（序号 + 缩略图 + 标题 + 操作），展开后才是表单 */
.hero-collapse {
  border-top: 0;

  :deep(.el-collapse-item__header) {
    height: auto;
    min-height: 56px;
    padding: 6px 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  :deep(.el-collapse-item__wrap) {
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  :deep(.el-collapse-item__content) {
    padding: 14px 0 18px;
  }

  :deep(.el-collapse-item:last-child .el-collapse-item__header),
  :deep(.el-collapse-item:last-child .el-collapse-item__wrap) {
    border-bottom: 0;
  }
}

.hero-item {
  display: flex;
  flex: 1;
  gap: 12px;
  align-items: center;
  min-width: 0;
  padding-right: 8px;

  &__index {
    display: grid;
    flex: none;
    place-items: center;
    width: 22px;
    height: 22px;
    font-size: 12px;
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border-radius: 50%;
  }

  &__thumb {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 56px;
    height: 34px;
    overflow: hidden;
    color: var(--el-text-color-placeholder);
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--el-border-radius-base);

    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
    font-weight: 500;
    color: var(--el-text-color-primary);
    white-space: nowrap;
  }

  &__sub {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }

  &__actions {
    display: flex;
    flex: none;
    gap: 2px;
    align-items: center;
    margin-left: auto;

    :deep(.el-button + .el-button) {
      margin-left: 0;
    }
  }
}
/* 轮播/卡片表格：行内只放摘要，编辑走右侧抽屉（对齐菜单管理） */
.hero-table {
  :deep(.el-table__cell) {
    padding: 8px 0;
  }

  // 行内操作用图标上移/下移 + 文字编辑/删除，保持单行
  :deep(.el-button) {
    margin-left: 0;
  }

  :deep(.cell) {
    white-space: nowrap;
  }
}

.hero-row {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;

  &__thumb {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 56px;
    height: 34px;
    overflow: hidden;
    color: var(--el-text-color-placeholder);
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: var(--el-border-radius-base);

    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__title {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
    color: var(--el-text-color-primary);
    white-space: nowrap;
  }

  &__sub {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }

  &__muted {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
}

.drawer-body {
  padding: 0 4px;
}

.drawer-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}
/* 轮播 / 特色卡片页签：一行计数 + 操作，下面直接是表格 */
.hero-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 10px;
  }
}

.hero-pane {
  &__bar {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  &__count {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  &__actions {
    display: flex;
    gap: 8px;

    :deep(.el-button + .el-button) {
      margin-left: 0;
    }
  }
}
/* 让轮播页与其他列表页一致：卡片撑满、表格占剩余高度，不留大片空白 */
.hero-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
  }
}

.hero-tabs {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;

  :deep(.el-tabs__content) {
    flex: 1 1 auto;
    min-height: 0;
  }

  :deep(.el-tab-pane) {
    height: 100%;
  }
}

.hero-pane {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;

  .hero-table {
    flex: 1 1 auto;
    min-height: 0;
  }
}

/* ===== 站点设置：左侧分组 + 右侧内容（对齐字典管理） ===== */
.settings-aside :deep(.page-aside__inner) {
  padding: 8px;
  overflow: auto;
}

.settings-nav__item {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 9px 10px;
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--el-border-radius-base);

  & + & {
    margin-top: 2px;
  }

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.is-active {
    background: var(--el-color-primary-light-9);
  }
}

.settings-nav__dot {
  flex: none;
  width: 6px;
  height: 6px;
  background: var(--el-text-color-placeholder);
  border-radius: 50%;
}

.settings-nav__item.is-active .settings-nav__dot {
  background: var(--el-color-success);
}

.settings-nav__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.settings-nav__title {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.settings-nav__item.is-active .settings-nav__title {
  font-weight: 600;
  color: var(--el-color-primary);
}

.settings-nav__sub {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.settings-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 14px 16px 16px;
  }
}

.settings-head {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.settings-head__left {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}

.settings-head__title {
  margin-right: 4px;
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

/* 非分栏页（自动化策略 / 日志归档 / 推荐与充值）：单列，普通卡片 */
.settings-single {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

/* 分区内：分组块 + 单列字段行（标签固定列宽、控件固定起始位置，宽窄一致） */
.settings-groups {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.settings-block {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--custom-radius);
  overflow: hidden;
}

.settings-block__title {
  padding: 10px 16px;
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-regular);
  background: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.settings-rows {
  padding: 2px 16px;
}

.settings-cell {
  min-width: 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);

  &:last-child {
    border-bottom: 0;
  }
}

.settings-cell .settings-item {
  display: flex;
  gap: 0;
  align-items: center;
  min-height: 48px;
  padding: 6px 0;
  margin: 0;

  :deep(.el-form-item__label) {
    flex: 0 0 150px;
    justify-content: flex-start;
    width: 150px;
    padding: 0 16px 0 0;
    margin: 0;
    overflow: hidden;
    font-size: 13px;
    font-weight: 400;
    line-height: 1.45;
    color: var(--el-text-color-regular);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  :deep(.el-form-item__content) {
    flex: 1 1 auto;
    justify-content: flex-start;
    min-width: 0;
    max-width: 560px;
    margin-left: 0;
    line-height: normal;
  }

  /* 文本类控件统一宽度：左边缘对齐，最宽 480，不再按字段忽宽忽窄 */
  :deep(.el-select),
  :deep(.el-input),
  :deep(.el-input-number),
  :deep(.el-date-editor) {
    width: 100%;
    max-width: 480px;
  }

  :deep(.el-switch) {
    margin-right: 0;
  }
}

/* 长路径/正文/图片/颜色/圆角：控件占右列剩余宽度，但起始位置与其它控件对齐 */
/* 长字段与短字段同宽，靠控件内部滚动/换行承载内容，视觉上保持一列对齐 */

.settings-cell.is-textarea .settings-item,
.settings-cell.is-image .settings-item,
.settings-cell.is-color .settings-item,
.settings-cell.is-radius .settings-item {
  align-items: flex-start;

  :deep(.el-form-item__label) {
    padding-top: 8px;
  }
}

.settings-cell.is-textarea .settings-item :deep(.el-form-item__content),
.settings-cell.is-image .settings-item :deep(.el-form-item__content),
.settings-cell.is-color .settings-item :deep(.el-form-item__content),
.settings-cell.is-radius .settings-item :deep(.el-form-item__content) {
  flex: 1 1 auto;
  min-width: 0;
}

.settings-cell.is-image .media-field__thumb {
  width: 40px;
  height: 40px;
}

.settings-cell.is-image .media-field__body {
  flex-direction: row;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.settings-cell.is-image .media-field__name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-cell.is-image .media-field__actions {
  flex: 0 0 auto;
}

/* 数字输入左对齐，和文本输入同一视线 */
.settings-cell.is-number :deep(.el-input__inner) {
  text-align: left;
}

.settings-cell.is-textarea .settings-item :deep(.el-textarea),
.settings-cell.is-textarea .settings-item :deep(.el-textarea__inner) {
  width: 100%;
  max-width: 720px;
}

/* 分区说明只留一行，超出省略，悬停看全文 */
/* 卡头里的标题/说明容器必须能收缩，否则 nowrap 的说明会把卡片撑出横向滚动条 */
.settings-section__head > div {
  flex: 1;
  min-width: 0;
}

.settings-section__desc {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 自动化策略：策略组列表 */
.automation-table {
  width: 100%;

  :deep(.el-table__row) {
    cursor: pointer;
  }
}

.automation-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.automation-cell__title {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.automation-cell__desc {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.automation-cell__summary {
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.automation-cell__empty {
  color: var(--el-text-color-placeholder);
}

/* 抽屉里的字段：标签在左、控件在右，与页面里的行式一致 */
.automation-field {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 4px 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);

  &:last-child {
    border-bottom: none;
  }
}

.automation-field__label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--el-text-color-regular);
}

.automation-field__control {
  display: flex;
  flex: none;
  align-items: center;
}
</style>
