<template>
  <div class="page-container notify-page">
    <el-card class="notify-card" shadow="never">
      <el-tabs class="notify-tabs" :model-value="activeTab" @tab-change="handleTabChange">
        <el-tab-pane label="通知总览" name="email" />
        <el-tab-pane label="短信模板" name="sms" />
        <el-tab-pane label="API 目录" name="api" />
      </el-tabs>

      <div v-if="activeTab !== 'api'" class="notify-body">
        <div v-if="activeTab === 'email'" class="notify-toolbar">
          <el-radio-group v-model="audience">
            <el-radio-button value="user">用户模板（{{ audienceCount.user }}）</el-radio-button>
            <el-radio-button value="admin">管理员模板（{{ audienceCount.admin }}）</el-radio-button>
          </el-radio-group>
        </div>

        <div class="notify-table">
          <el-table
            v-loading="loading"
            :data="visibleTemplates"
            row-key="code"
            border
            height="100%"
            @row-click="openTemplate"
          >
            <el-table-column label="模板信息" min-width="240">
              <template #default="scope">
                <div class="cell-main">
                  <span class="cell-main__text">
                    <span class="cell-main__title">{{ scope.row.name || "-" }}</span>
                    <span class="cell-main__sub">{{ scope.row.description || "-" }}</span>
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="编号 / 对象" min-width="180">
              <template #default="scope">
                <div class="tag-stack">
                  <el-tag size="small" type="primary" effect="light">{{ scope.row.code }}</el-tag>
                  <el-tag
                    v-if="activeTab === 'email'"
                    size="small"
                    :type="scope.row.audience === 'admin' ? 'warning' : 'success'"
                    effect="light"
                  >
                    {{ scope.row.audience === "admin" ? "管理员" : "用户" }}
                  </el-tag>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="当前主题" min-width="200">
              <template #default="scope">
                <span class="clamp-cell">
                  {{ activeTab === "email" ? fieldValue(scope.row.subject) : scope.row.preview }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="正文摘要" min-width="280">
              <template #default="scope">
                <span class="clamp-cell">{{ scope.row.preview }}</span>
              </template>
            </el-table-column>
            <el-table-column label="变量数" width="100" align="center">
              <template #default="scope">
                <el-tooltip v-if="scope.row.variables.length" placement="top">
                  <template #content>
                    <div class="var-tip">
                      <div v-for="name in scope.row.variables" :key="name">{{ name }}</div>
                      <div class="var-tip__hint">{{ VARIABLE_SYNTAX_HINT }}</div>
                    </div>
                  </template>
                  <span class="var-count">{{ scope.row.variables.length }}</span>
                </el-tooltip>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="模板类型" width="110" align="center">
              <template #default="scope">
                <el-tag size="small" :type="scope.row.channel === 'email' ? 'primary' : 'success'" effect="light">
                  {{ scope.row.channel === "email" ? "邮件" : "短信" }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="正文类型" width="110" align="center">
              <template #default="scope">
                <el-tag size="small" :type="scope.row.isHtml ? 'primary' : 'info'" effect="light">
                  {{ scope.row.isHtml ? "HTML" : "文本" }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="发送状态" width="140" align="center">
              <template #default="scope">
                <span @click.stop>
                  <el-switch
                    v-model="scope.row.enabled"
                    :loading="statusSavingKey === rowKey(scope.row)"
                    :disabled="!canManage"
                    active-text="启用"
                    inactive-text="停用"
                    inline-prompt
                    @change="(value: unknown) => updateEnabled(scope.row, value === true)"
                  />
                </span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right" align="center">
              <template #default="scope">
                <el-button link type="primary" @click.stop="openTestSend(scope.row)">测试发送</el-button>
                <el-button link type="primary" @click.stop="openTemplate(scope.row)">编辑</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <el-empty :description="emptyText" :image-size="90" />
            </template>
          </el-table>
        </div>
      </div>

      <div v-else v-loading="catalogLoading" class="api-layout">
        <el-card class="api-sidebar" shadow="never">
          <div class="api-stats">
            <div class="api-stats__item">
              <span>接口</span>
              <strong>{{ apiMeta.total || apiItems.length }}</strong>
            </div>
            <div class="api-stats__item">
              <span>模块</span>
              <strong>{{ apiMeta.moduleCount || apiModules.length }}</strong>
            </div>
            <div class="api-stats__item">
              <span>权限</span>
              <strong>{{ apiMeta.accessCounts?.permission || 0 }}</strong>
            </div>
            <div class="api-stats__item">
              <span>登录</span>
              <strong>{{ apiMeta.accessCounts?.auth || 0 }}</strong>
            </div>
          </div>
          <div class="api-modules">
            <button
              type="button"
              class="api-module"
              :class="{ 'is-active': selectedModule === 'all' }"
              @click="selectedModule = 'all'"
            >
              <span>全部接口</span>
              <strong>{{ apiItems.length }}</strong>
            </button>
            <button
              v-for="item in apiModules"
              :key="item.key"
              type="button"
              class="api-module"
              :class="{ 'is-active': selectedModule === item.key }"
              @click="selectedModule = item.key"
            >
              <span>{{ item.label }}</span>
              <strong>{{ item.count }}</strong>
            </button>
          </div>
        </el-card>

        <div class="api-main">
          <div class="api-head">
            <div class="api-meta">
              数据来源：{{ apiMeta.dataSource || "-" }}，生成时间：{{ apiMeta.generatedAt || "-" }}，基础地址：{{
                apiMeta.baseURL || "/api"
              }}
            </div>
            <el-button @click="resetApiFilters">重置筛选</el-button>
          </div>

          <div class="api-filters">
            <el-input
              v-model="apiFilters.keyword"
              placeholder="搜索路径、权限码、控制器或源码文件"
              clearable
              style="width: 320px"
            >
              <template #prefix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
            <el-select v-model="apiFilters.access" style="width: 150px">
              <el-option label="全部级别" value="all" />
              <el-option label="公开" value="public" />
              <el-option label="仅登录" value="auth" />
              <el-option label="登录 + 权限" value="permission" />
            </el-select>
            <el-select v-model="apiFilters.method" style="width: 130px">
              <el-option label="全部方法" value="all" />
              <el-option v-for="item in methodOptions" :key="item" :label="item" :value="item" />
            </el-select>
            <el-select v-model="apiFilters.source" style="width: 170px">
              <el-option label="全部来源" value="all" />
              <el-option label="管理端前端" value="frontend-admin-v3" />
              <el-option label="官网/用户入口" value="frontend-user-v3-www" />
              <el-option label="用户控制台" value="frontend-user-v4-console" />
              <el-option label="未发现前端调用" value="untracked" />
            </el-select>
            <span class="api-count">显示 {{ filteredApiItems.length }} / {{ apiItems.length }} 条</span>
          </div>

          <div class="api-table">
            <el-table :data="filteredApiItems" row-key="id" border height="100%">
              <el-table-column label="所属分类" min-width="220">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ scope.row.scopeLabel }} / {{ scope.row.moduleLabel }}</span>
                      <span class="cell-main__sub">{{ scope.row.module }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="方法" width="100" align="center">
                <template #default="scope">
                  <el-tag size="small" :type="methodTagType(scope.row.method)" effect="light">
                    {{ scope.row.method }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="路径" min-width="320">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ scope.row.callPath }}</span>
                      <span class="cell-main__sub">{{ scope.row.backendPath }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="访问控制" min-width="210">
                <template #default="scope">
                  <div class="tag-stack">
                    <el-tag size="small" :type="accessTagType(scope.row.access)" effect="light">
                      {{ scope.row.accessLabel }}
                    </el-tag>
                    <el-tag v-if="scope.row.permission" size="small" type="info" effect="light">
                      {{ scope.row.permission }}
                    </el-tag>
                    <span v-else class="cell-sub">无需额外权限码</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="前端来源" min-width="170">
                <template #default="scope">
                  <div class="tag-stack">
                    <el-tag
                      v-for="label in scope.row.sourceAppLabels"
                      :key="label"
                      size="small"
                      type="info"
                      effect="light"
                    >
                      {{ label }}
                    </el-tag>
                    <span v-if="!scope.row.sourceAppLabels.length" class="cell-sub">未发现前端调用</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="控制器方法" min-width="220">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ scope.row.handler || "-" }}</span>
                      <span class="cell-main__sub">{{ scope.row.sourceFiles.length }} 个源码命中</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="90" fixed="right" align="center">
                <template #default="scope">
                  <el-button link type="primary" @click="copyPath(scope.row.backendPath)">复制</el-button>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty description="没有符合条件的接口" :image-size="90" />
              </template>
            </el-table>
          </div>
        </div>
      </div>
    </el-card>

    <el-dialog v-model="testSendVisible" :title="testSendTitle" width="560px" destroy-on-close>
      <div v-if="testSendTemplate" class="test-dialog">
        <div class="test-dialog__target">
          <strong>{{ testSendTemplate.name }}</strong>
          <span>{{ testSendTemplate.channel === "sms" ? "短信模板" : "邮件模板" }} · {{ testSendTemplate.code }}</span>
        </div>

        <div class="test-dialog__field">
          <span class="test-dialog__label">{{ testSendTemplate.channel === "sms" ? "接收手机号" : "接收邮箱地址" }}</span>
          <el-input
            v-model="testSendRecipient"
            :placeholder="testSendPlaceholder"
            clearable
            :type="testSendTemplate.channel === 'sms' ? 'tel' : 'text'"
            @input="testSendResult = null"
          />
        </div>

        <div
          v-if="testSendResult"
          class="test-dialog__feedback"
          :class="`is-${testSendResult.status || 'failed'}`"
        >
          <strong>{{ testSendSummary }}</strong>
          <span>成功 {{ testSendResult.success_count || 0 }} 条，失败 {{ testSendResult.failed_count || 0 }} 条</span>
        </div>

        <div v-if="testSendResult?.results?.length" class="test-dialog__results">
          <div v-for="(item, index) in testSendResult.results" :key="`${item.recipient}-${index}`" class="test-result">
            <span class="test-result__recipient">{{ item.recipient }}</span>
            <StatusTag :status="item.status" :map="NOTIFY_STATUS_MAP" />
            <span v-if="item.error" class="test-result__error">{{ item.error }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="testSendVisible = false">取消</el-button>
        <el-button type="primary" :loading="testSending" @click="submitTestSend">确认发送</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Search } from "@element-plus/icons-vue";
