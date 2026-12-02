<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <el-scrollbar v-loading="pageLoading" class="edit-scroll">
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="edit-form">
          <div class="edit-layout">
            <!-- 左栏：标题 + 正文（WordPress 式主编辑区） -->
            <div class="edit-main">
              <section class="edit-block">
                <div class="edit-rows edit-rows--flush">
                  <el-form-item prop="title" class="edit-title-item">
                    <el-input
                      v-model="form.title"
                      size="large"
                      maxlength="200"
                      show-word-limit
                      :placeholder="`请输入${articleLabel}标题`"
                    />
                  </el-form-item>
                </div>
              </section>

              <section class="edit-block">
                <h3 class="edit-block__title">正文内容</h3>
                <div class="edit-rows edit-rows--flush">
                  <el-form-item prop="content" class="edit-content-item">
                    <MarkdownEditor v-model="form.content" :maxlength="30000" height="720px" />
                  </el-form-item>
                </div>
              </section>
            </div>

            <!-- 右栏：发布 / 分类 / 封面 / 摘要 / 备注 -->
            <aside class="edit-aside">
              <section class="edit-block">
                <h3 class="edit-block__title">发布</h3>
                <div class="edit-rows edit-rows--aside">
                  <el-form-item label="别名" prop="slug">
                    <el-input v-model="form.slug" maxlength="220" placeholder="留空自动生成" />
                  </el-form-item>
                  <el-form-item label="状态" prop="status">
                    <el-select v-model="form.status" placeholder="请选择状态">
                      <el-option
                        v-for="item in statusOptions"
                        :key="item.value"
                        :label="item.label"
                        :value="item.value"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item label="发布时间" prop="publish_at">
                    <el-date-picker
                      v-model="form.publish_at"
                      type="datetime"
                      value-format="YYYY-MM-DD HH:mm:ss"
                      placeholder="选择时间"
                      clearable
                    />
                  </el-form-item>
                  <el-form-item label="排序值" prop="sort_order">
                    <el-input-number v-model="form.sort_order" :min="0" :max="999999" />
                  </el-form-item>
                  <el-form-item label="置顶" prop="is_pinned" class="edit-inline-item">
                    <el-switch
                      v-model="form.is_pinned"
                      :active-value="1"
                      :inactive-value="0"
                      @change="handlePinnedChange"
                    />
                  </el-form-item>
                  <el-form-item label="推荐" prop="is_recommended" class="edit-inline-item">
                    <el-switch
                      v-model="form.is_recommended"
                      :active-value="1"
                      :inactive-value="0"
                      @change="handleRecommendedChange"
                    />
                  </el-form-item>
                  <el-form-item
                    v-if="isEditing && contentType === 'notice'"
                    label="要求重新查看"
                    prop="require_reread"
                    class="edit-inline-item"
                  >
                    <el-switch v-model="form.require_reread" />
                  </el-form-item>
                  <el-form-item label="操作人" prop="operator">
                    <el-input v-model="form.operator" maxlength="50" placeholder="例如：admin#1" />
                  </el-form-item>
                </div>
              </section>

              <section class="edit-block">
                <h3 class="edit-block__title">分类</h3>
                <div class="edit-rows edit-rows--aside">
                  <el-form-item label="所属分类" prop="category_id">
                    <el-select v-model="form.category_id" filterable placeholder="请选择分类">
                      <el-option
                        v-for="item in categories"
                        :key="item.id"
                        :label="String(item.name || '-')"
                        :value="item.id"
                      />
                    </el-select>
                  </el-form-item>
                </div>
              </section>

              <section class="edit-block">
                <h3 class="edit-block__title">封面</h3>
                <div class="edit-rows edit-rows--aside">
                  <el-form-item prop="cover_image">
                    <div class="cover-picker">
                      <video
                        v-if="form.cover_image && coverIsVideo"
                        class="cover-picker__preview"
                        :src="form.cover_image"
                        muted
                        preload="metadata"
                      ></video>
                      <img
                        v-else-if="form.cover_image"
                        class="cover-picker__preview"
                        :src="form.cover_image"
                        alt="封面"
                      />
                      <div v-else class="cover-picker__preview cover-picker__preview--empty">
                        <el-icon><Picture /></el-icon>
                      </div>
                      <div class="cover-picker__body">
                        <span class="cover-picker__name">{{ coverName }}</span>
                      </div>
                    </div>
                    <el-button class="cover-picker__action" @click="openCoverDrawer">
                      选择封面
                    </el-button>
                  </el-form-item>
                </div>
              </section>

              <section class="edit-block">
                <h3 class="edit-block__title">摘要与关键词</h3>
                <div class="edit-rows edit-rows--aside">
                  <el-form-item label="摘要" prop="summary">
                    <el-input
                      v-model="form.summary"
                      type="textarea"
                      :autosize="{ minRows: 3, maxRows: 6 }"
                      maxlength="500"
                      show-word-limit
                      placeholder="用于列表与搜索结果"
                    />
                  </el-form-item>
                  <el-form-item label="关键词" prop="keywords">
                    <el-input v-model="form.keywords" maxlength="255" placeholder="逗号分隔" />
                  </el-form-item>
                </div>
              </section>

              <section class="edit-block">
                <h3 class="edit-block__title">备注</h3>
                <div class="edit-rows edit-rows--aside">
                  <el-form-item label="内部备注" prop="remark">
                    <el-input
                      v-model="form.remark"
                      type="textarea"
                      :autosize="{ minRows: 2, maxRows: 4 }"
                      maxlength="255"
                      show-word-limit
                      placeholder="不对外展示"
                    />
                  </el-form-item>
                </div>
              </section>
            </aside>
          </div>
        </el-form>
      </el-scrollbar>

      <div class="edit-actions">
        <el-button link type="primary" class="edit-actions__back" @click="goBack">
          <el-icon><ArrowLeft /></el-icon>
          返回列表
        </el-button>
        <el-button @click="goBack">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">
          保存{{ articleLabel }}
        </el-button>
      </div>
    </el-card>

    <el-drawer v-model="coverDrawerVisible" title="选择封面" size="640px">
      <div class="cover-drawer-toolbar">
        <el-select
          v-model="coverMediaType"
          clearable
          placeholder="全部类型"
          style="width: 140px"
          @change="loadCoverMediaList"
        >
          <el-option label="图片" value="image" />
          <el-option label="视频" value="video" />
        </el-select>
        <div class="cover-drawer-toolbar__actions">
          <el-button :loading="coverMediaLoading" @click="loadCoverMediaList">刷新</el-button>
          <el-button type="primary" @click="triggerCoverUpload">上传文件</el-button>
        </div>
      </div>
      <div v-loading="coverMediaLoading" class="cover-drawer-grid">
        <div
          v-for="item in coverMediaList"
          :key="item.url"
          class="cover-drawer-card"
          :class="{ 'is-selected': form.cover_image === item.url }"
          @click="selectCover(item.url)"
        >
          <video
            v-if="item.isVideo"
            class="cover-drawer-card__img"
            :src="item.url"
            muted
            preload="metadata"
          ></video>
          <img v-else class="cover-drawer-card__img" :src="item.url" alt="" />
          <span class="cover-drawer-card__name">{{ item.filename }}</span>
        </div>
        <el-empty
          v-if="!coverMediaLoading && !coverMediaList.length"
          description="没有可用的媒体文件"
        />
      </div>
      <input
        ref="coverInputRef"
        type="file"
        accept="image/*,video/*"
        class="cover-upload-input"
        @change="handleCoverUpload"
      />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, Picture } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useRoute, useRouter } from "vue-router";
