<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              :placeholder="`搜索${articleLabel}标题 / 摘要 / 正文 / 别名`"
              clearable
              style="width: 220px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="分类">
            <el-select
              v-model="filters.categoryId"
              placeholder="全部分类"
              clearable
              filterable
              style="width: 170px"
              @change="handleSearch"
            >
              <el-option
                v-for="item in categories"
                :key="item.id"
                :label="fieldValue(item.name)"
                :value="item.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部状态"
              clearable
              style="width: 120px"
              @change="handleSearch"
            >
              <el-option
                v-for="option in statusOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="置顶">
            <el-select
              v-model="filters.isPinned"
              placeholder="置顶状态"
              clearable
              style="width: 120px"
              @change="handleSearch"
            >
              <el-option label="仅看置顶" :value="1" />
              <el-option label="仅看普通" :value="0" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
        </el-form>
        <div class="page-filter__actions">
          <el-radio-group v-model="mode" size="small">
            <el-radio-button value="table">列表</el-radio-button>
            <el-radio-button value="card">卡片</el-radio-button>
          </el-radio-group>
          <el-button @click="openCategoryDialog">
            <el-icon><FolderOpened /></el-icon>
            分类管理
          </el-button>
          <el-button v-if="canManage" type="primary" @click="goCreate">
            <el-icon><Plus /></el-icon>
            新增{{ articleLabel }}
          </el-button>
        </div>
      </div>

      <div v-if="mode === 'table'" class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="rows"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="ID" width="80" fixed="left">
            <template #default="scope">
              <el-button link type="primary" @click="goEdit(scope.row)">
                {{ fieldValue(scope.row.id) }}
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="标题" min-width="300">
            <template #default="scope">
              <div class="cell-main__text">
                <el-button link type="primary" class="content-title" @click="goEdit(scope.row)">
                  {{ fieldValue(scope.row.title) }}
                </el-button>
                <span class="content-summary">{{ fieldValue(scope.row.summary || scope.row.excerpt) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="分类" min-width="160">
            <template #default="scope">
              <div class="cell-main__text">
                <span class="cell-main__title">{{ categoryName(scope.row) }}</span>
                <span class="cell-main__sub">{{ fieldValue(scope.row.slug) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110" align="center">
            <template #default="scope">
              <StatusTag
                :status="scope.row.status"
                :map="CONTENT_STATUS_MAP"
                :label="String(scope.row.status_label || '')"
              />
            </template>
          </el-table-column>
          <el-table-column label="属性" min-width="150">
            <template #default="scope">
              <span class="flag-tags">
                <el-tag v-if="Number(scope.row.is_pinned) === 1" type="danger" effect="light" size="small">
                  置顶
                </el-tag>
                <el-tag
                  v-if="Number(scope.row.is_recommended) === 1"
                  type="success"
                  effect="light"
                  size="small"
                >
                  推荐
                </el-tag>
                <span
                  v-if="Number(scope.row.is_pinned) !== 1 && Number(scope.row.is_recommended) !== 1"
                  class="cell-sub"
                >
                  普通
                </span>
              </span>
            </template>
          </el-table-column>
          <el-table-column label="发布 / 浏览" min-width="180">
            <template #default="scope">
              <div class="cell-main__text">
                <span class="cell-main__title">
                  {{ formatDateTime(scope.row.publish_at || scope.row.created_at) }}
                </span>
                <span class="cell-main__sub">浏览 {{ Number(scope.row.view_count || 0) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="更新信息" min-width="180">
            <template #default="scope">
              <div class="cell-main__text">
                <span class="cell-main__title">{{ formatDateTime(scope.row.updated_at) }}</span>
                <span class="cell-main__sub">{{ fieldValue(scope.row.operator) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="130" fixed="right" align="center">
            <template #default="scope">
              <span class="row-actions">
                <el-button link type="primary" @click="goEdit(scope.row)">编辑</el-button>
                <el-button
                  v-if="canManage"
                  link
                  type="danger"
                  :loading="deletingId === String(scope.row.id)"
                  @click="handleDelete(scope.row)"
                >
                  删除
                </el-button>
              </span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty :description="`没有符合条件的${articleLabel}`" :image-size="90" />
          </template>
        </el-table>
      </div>

      <div v-else v-loading="loading" class="content-card-grid">
        <el-card v-for="row in rows" :key="row.id" shadow="never" class="content-card">
          <div class="content-card__head">
            <el-button link type="primary" class="content-card__title" @click="goEdit(row)">
              {{ fieldValue(row.title) }}
            </el-button>
            <StatusTag
              :status="row.status"
              :map="CONTENT_STATUS_MAP"
              :label="String(row.status_label || '')"
            />
          </div>
          <p class="content-card__summary">{{ fieldValue(row.summary || row.excerpt) }}</p>
          <el-divider class="content-card__divider" />
          <div class="content-card__row">
            <span class="content-card__label">分类</span>
            <span>{{ categoryName(row) }}</span>
          </div>
          <div class="content-card__row">
            <span class="content-card__label">属性</span>
            <span>
              {{
                Number(row.is_pinned) === 1
                  ? "置顶"
                  : Number(row.is_recommended) === 1
                    ? "推荐"
                    : "普通"
              }}
            </span>
          </div>
          <div class="content-card__row">
            <span class="content-card__label">发布时间</span>
            <span>{{ formatDateTime(row.publish_at || row.created_at) }}</span>
          </div>
          <div class="content-card__row">
            <span class="content-card__label">浏览</span>
            <span>{{ Number(row.view_count || 0) }}</span>
          </div>
          <div class="content-card__actions">
            <el-button link type="primary" @click="goEdit(row)">编辑</el-button>
            <el-button v-if="canManage" link type="danger" @click="handleDelete(row)">删除</el-button>
          </div>
        </el-card>
        <el-empty
          v-if="!rows.length && !loading"
          :description="`没有符合条件的${articleLabel}`"
          :image-size="90"
        />
      </div>

      <Pagination
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="load"
      />
    </el-card>

    <el-dialog v-model="categoryListVisible" title="分类管理" width="760px">
      <div class="category-list-head">
        <span class="cell-sub">分类决定前台{{ articleLabel }}的归档位置</span>
        <el-button v-if="canManage" type="primary" size="small" @click="openCategoryCreator">
          新增分类
        </el-button>
      </div>
      <el-table
        v-loading="categoryLoading"
        :data="categories"
        row-key="id"
        border
        max-height="420"
        class="category-table"
      >
        <el-table-column label="分类名称" min-width="140" show-overflow-tooltip>
          <template #default="scope">{{ fieldValue(scope.row.name) }}</template>
        </el-table-column>
        <el-table-column label="别名" min-width="140" show-overflow-tooltip>
          <template #default="scope">{{ fieldValue(scope.row.slug) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="scope">
            <el-tag :type="Number(scope.row.status) === 1 ? 'success' : 'info'" effect="light" size="small">
              {{ Number(scope.row.status) === 1 ? "启用" : "停用" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="排序" width="80" align="right">
          <template #default="scope">{{ Number(scope.row.sort_order || 0) }}</template>
        </el-table-column>
        <el-table-column label="文章数" width="90" align="right">
          <template #default="scope">{{ Number(scope.row.articles_count || 0) }}</template>
        </el-table-column>
        <el-table-column v-if="canManage" label="操作" width="120" align="center">
          <template #default="scope">
            <span class="row-actions">
              <el-button link type="primary" @click="openCategoryEditor(scope.row)">编辑</el-button>
              <el-button link type="danger" @click="handleDeleteCategory(scope.row)">删除</el-button>
            </span>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="还没有分类，先新增一个" :image-size="80" />
        </template>
      </el-table>
      <template #footer>
        <el-button @click="categoryListVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="categoryFormVisible"
      :title="categoryForm.id ? '编辑分类' : '新增分类'"
      width="520px"
      destroy-on-close
    >
      <el-form
        ref="categoryFormRef"
        :model="categoryForm"
        :rules="categoryRules"
        label-position="top"
      >
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="categoryForm.name" maxlength="50" placeholder="请输入分类名称" />
        </el-form-item>
        <el-form-item label="别名" prop="slug">
          <el-input v-model="categoryForm.slug" maxlength="220" placeholder="留空自动生成" />
        </el-form-item>
        <el-form-item label="排序值" prop="sort_order">
          <el-input-number v-model="categoryForm.sort_order" :min="0" :max="999999" style="width: 100%" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-switch
            v-model="categoryForm.status"
            :active-value="1"
            :inactive-value="0"
            active-text="启用"
            inactive-text="停用"
          />
        </el-form-item>
        <el-form-item label="分类说明" prop="description">
          <el-input
            v-model="categoryForm.description"
            type="textarea"
            :rows="3"
            maxlength="255"
            show-word-limit
            placeholder="选填，最多 255 字"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="categoryFormVisible = false">取消</el-button>
        <el-button type="primary" :loading="categorySaving" @click="submitCategory">
          {{ categoryForm.id ? "保存" : "新增" }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { FolderOpened, Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useRoute, useRouter } from "vue-router";
import {
  CONTENT_STATUS,
  contentApi,
  type ContentArticleRecord,
  type ContentArticleListParams,
  type ContentCategoryPayload,
  type ContentCategoryRecord,
} from "@/api/content";
import { useListPage } from "@/composables/useListPage";
import { useViewMode } from "@/composables/useViewMode";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

interface StatusConfigItem {
  label?: string;
  tagType?: string;
}

type FilterValue = string | number | undefined | null;

/**
 * 内容状态字典
 *
 * `@/shared/statusConfig` 目前只有订单 / 账单 / 服务 / 工单等业务状态，没有内容模块，
 * 而共享目录不允许本模块改动，所以标签与筛选项共用这一份局部字典（与后端
 * ContentArticle::STATUS_LABELS 文案一致），避免两处各写一套文案。
 */
const CONTENT_STATUS_MAP: Record<string, StatusConfigItem> = {
  [CONTENT_STATUS.DRAFT]: { label: "草稿", tagType: "info" },
  [CONTENT_STATUS.PUBLISHED]: { label: "已发布", tagType: "success" },
  [CONTENT_STATUS.OFFLINE]: { label: "已下线", tagType: "warning" },
};

const route = useRoute();
const router = useRouter();
const { mode } = useViewMode("table");

const canManage = computed(() => hasPerm("content.manage"));
const contentType = computed<"notice" | "help">(() =>
  route.path.startsWith("/admin/content/help") ? "help" : "notice",
);
const articleLabel = computed(() => (contentType.value === "help" ? "帮助文章" : "公告"));
const basePath = computed(() =>
  contentType.value === "help" ? "/admin/content/help" : "/admin/content/notices",
);

const statusOptions = Object.entries(CONTENT_STATUS_MAP).map(([value, config]) => ({
  value: Number(value),
  label: config.label || value,
}));

const filters = reactive({
  keyword: "",
  categoryId: "" as FilterValue,
  status: "" as FilterValue,
  isPinned: "" as FilterValue,
});

const categories = ref<ContentCategoryRecord[]>([]);
const categoryLoading = ref(false);
const deletingId = ref("");

function hasValue(value: FilterValue): boolean {
  return value !== "" && value !== undefined && value !== null;
}

function buildFilterParams(): Record<string, unknown> {
  const params: Record<string, unknown> = { content_type: contentType.value };
  const keyword = filters.keyword.trim();
  if (keyword) params.keyword = keyword;
  if (hasValue(filters.categoryId)) params.category_id = filters.categoryId;
  if (hasValue(filters.status)) params.status = filters.status;
  if (hasValue(filters.isPinned)) params.is_pinned = filters.isPinned;
  return params;
}

const { rows: articleRows, total, loading, pagination, load, search } =
  useListPage<ContentArticleRecord>(
    (params) => contentApi.articles.list(params as unknown as ContentArticleListParams),
    { params: buildFilterParams, immediate: false },
  );
// useListPage 把 rows 声明成 `{ value: T[] }`（为了绕开 ref 解包的类型推断），
// 模板里需要真正的数组类型，这里再包一层只读 computed
const rows = computed<ContentArticleRecord[]>(() => articleRows.value);

function handleSearch(): void {
  void search();
}

function handleReset(): void {
  filters.keyword = "";
  filters.categoryId = "";
  filters.status = "";
  filters.isPinned = "";
  void search();
}

function categoryName(row: Record<string, unknown>): string {
  const category = row.content_category as Record<string, unknown> | null | undefined;
  return fieldValue(row.category_name || category?.name);
}

async function loadCategories(): Promise<void> {
  categoryLoading.value = true;
  try {
    const result = await contentApi.categories.list(contentType.value);
    categories.value = Array.isArray(result?.list) ? result.list : [];
  } catch {
    // 失败提示由请求层统一给出，保留上次分类
  } finally {
    categoryLoading.value = false;
  }
}

async function loadAll(): Promise<void> {
  await Promise.allSettled([loadCategories(), load()]);
}

function goCreate(): void {
  // 没有分类就无法建文章：后端 category_id 必填且必须存在
  if (!categories.value.length) {
    ElMessage.warning(`请先创建${articleLabel.value}分类`);
    openCategoryDialog();
    return;
  }
  router.push(`${basePath.value}/create`);
}

function goEdit(row: Record<string, unknown>): void {
  router.push(`${basePath.value}/${String(row.id)}`);
}

async function handleDelete(row: Record<string, unknown>): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除${articleLabel.value}「${fieldValue(row.title)}」吗？删除后不可恢复。`,
      "删除确认",
      { type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  deletingId.value = String(row.id);
  try {
    await contentApi.articles.remove(String(row.id));
    ElMessage.success(`${articleLabel.value}已删除`);
    await load();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    deletingId.value = "";
  }
}

// ── 分类管理 ────────────────────────────────────────────────
const categoryListVisible = ref(false);
const categoryFormVisible = ref(false);
const categorySaving = ref(false);
const categoryFormRef = ref<FormInstance>();
const categoryForm = reactive({
  id: null as number | string | null,
  name: "",
  slug: "",
  description: "",
  status: 1,
  sort_order: 0,
});

const categoryRules: FormRules = {
  name: [{ required: true, message: "请输入分类名称", trigger: "blur" }],
};

function resetCategoryForm(): void {
  categoryForm.id = null;
  categoryForm.name = "";
  categoryForm.slug = "";
  categoryForm.description = "";
  categoryForm.status = 1;
  categoryForm.sort_order = 0;
  categoryFormRef.value?.clearValidate();
}

function openCategoryDialog(): void {
  categoryListVisible.value = true;
  void loadCategories();
}

function openCategoryCreator(): void {
  resetCategoryForm();
  categoryListVisible.value = false;
  categoryFormVisible.value = true;
}

function openCategoryEditor(row: Record<string, unknown>): void {
  categoryForm.id = (row.id as number | string) ?? null;
  categoryForm.name = String(row.name || "");
  categoryForm.slug = String(row.slug || "");
  categoryForm.description = String(row.description || "");
  categoryForm.status = Number(row.status ?? 1);
  categoryForm.sort_order = Number(row.sort_order || 0);
  categoryListVisible.value = false;
  categoryFormVisible.value = true;
}

async function submitCategory(): Promise<void> {
  const valid = await categoryFormRef.value?.validate().catch(() => false);
  if (valid !== true) return;

  const payload: ContentCategoryPayload = {
    content_type: contentType.value,
    name: categoryForm.name.trim(),
    slug: categoryForm.slug.trim() || null,
    description: categoryForm.description.trim() || null,
    status: Number(categoryForm.status),
    sort_order: Number(categoryForm.sort_order || 0),
  };

  categorySaving.value = true;
  try {
    if (categoryForm.id) {
      await contentApi.categories.update(categoryForm.id, payload);
      ElMessage.success("分类已更新");
    } else {
      await contentApi.categories.create(payload);
      ElMessage.success("分类已创建");
    }
    categoryFormVisible.value = false;
    resetCategoryForm();
    await Promise.allSettled([loadCategories(), load()]);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    categorySaving.value = false;
  }
}

async function handleDeleteCategory(row: Record<string, unknown>): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确认删除分类「${fieldValue(row.name)}」吗？分类下还有文章时后端会拒绝删除。`,
      "删除分类",
      { type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  try {
    await contentApi.categories.remove(String(row.id));
    ElMessage.success("分类已删除");
    // 被删掉的分类还挂在筛选上会让列表恒为空
    if (String(filters.categoryId) === String(row.id)) filters.categoryId = "";
    await Promise.allSettled([loadCategories(), load()]);
  } catch {
    // 失败提示由请求层统一给出
  }
}

onMounted(loadAll);

// 公告 / 帮助共用本组件：切换分组时按新类型重取分类与列表
watch(contentType, () => {
  filters.keyword = "";
  filters.categoryId = "";
  filters.status = "";
  filters.isPinned = "";
  void loadAll();
});
</script>

<style lang="scss" scoped>
.page-filter {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.page-filter :deep(.el-form) {
  flex: 1;
  min-width: 0;
}

.page-filter :deep(.el-form--inline) {
  flex-wrap: nowrap;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.page-filter :deep(.el-form-item:last-child) {
  flex-shrink: 0;
  margin-right: 0;
}

// 主操作贴筛选条最右侧
.page-filter__actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  padding-top: 1px;
  margin-left: auto;
}

.content-title {
  justify-content: flex-start;
  max-width: 100%;
  font-weight: 600;
}

.content-summary {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-height: 1.6;
}

.flag-tags {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

.content-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 240px;
  overflow-y: auto;
}

.content-card {
  font-size: 13px;
}

.content-card__head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
}

.content-card__title {
  justify-content: flex-start;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

.content-card__summary {
  display: -webkit-box;
  margin: 8px 0 0;
  overflow: hidden;
  -webkit-line-clamp: 2;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  -webkit-box-orient: vertical;
}

.content-card__divider {
  margin: 10px 0;
}

.content-card__row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 2px 0;
  font-size: 13px;
}

.content-card__label {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}

.content-card__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 10px;
}

.category-list-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.category-table :deep(.el-table__inner-wrapper) {
  font-size: 13px;
}

@media (width <= 1280px) {
  .page-filter :deep(.el-form--inline) {
    flex-wrap: wrap;
  }
}
</style>