import { computed, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import {
  notificationApi,
  resolveTemplateSettingKeys,
  type NotificationTemplateItem,
  type NotificationTemplateTestSendResult,
} from "@/api/notifications";
import { SettingsPermissions } from "@/api/settings";
import { NOTIFY_STATUS_MAP } from "@/shared/statusConfig";
import { fieldValue } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

type NotifyTab = "email" | "sms" | "api";
type Audience = "user" | "admin";

interface TemplateRow extends NotificationTemplateItem {
  subject: string;
  preview: string;
  isHtml: boolean;
  enabled: boolean;
  variables: string[];
}

interface ApiCatalogItem {
  id: string;
  scope: string;
  scopeLabel: string;
  module: string;
  moduleLabel: string;
  method: string;
  callPath: string;
  backendPath: string;
  access: string;
  accessLabel: string;
  permission?: string;
  handler?: string;
  sourceApps: string[];
  sourceAppLabels: string[];
  sourceFiles: string[];
}

interface ApiCatalogMeta {
  total?: number;
  moduleCount?: number;
  dataSource?: string;
  generatedAt?: string;
  baseURL?: string;
  accessCounts?: Record<string, number>;
}

/** 列表里变量列的说明：点开 tooltip 既能看到变量名，也能看到写法约定 */
const VARIABLE_SYNTAX_HINT =
  "变量写成双层大括号包住变量名；条件块写成 {{#变量}}…{{/变量}}，变量为空时整块消失。";

const route = useRoute();
const router = useRouter();

const activeTab = ref<NotifyTab>(resolveTab());
const audience = ref<Audience>(normalizeAudience(route.query.audience) || "user");
const loading = ref(false);
const templates = ref<TemplateRow[]>([]);
const statusSavingKey = ref("");
const canManage = computed(() => hasPerm(SettingsPermissions.MANAGE));

const testSendVisible = ref(false);
const testSending = ref(false);
const testSendRecipient = ref("");
const testSendTemplate = ref<TemplateRow | null>(null);
const testSendResult = ref<NotificationTemplateTestSendResult | null>(null);

const catalogLoading = ref(false);
const catalogLoaded = ref(false);
const apiItems = ref<ApiCatalogItem[]>([]);
const apiMeta = ref<ApiCatalogMeta>({});
const selectedModule = ref("all");
const apiFilters = reactive({ keyword: "", access: "all", method: "all", source: "all" });

const audienceCount = computed(() => ({
  user: templates.value.filter((item) => item.audience !== "admin").length,
  admin: templates.value.filter((item) => item.audience === "admin").length,
}));
const visibleTemplates = computed(() =>
  activeTab.value === "email" ? templates.value.filter((item) => (item.audience === "admin") === (audience.value === "admin")) : templates.value,
);
const emptyText = computed(() => (activeTab.value === "sms" ? "没有短信模板" : "没有邮件模板"));
const testSendTitle = computed(() =>
  testSendTemplate.value?.channel === "sms" ? "测试发送短信" : "测试发送邮件",
);
const testSendPlaceholder = computed(() =>
  testSendTemplate.value?.channel === "sms" ? "接收手机号，例如：13900001234" : "接收邮箱，例如：tester@example.com",
);
const testSendSummary = computed(() => {
  const status = testSendResult.value?.status;
  if (status === "success") return "测试发送成功";
  if (status === "partial_failed") return "测试发送部分失败";
  return "测试发送失败";
});
const apiModules = computed(() => {
  const map = new Map<string, { key: string; label: string; count: number }>();
  apiItems.value.forEach((item) => {
    const key = `${item.scope}:${item.module}`;
    const current = map.get(key) || { key, label: `${item.scopeLabel} / ${item.moduleLabel}`, count: 0 };
    current.count += 1;
    map.set(key, current);
  });
  return Array.from(map.values()).sort((left, right) => right.count - left.count);
});
const methodOptions = computed(() => Array.from(new Set(apiItems.value.map((item) => item.method))).sort());
const filteredApiItems = computed(() => {
  const keyword = apiFilters.keyword.trim().toLowerCase();
  return apiItems.value.filter((item) => {
    if (selectedModule.value !== "all" && `${item.scope}:${item.module}` !== selectedModule.value) return false;
    if (apiFilters.access !== "all" && item.access !== apiFilters.access) return false;
    if (apiFilters.method !== "all" && item.method !== apiFilters.method) return false;
    if (apiFilters.source === "untracked" && item.sourceApps.length > 0) return false;
    if (
      apiFilters.source !== "all" &&
      apiFilters.source !== "untracked" &&
      !item.sourceApps.includes(apiFilters.source)
    ) {
      return false;
    }
    if (!keyword) return true;
    return [
      item.scopeLabel,
      item.moduleLabel,
      item.method,
      item.callPath,
      item.backendPath,
      item.accessLabel,
      item.permission,
      item.handler,
      ...item.sourceAppLabels,
      ...item.sourceFiles,
    ]
      .join(" ")
      .toLowerCase()
      .includes(keyword);
  });
});

/** v4 路由没有 notificationTab 元信息（见 routes.ts），tab 由路径后缀决定 */
function resolveTab(): NotifyTab {
  const path = String(route.path || "");
  if (path.endsWith("/notifications/sms-templates")) return "sms";
  if (path.endsWith("/notifications/api-directory")) return "api";
  return "email";
}

function normalizeAudience(value: unknown): Audience | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "admin" || raw === "user" ? raw : null;
}