import {
  contentApi,
  mediaApi,
  type ContentArticlePayload,
  type ContentArticleRecord,
  type ContentCategoryRecord,
  type MediaFileRecord,
} from "@/api/content";

interface CoverMediaItem {
  url: string;
  filename: string;
  isVideo: boolean;
}

interface ArticleForm {
  id: number | string | null;
  title: string;
  category_id: number | string | null;
  slug: string;
  summary: string;
  content: string;
  keywords: string;
  status: number;
  is_pinned: number;
  is_recommended: number;
  cover_image: string;
  sort_order: number;
  publish_at: string;
  operator: string;
  remark: string;
  require_reread: boolean;
}

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".ogg", ".mov", ".m4v"];

function isMediaVideo(row: MediaFileRecord): boolean {
  return (
    String(row.type || "").toLowerCase() === "video" ||
    String(row.mime_type || "").startsWith("video/")
  );
}

function isUrlVideo(url: string): boolean {
  const lower = url.toLowerCase();
  return VIDEO_EXTENSIONS.some((extension) => lower.endsWith(extension));
}

function lastSegment(value: string): string {
  return value.split("/").pop() || value;
}

const route = useRoute();
const router = useRouter();

const formRef = ref<FormInstance>();
const pageLoading = ref(false);
const saving = ref(false);

