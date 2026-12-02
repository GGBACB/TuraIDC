<template>
  <el-dialog
    :model-value="modelValue"
    title="选择媒体"
    width="820px"
    append-to-body
    @update:model-value="(value: boolean) => emit('update:modelValue', value)"
  >
    <div class="media-dialog__toolbar">
      <el-select
        v-model="mediaType"
        placeholder="全部类型"
        style="width: 160px"
        @change="loadMediaList"
      >
        <el-option label="全部类型" value="" />
        <el-option label="图片" value="image" />
        <el-option label="视频" value="video" />
      </el-select>
      <el-button @click="triggerUpload">
        <el-icon><Upload /></el-icon>
        上传新文件
      </el-button>
      <el-progress
        v-if="uploadPercent >= 0 && uploadPercent < 100"
        class="media-dialog__progress"
        :percentage="uploadPercent"
        :stroke-width="4"
      />
    </div>
    <div v-loading="mediaLoading" class="media-dialog__grid">
      <button
        v-for="item in mediaList"
        :key="item.url"
        type="button"
        class="media-card"
        :class="{ 'is-selected': selectedUrl === item.url }"
        @click="selectMedia(item.url)"
      >
        <video
          v-if="item.isVideo"
          class="media-card__thumb"
          :src="item.url"
          muted
          preload="metadata"
        />
        <img v-else class="media-card__thumb" :src="item.url" :alt="item.filename" loading="lazy" />
        <span class="media-card__name">{{ item.filename }}</span>
      </button>
      <el-empty
        v-if="!mediaLoading && !mediaList.length"
        description="暂无已上传媒体，请先上传"
        :image-size="80"
      />
    </div>
    <input
      ref="uploadRef"
      class="hidden-input"
      type="file"
      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
      @change="handleUpload"
    />
  </el-dialog>
</template>

<script setup lang="ts">
import { mediaApi, type MediaFileItem } from "@/api/settings";

/**
 * 媒体选择弹窗：只负责"列出 / 上传 / 选中"，选中后 emit 给父级决定落到哪个字段。
 * 上传的类型与超时在 api 层按文件类型区分（图片 60s / 视频 300s）。
 */
const props = defineProps<{
  modelValue: boolean;
  /** 当前已选中的地址，用于高亮 */
  selectedUrl?: string;
  /** 打开时的默认筛选：给轮播图传 "image" */
  defaultType?: "" | "image" | "video";
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  select: [url: string];
}>();

const mediaType = ref<"" | "image" | "video">("");
const mediaLoading = ref(false);
const mediaList = ref<Array<{ url: string; filename: string; isVideo: boolean }>>([]);
const uploadRef = ref<HTMLInputElement>();
/** 上传进度：-1 未在传，0-100 进行中 */
const uploadPercent = ref(-1);

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return;
    mediaType.value = props.defaultType || "";
    void loadMediaList();
  },
  { immediate: true },
);

async function loadMediaList(): Promise<void> {
  mediaLoading.value = true;
  try {
    const response = await mediaApi.list({
      page: 1,
      page_size: 100,
      ...(mediaType.value ? { type: mediaType.value } : {}),
    });
    mediaList.value = (response.list || [])
      .map((item: MediaFileItem) => ({
        url: String(item.url || ""),
        filename:
          String(item.filename || "")
            .split("/")
            .pop() || "",
        isVideo:
          String(item.type || "").toLowerCase() === "video" ||
          String(item.mime_type || "").startsWith("video/"),
      }))
      .filter((item) => item.url);
  } catch {
    mediaList.value = [];
  } finally {
    mediaLoading.value = false;
  }
}

function selectMedia(url: string): void {
  emit("select", url);
  emit("update:modelValue", false);
}

function triggerUpload(): void {
  if (!uploadRef.value) return;
  uploadRef.value.value = "";
  uploadRef.value.click();
}

async function handleUpload(event: Event): Promise<void> {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  uploadPercent.value = 0;
  try {
    const response = await mediaApi.upload(file, "site-settings", (percent) => {
      uploadPercent.value = percent;
    });
    const url = String(response.url || "");
    // 接口没给 url 时不能报"上传成功"，否则用户以为传上了、其实字段仍是空的
    if (!url) {
      ElMessage.error("上传接口未返回文件地址");
      return;
    }
    mediaList.value.unshift({
      url,
      filename:
        String(response.filename || "")
          .split("/")
          .pop() || file.name,
      isVideo: String(response.type || "").toLowerCase() === "video",
    });
    ElMessage.success("上传成功");
    selectMedia(url);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    uploadPercent.value = -1;
  }
}
</script>

<style lang="scss" scoped>
.media-dialog__toolbar {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 12px;
}

.media-dialog__progress {
  width: 140px;
}

.media-dialog__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 12px;
  max-height: 420px;
  overflow-y: auto;
}

.media-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  padding: 8px;
  cursor: pointer;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color);
  border-radius: 6px;

  &.is-selected {
    border-color: var(--el-color-primary);
  }

  &__thumb {
    width: 100%;
    height: 72px;
    object-fit: cover;
    border-radius: 4px;
  }

  &__name {
    width: 100%;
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
</style>