function tabPath(tab: NotifyTab): string {
  if (tab === "sms") return "/admin/system/notifications/sms-templates";
  if (tab === "api") return "/admin/system/notifications/api-directory";
  return "/admin/system/notifications";
}

function handleTabChange(name: string | number): void {
  const next = String(name) as NotifyTab;
  if (next === activeTab.value) return;
  // 每个 tab 在路由表里都有独立记录（菜单可见性按权限），切换走 path 才能让菜单高亮跟着走
  void router.push({ path: tabPath(next), query: next === "email" ? { audience: audience.value } : {} });
}

function rowKey(row: Record<string, unknown>): string {
  return `${String(row.channel)}:${String(row.code)}`;
}

function stripHtml(value: string): string {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true;
  return ["1", "true", "on", "yes"].includes(String(value ?? "").trim().toLowerCase());
}

async function loadTemplates(): Promise<void> {
  loading.value = true;
  try {
    const channel = activeTab.value === "sms" ? "sms" : "email";
    // 模板的正文/主题/开关保存在 notification_templates 表里（保存时后端把设置键搬进表），
    // 目录接口返回的就是当前生效值，不需要再去 settings 分组叠加
    const response = await notificationApi.templates(channel);
    templates.value = (response.list || []).map((template) => {
      const content = String(template.content || "");
      const preview = stripHtml(content);
      return {
        ...template,
        subject: String(template.subject || ""),
        preview: preview ? (preview.length > 88 ? `${preview.slice(0, 88)}...` : preview) : "-",
        isHtml: /<[a-z][a-z0-9]*(?:\s|>)/i.test(content.trim()),
        enabled: toBoolean(template.is_enabled ?? true),
        variables: template.variables || [],
      };
    });
  } catch {
    templates.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadCatalog(): Promise<void> {
  if (catalogLoaded.value || catalogLoading.value) return;
  catalogLoading.value = true;
  try {
    // 目录是构建期生成的 JSON（468 条），按需加载，避免把 400KB 数据塞进首屏
    const module = await import("@/data/apiCatalog.generated.json?raw");
    const parsed = JSON.parse(module.default) as { meta?: ApiCatalogMeta; items?: ApiCatalogItem[] };
    apiMeta.value = parsed.meta || {};
    apiItems.value = (parsed.items || []).map((item) => ({
      ...item,
      sourceApps: item.sourceApps || [],
      sourceAppLabels: item.sourceAppLabels || [],
      sourceFiles: item.sourceFiles || [],
    }));
    catalogLoaded.value = true;
  } catch {
    apiItems.value = [];
  } finally {
    catalogLoading.value = false;
  }
}

function openTemplate(row: Record<string, unknown>): void {
  const template = row as unknown as TemplateRow;
  if (!template.code) return;
  const channel = template.channel === "sms" ? "sms" : "email";
  const nextAudience = channel === "email" ? audience.value : "user";
  void router.push({
    path: `/admin/system/notifications/${channel}-templates/${template.code}`,
    query: { audience: nextAudience },
  });
}

function openTestSend(row: Record<string, unknown>): void {
  testSendTemplate.value = row as unknown as TemplateRow;
  testSendRecipient.value = "";
  testSendResult.value = null;
  testSendVisible.value = true;
}

async function updateEnabled(target: Record<string, unknown>, enabled: boolean): Promise<void> {
  const row = target as unknown as TemplateRow;
  const previous = !enabled;
  const key = rowKey(target);
  statusSavingKey.value = key;
  try {
    // 只提交开关这一个键：脏写整组 notification 会把其他模板的正文一并覆盖成默认值
    const keys = resolveTemplateSettingKeys(row);
    await notificationApi.saveTemplate({ [keys.enabled]: enabled ? 1 : 0 });
    ElMessage.success(enabled ? "模板已启用" : "模板已停用");
  } catch {
    row.enabled = previous;
  } finally {
    if (statusSavingKey.value === key) statusSavingKey.value = "";
  }
}

async function submitTestSend(): Promise<void> {
  const template = testSendTemplate.value;
  if (!template) return;

  const recipient = normalizeRecipient(testSendRecipient.value, template.channel);
  if (!recipient) {
    ElMessage.warning(template.channel === "sms" ? "请输入接收手机号" : "请输入接收邮箱地址");
    return;
  }

  testSending.value = true;
  try {
    const result = await notificationApi.testSend({
      channel: template.channel,
      code: template.code,
      recipient,
    });
    testSendResult.value = result;
    if (Number(result.failed_count || 0) > 0) {
      ElMessage.warning(result.status === "partial_failed" ? "测试发送部分失败" : "测试发送失败");
    } else {
      ElMessage.success("测试发送成功");
    }
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    testSending.value = false;
  }
}

function normalizeRecipient(value: string, channel: string): string {
  const recipient = value.trim();
  return channel === "sms" ? recipient.replace(/[\s-]+/g, "") : recipient;
}

function resetApiFilters(): void {
  selectedModule.value = "all";
  apiFilters.keyword = "";
  apiFilters.access = "all";
  apiFilters.method = "all";
  apiFilters.source = "all";
}

async function copyPath(path: string): Promise<void> {
  try {
    await navigator.clipboard?.writeText(path);
    ElMessage.success("接口路径已复制");
  } catch {
    ElMessage.error("复制失败，请手动复制");
  }
}

function methodTagType(method: string): "primary" | "success" | "warning" | "danger" | "info" {
  if (method === "GET") return "primary";
  if (method === "POST") return "success";
  if (method === "PUT") return "warning";
  if (method === "DELETE") return "danger";
  return "info";
}

function accessTagType(access: string): "warning" | "success" | "info" {
  if (access === "permission") return "warning";
  if (access === "auth") return "success";
  return "info";
}

watch(
  () => [route.path, route.query.audience],
  () => {
    const next = resolveTab();
    const queryAudience = normalizeAudience(route.query.audience);
    if (queryAudience) audience.value = queryAudience;
    if (next === activeTab.value) return;
    activeTab.value = next;
    if (next === "api") void loadCatalog();
    else void loadTemplates();
  },
);

watch(audience, (value) => {
  // 受众筛选落 query：从模板详情页返回时能回到同一个分组
  if (activeTab.value !== "email" || route.query.audience === value) return;
  void router.replace({ path: route.path, query: { ...route.query, audience: value } });
});

watch(
  () => activeTab.value === "api",
  (isApi) => {
    if (isApi) void loadCatalog();
  },
);

if (activeTab.value === "api") void loadCatalog();
else void loadTemplates();
</script>

<style lang="scss" scoped>
.notify-page {
  overflow: hidden;
}

.notify-card {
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

.notify-tabs {
  flex-shrink: 0;

  :deep(.el-tabs__header) {
    margin-bottom: 0;
  }
}

.notify-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  padding-top: 12px;
}

.notify-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-end;
  padding-bottom: 12px;
}

.notify-table {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.var-count {
  cursor: help;
  border-bottom: 1px dashed var(--el-border-color);
}

.var-tip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-width: 260px;
  font-size: 12px;

  &__hint {
    margin-top: 4px;
    color: var(--el-text-color-secondary);
  }
}

.clamp-cell {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.tag-stack {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.api-layout {
  display: flex;
  flex: 1 1 auto;
  gap: 16px;
  min-height: 0;
  padding-top: 12px;
  overflow: hidden;
}

.api-sidebar {
  display: flex;
  flex: 0 0 232px;
  flex-direction: column;
  min-height: 0;

  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 12px;
    overflow: hidden;
  }
}

.api-stats {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);

  &__item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    background: var(--el-fill-color-lighter);
    border-radius: 6px;

    span {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    strong {
      font-size: 16px;
      color: var(--el-text-color-primary);
    }
  }
}

.api-modules {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  padding-top: 10px;
  overflow: auto;
}

.api-module {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-weight: 500;
    color: var(--el-text-color-secondary);
  }

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.is-active {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);

    strong {
      color: var(--el-color-primary);
    }
  }
}

.api-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  min-height: 0;
}

.api-head {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.api-meta {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.api-filters {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.api-count {
  margin-left: auto;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.api-table {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.test-dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;

  &__target {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 6px;

    span {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-regular);
  }

  &__feedback {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    font-size: 12px;
    border-radius: 6px;

    strong {
      font-size: 13px;
    }

    &.is-success {
      color: var(--el-color-success);
      background: var(--el-color-success-light-9);
    }

    &.is-partial_failed,
    &.is-failed {
      color: var(--el-color-danger);
      background: var(--el-color-danger-light-9);
    }
  }

  &__results {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
}

.test-result {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;

  &__recipient {
    min-width: 160px;
    color: var(--el-text-color-regular);
  }

  &__error {
    color: var(--el-color-danger);
  }
}
</style>