const contentType = computed<"notice" | "help">(() =>
  route.path.startsWith("/admin/content/help") ? "help" : "notice",
);
const articleLabel = computed(() => (contentType.value === "help" ? "帮助文章" : "公告"));
const articleId = computed(() => {
  const id = route.params.id;
  return Array.isArray(id) ? id[0] : id;
});
const isEditing = computed(() => Boolean(form.id));
const pageTitle = computed(() => `${isEditing.value ? "编辑" : "新增"}${articleLabel.value}`);

const statusOptions = [
  { label: "草稿", value: 0 },
  { label: "已发布", value: 1 },
  { label: "已下线", value: 2 },
];

const categories = ref<ContentCategoryRecord[]>([]);

function createDefault(): ArticleForm {
  return {
    id: null,
    title: "",
    category_id: null,
    slug: "",
    summary: "",
    content: "",
    keywords: "",
    status: 1,
    is_pinned: 0,
    is_recommended: 0,
    cover_image: "",
    sort_order: 0,
    publish_at: "",
    operator: "",
    remark: "",
    require_reread: false,
  };
}

const form = reactive<ArticleForm>(createDefault());

const rules: FormRules = {
  title: [{ required: true, message: "请输入标题", trigger: "blur" }],
  category_id: [{ required: true, type: "number", message: "请选择分类", trigger: "change" }],
  status: [{ required: true, type: "number", message: "请选择状态", trigger: "change" }],
  content: [{ required: true, message: "请输入正文", trigger: "blur" }],
};

const coverIsVideo = computed(() => isUrlVideo(form.cover_image));
const coverName = computed(() => (form.cover_image ? lastSegment(form.cover_image) : "未选择封面"));

function goBack(): void {
  router.push(contentType.value === "help" ? "/admin/content/help" : "/admin/content/notices");
}

// 后端校验置顶与推荐不能同时为 1，这里选一个就把另一个关掉，避免提交后报错
function handlePinnedChange(value: string | number | boolean): void {
  if (Number(value) === 1 && Number(form.is_recommended) === 1) form.is_recommended = 0;
}

function handleRecommendedChange(value: string | number | boolean): void {
  if (Number(value) === 1 && Number(form.is_pinned) === 1) form.is_pinned = 0;
}

function fillForm(row: ContentArticleRecord): void {
  Object.assign(form, {
    id: row.id,
    title: String(row.title || ""),
    category_id: row.category_id ?? row.content_category?.id ?? null,
    slug: String(row.slug || ""),
    summary: String(row.summary || ""),
    content: String(row.content || ""),
    keywords: String(row.keywords || ""),
    status: Number(row.status ?? 1),
    is_pinned: Number(row.is_pinned || 0),
    is_recommended: Number(row.is_recommended || 0),
    cover_image: String(row.cover_image || ""),
    sort_order: Number(row.sort_order || 0),
    publish_at: String(row.publish_at || ""),
    operator: String(row.operator || ""),
    remark: String(row.remark || ""),
    require_reread: false,
  });
}

