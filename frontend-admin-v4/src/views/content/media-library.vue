<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="按文件名搜索"
              clearable
              style="width: 220px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="类型">
            <el-select
              v-model="filters.type"
              placeholder="全部"
              clearable
              style="width: 120px"
              @change="handleSearch"
            >
              <el-option label="图片" value="image" />
              <el-option label="视频" value="video" />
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
            <el-radio-button value="card">网格</el-radio-button>
          </el-radio-group>
          <el-button :loading="reindexing" @click="handleReindex">
            <el-icon><Refresh /></el-icon>
            重建索引
          </el-button>
          <el-button type="primary" :loading="uploading" @click="triggerUpload">
            <el-icon><Upload /></el-icon>
            上传媒体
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
          <el-table-column label="预览" width="112" align="center">
            <template #default="scope">
              <div class="media-preview">
                <video
                  v-if="isVideo(scope.row)"
                  class="media-preview__asset"
                  :src="String(scope.row.url || '')"
                  muted
                  preload="metadata"
                  playsinline
                ></video>
                <img
                  v-else
                  class="media-preview__asset"
                  :src="String(scope.row.url || '')"
                  :alt="String(scope.row.filename || 'media')"
                  loading="lazy"
                />
              </div>
            </template>
          </el-table-column>
          <el-table-column label="文件" min-width="360">
            <template #default="scope">
              <div class="cell-main__text">
                <span class="cell-main__title">{{ fieldValue(scope.row.filename) }}</span>
                <span class="cell-main__sub">{{ fieldValue(scope.row.path) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="96" align="center">
            <template #default="scope">
              <el-tag :type="isVideo(scope.row) ? 'warning' : 'primary'" effect="light" size="small">
                {{ isVideo(scope.row) ? "视频" : "图片" }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="体积 / 尺寸" width="180">
            <template #default="scope">
              <div class="cell-main__text">
                <span class="cell-main__title">{{ formatFileSize(scope.row.size) }}</span>
                <span class="cell-main__sub">{{ formatDimensions(scope.row) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="上传时间" width="180">
            <template #default="scope">
              <span class="cell-sub">{{ formatDateTime(scope.row.created_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="220" fixed="right" align="center">
            <template #default="scope">
              <span class="row-actions">
                <el-button link type="primary" @click="copyText(String(scope.row.url || ''))">
                  复制 URL
                </el-button>
                <el-button link type="primary" @click="copyText(String(scope.row.path || ''))">
                  复制路径
                </el-button>
                <el-button
                  link
                  type="danger"
                  :disabled="!canDelete(scope.row)"
                  :loading="deletingId === String(scope.row.id || '')"
                  @click="removeMedia(scope.row)"
                >
                  删除
                </el-button>
              </span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="暂无媒体文件，先上传一批图片或视频。" :image-size="90" />
          </template>
        </el-table>
      </div>

      <div v-else v-loading="loading" class="media-card-grid">
        <el-card v-for="row in rows" :key="String(row.id ?? row.url)" shadow="never" class="media-card">
          <div class="media-card__preview">
            <video
              v-if="isVideo(row)"
              class="media-card__asset"
              :src="String(row.url || '')"
              muted
              preload="metadata"
              playsinline
            ></video>
            <img
              v-else
              class="media-card__asset"
              :src="String(row.url || '')"
              :alt="String(row.filename || 'media')"
              loading="lazy"
            />
            <el-tag
              :type="isVideo(row) ? 'warning' : 'primary'"
              effect="dark"
              size="small"
              class="media-card__type"
            >
              {{ isVideo(row) ? "视频" : "图片" }}
            </el-tag>
          </div>
          <div class="media-card__name" :title="String(row.filename || '')">
            {{ fieldValue(row.filename) }}
          </div>
          <div class="media-card__meta">
            <span>{{ formatFileSize(row.size) }}</span>
            <span>{{ formatDimensions(row) }}</span>
          </div>
          <div class="media-card__meta">
            <span>{{ formatDateTime(row.created_at) }}</span>
          </div>
          <div class="media-card__actions">
            <el-button link type="primary" @click="copyText(String(row.url || ''))">复制 URL</el-button>
            <el-button link type="primary" @click="copyText(String(row.path || ''))">复制路径</el-button>
            <el-button
              link
              type="danger"
              :disabled="!canDelete(row)"
              :loading="deletingId === String(row.id || '')"
              @click="removeMedia(row)"
            >
              删除
            </el-button>
          </div>
        </el-card>
        <el-empty
          v-if="!rows.length && !loading"
          description="暂无媒体文件，先上传一批图片或视频。"
          :image-size="90"
        />
      </div>

      <Pagination
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[24, 48, 96]"
        class="page-pagination"
        @pagination="load"
      />

      <input
        ref="fileInputRef"
        type="file"
        class="media-upload-input"
        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/ogg,video/quicktime,video/x-m4v"
        @change="handleFileChange"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { Refresh, Upload } from "@element-plus/icons-vue";
import { mediaApi, type MediaFileRecord, type MediaListParams } from "@/api/content";
import { useListPage } from "@/composables/useListPage";
import { useViewMode } from "@/composables/useViewMode";
import { fieldValue, formatDateTime } from "@/utils/format";

const { mode } = useViewMode("table");

const uploading = ref(false);
const reindexing = ref(false);
const deletingId = ref("");
const fileInputRef = ref<HTMLInputElement>();

const filters = reactive({ keyword: "", type: "" });

function buildFilterParams(): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  const keyword = filters.keyword.trim();
  if (keyword) params.keyword = keyword;
  if (filters.type) params.type = filters.type;
  return params;
}

const { rows: mediaRows, total, loading, pagination, load, search } = useListPage<MediaFileRecord>(
  (params) => mediaApi.list(params as unknown as MediaListParams),
  { pageSize: 24, params: buildFilterParams, immediate: false },
);
// useListPage 把 rows 声明成 `{ value: T[] }`（为了绕开 ref 解包的类型推断），
// 模板里需要真正的数组类型，这里再包一层只读 computed
const rows = computed<MediaFileRecord[]>(() => mediaRows.value);

function handleSearch(): void {
  void search();
}

function handleReset(): void {
  filters.keyword = "";
  filters.type = "";
  void search();
}

function isVideo(row: Record<string, unknown>): boolean {
  return (
    String(row.type || "").toLowerCase() === "video" ||
    String(row.mime_type || "").startsWith("video/")
  );
}

/** 目录扫描出来的条目没有数据库 id，后端也没有对应删除端点 */
function canDelete(row: Record<string, unknown>): boolean {
  return /^\d+$/.test(String(row.id || ""));
}

function formatFileSize(size: unknown): string {
  const value = Number(size || 0);
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(2)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${value} B`;
}

function formatDimensions(row: Record<string, unknown>): string {
  if (isVideo(row)) return "视频文件";
  const width = Number(row.width || 0);
  const height = Number(row.height || 0);
  if (width > 0 && height > 0) return `${width} × ${height}`;
  return "尺寸未知";
}

function triggerUpload(): void {
  if (fileInputRef.value) {
    fileInputRef.value.value = "";
    fileInputRef.value.click();
  }
}

async function handleFileChange(event: Event): Promise<void> {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;

  const data = new FormData();
  data.append("file", file);
  data.append("group", "content");

  uploading.value = true;
  try {
    await mediaApi.upload(data);
    ElMessage.success("上传成功");
    // 新文件按上传时间倒序在前，回到第一页才看得到
    await search();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    uploading.value = false;
  }
}

async function handleReindex(): Promise<void> {
  reindexing.value = true;
  try {
    const result = await mediaApi.reindex();
    const skipped = result.unrecognized.length;
    ElMessage.success(
      skipped > 0
        ? `已重新获取 ${result.created} 个文件，跳过 ${skipped} 个无法识别的文件`
        : `已重新获取 ${result.created} 个文件`,
    );
    await load();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    reindexing.value = false;
  }
}

async function removeMedia(row: Record<string, unknown>): Promise<void> {
  if (!canDelete(row)) return;
  const id = String(row.id || "");

  // 先查引用：被公告/帮助文章引用的媒体删掉会让前台图片 404，必须让操作人看见引用清单
  let references: string[] = [];
  try {
    const result = await mediaApi.references(id);
    references = Array.isArray(result?.references) ? result.references : [];
  } catch {
    // 引用检查失败不阻断删除（与 v3 一致），后端仍会做最终校验
  }

  if (references.length > 0) {
    try {
      await ElMessageBox.confirm(
        `该媒体文件被以下内容引用：${references.join("；")}。删除后将导致这些内容出现死链，确认继续？`,
        "删除媒体文件",
        { type: "warning", confirmButtonText: "仍然删除", cancelButtonText: "取消" },
      );
    } catch {
      return;
    }
  } else {
    try {
      await ElMessageBox.confirm(
        `确认删除「${fieldValue(row.filename)}」吗？删除后将无法恢复。`,
        "删除媒体文件",
        { type: "warning", confirmButtonText: "确认删除", cancelButtonText: "取消" },
      );
    } catch {
      return;
    }
  }

  deletingId.value = id;
  try {
    await mediaApi.remove(id);
    ElMessage.success("删除成功");
    // 删掉当前页最后一条时回退一页，否则会停在空页
    if (rows.value.length === 1 && pagination.pageNum > 1) pagination.pageNum -= 1;
    await load();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    deletingId.value = "";
  }
}

async function copyText(value: string): Promise<void> {
  if (!value) {
    ElMessage.warning("没有可复制的内容");
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
    ElMessage.success("已复制到剪贴板");
  } catch {
    ElMessage.error("复制失败，请手动选择后复制");
  }
}

onMounted(load);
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

.page-filter__actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}

.media-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88px;
  height: 56px;
  overflow: hidden;
  background: var(--el-fill-color-light);
  border-radius: 4px;
}

.media-preview__asset {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.media-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 240px;
  overflow-y: auto;
}

.media-card {
  font-size: 12px;
}

.media-card__preview {
  position: relative;
  height: 120px;
  overflow: hidden;
  background: var(--el-fill-color-light);
  border-radius: 4px;
}

.media-card__asset {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.media-card__type {
  position: absolute;
  top: 6px;
  right: 6px;
}

.media-card__name {
  margin-top: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.media-card__meta {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  margin-top: 4px;
  color: var(--el-text-color-secondary);
}

.media-card__actions {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  margin-top: 8px;
}

.media-upload-input {
  display: none;
}

@media (width <= 1280px) {
  .page-filter :deep(.el-form--inline) {
    flex-wrap: wrap;
  }
}
</style>