function buildPayload(): ContentArticlePayload | null {
  if (form.category_id === null || form.category_id === "") {
    ElMessage.warning("请选择分类");
    return null;
  }
  return {
    content_type: contentType.value,
    category_id: form.category_id,
    title: form.title.trim(),
    slug: form.slug.trim() || null,
    summary: form.summary.trim() || null,
    content: form.content,
    keywords: form.keywords.trim() || null,
    status: Number(form.status),
    is_pinned: Number(form.is_pinned),
    is_recommended: Number(form.is_recommended),
    cover_image: form.cover_image.trim() || null,
    sort_order: Number(form.sort_order || 0),
    publish_at: form.publish_at ? form.publish_at.trim() || null : null,
    operator: form.operator.trim() || null,
    remark: form.remark.trim() || null,
    require_reread: form.require_reread,
  };
}

async function submit(): Promise<void> {
  const valid = await formRef.value?.validate().catch(() => false);
  if (valid !== true) return;

  const payload = buildPayload();
  if (!payload) return;

  saving.value = true;
  try {
    if (form.id) {
      await contentApi.articles.update(form.id, payload);
      ElMessage.success(`${articleLabel.value}已更新`);
    } else {
      await contentApi.articles.create(payload);
      ElMessage.success(`${articleLabel.value}已创建`);
    }
    goBack();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

// ── 封面：媒体库抽屉 ────────────────────────────────────────
const coverDrawerVisible = ref(false);
const coverMediaLoading = ref(false);
const coverMediaList = ref<CoverMediaItem[]>([]);
const coverMediaType = ref("");
const coverInputRef = ref<HTMLInputElement>();

function openCoverDrawer(): void {
  coverDrawerVisible.value = true;
  void loadCoverMediaList();
}

async function loadCoverMediaList(): Promise<void> {
  coverMediaLoading.value = true;
  try {
    const result = await mediaApi.list({
      type: coverMediaType.value || undefined,
      page_size: 100,
    });
    coverMediaList.value = (result?.list || [])
      .map((item) => ({
        url: String(item.url || ""),
        filename: lastSegment(String(item.filename || "")),
        isVideo: isMediaVideo(item),
      }))
      .filter((item) => item.url);
  } catch {
    coverMediaList.value = [];
  } finally {
    coverMediaLoading.value = false;
  }
}

function selectCover(url: string): void {
  // 再点一次已选中的封面视为取消，省掉单独的「清除」按钮
  form.cover_image = form.cover_image === url ? "" : url;
  coverDrawerVisible.value = false;
}

function triggerCoverUpload(): void {
  if (coverInputRef.value) {
    coverInputRef.value.value = "";
    coverInputRef.value.click();
  }
}

async function handleCoverUpload(event: Event): Promise<void> {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;

  const data = new FormData();
  data.append("file", file);
  data.append("group", "content");

  try {
    const response = await mediaApi.upload(data);
    const url = String(response?.url || "");
    form.cover_image = url;
    if (url) {
      coverMediaList.value.unshift({
        url,
        filename: lastSegment(String(response?.filename || "")) || file.name,
        isVideo: isMediaVideo(response || {}),
      });
    }
    ElMessage.success("封面上传成功");
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function loadCategories(): Promise<void> {
  try {
    const result = await contentApi.categories.list(contentType.value);
    categories.value = Array.isArray(result?.list) ? result.list : [];
  } catch {
    categories.value = [];
  }
}

onMounted(async () => {
  pageLoading.value = true;
  try {
    await loadCategories();
    if (articleId.value) {
      const detail = await contentApi.articles.detail(articleId.value);
      fillForm(detail || {});
    } else if (categories.value.length) {
      // 新建时默认落到第一个分类：后端 category_id 必填，避免一进页面就是空选项
      form.category_id = categories.value[0]?.id ?? null;
    }
  } catch {
    // 详情失败由请求层提示，页面保留空表单
  } finally {
    pageLoading.value = false;
  }
});
</script>

<style lang="scss" scoped>
.page-content :deep(.el-card__body) {
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.edit-scroll {
  min-height: 0;
}

.edit-form {
  padding-right: 8px;
}

/* WordPress 式两栏：左主编辑区，右固定侧栏 */
.edit-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: start;
}

.edit-main,
.edit-aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.edit-block {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--custom-radius);
  overflow: hidden;
}

.edit-block__title {
  padding: 10px 16px;
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-regular);
  background: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.edit-rows--flush {
  padding: 14px 16px;
}

.edit-rows--aside {
  padding: 2px 16px 6px;
}

/* 左栏标题：去掉标签，用大号输入框（WordPress 观感） */
.edit-title-item {
  margin-bottom: 6px !important;
}

.edit-title-item :deep(.el-input__inner) {
  height: 46px;
  font-size: 18px;
  font-weight: 600;
}

.edit-slug-item {
  margin-bottom: 0 !important;
}

.edit-content-item {
  margin-bottom: 0 !important;
}

.edit-content-item :deep(.el-form-item__content) {
  display: block;
}

/* 正文编辑器高度由组件 height 属性控制 */

/* 侧栏字段：标签在上、控件满宽，行距紧 */
.edit-aside :deep(.el-form-item) {
  margin-bottom: 12px;
}

.edit-aside :deep(.edit-rows--aside > .el-form-item:last-child) {
  margin-bottom: 2px;
}

/* 开关类字段：左标签 + 右开关，行高 32 与输入框一致，不再上下堆叠 */
.edit-aside :deep(.edit-inline-item) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
}

.edit-aside :deep(.edit-inline-item .el-form-item__label) {
  width: auto;
  padding: 0;
  margin: 0;
  font-size: 13px;
  line-height: 32px;
  color: var(--el-text-color-regular);
}

.edit-aside :deep(.edit-inline-item .el-form-item__content) {
  flex: 0 0 auto;
  min-height: 32px;
  margin-left: 0;
  line-height: 32px;
}

.edit-aside :deep(.el-form-item__label) {
  padding-bottom: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--el-text-color-secondary);
}

.edit-aside :deep(.el-input),
.edit-aside :deep(.el-select),
.edit-aside :deep(.el-input-number),
.edit-aside :deep(.el-date-editor) {
  width: 100%;
}

.edit-actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.edit-actions__back {
  margin-right: auto;
}

.cover-picker {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
}

.cover-picker__preview {
  flex-shrink: 0;
  width: 56px;
  height: 44px;
  object-fit: cover;
  background: var(--el-fill-color-light);
  border-radius: 4px;
}

.cover-picker__preview--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-color-placeholder);
  border: 1px dashed var(--el-border-color);
}

.cover-picker__body {
  display: flex;
  flex: 1;
  min-width: 0;
}

.cover-picker__name {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.cover-picker__action {
  width: 100%;
  margin-top: 8px;
}

.cover-drawer-toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.cover-drawer-toolbar__actions {
  display: flex;
  gap: 8px;
}

.cover-drawer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 10px;
  min-height: 240px;
}

.cover-drawer-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px;
  cursor: pointer;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;

  &:hover {
    border-color: var(--el-color-primary);
  }

  &.is-selected {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 1px var(--el-color-primary) inset;
  }
}

.cover-drawer-card__img {
  width: 100%;
  height: 84px;
  object-fit: cover;
  background: var(--el-fill-color-light);
  border-radius: 4px;
}

.cover-drawer-card__name {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  text-align: left;
  white-space: nowrap;
}

.cover-upload-input {
  display: none;
}

/* 窄屏：侧栏折到主栏下面 */
@media (width <= 1100px) {
  .edit-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
