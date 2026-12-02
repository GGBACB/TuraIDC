<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="760px"
    append-to-body
    @update:model-value="(value: boolean) => emit('update:modelValue', value)"
  >
    <el-radio-group v-model="mode" class="video-dialog__mode">
      <el-radio-button value="select">选择已有视频</el-radio-button>
      <el-radio-button value="url">输入视频 URL</el-radio-button>
    </el-radio-group>

    <div v-if="mode === 'select'" class="video-dialog__grid">
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        class="video-card"
        :class="{ 'is-selected': sameVideo(current, option.value) }"
        @click="pick(option.value)"
        @mouseenter="togglePlay($event, true)"
        @mouseleave="togglePlay($event, false)"
      >
        <video
          class="video-card__video"
          :src="option.value"
          muted
          loop
          playsinline
          preload="metadata"
        />
        <span class="video-card__name">{{ option.label }}</span>
      </button>
      <el-empty
        v-if="!options.length"
        description="后端 uploads/hero-videos 目录暂无视频"
        :image-size="80"
      />
    </div>

    <div v-else class="video-dialog__url">
      <el-input v-model="urlInput" placeholder="https://example.com/videos/bg.mp4" clearable />
      <video
        v-if="urlPreview"
        class="video-dialog__preview"
        :src="urlPreview"
        muted
        loop
        controls
      />
      <el-button type="primary" @click="confirmUrl">确认使用该 URL</el-button>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 背景视频选择：选后端 uploads/hero-videos 里的现成视频，或直接贴第三方 URL。
 * 选中只 emit 出去，落到哪个轮播项由父级决定。
 */
const props = defineProps<{
  modelValue: boolean;
  title: string;
  options: Array<{ label: string; value: string }>;
  current: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  select: [src: string];
}>();

const mode = ref<"select" | "url">("select");
const urlInput = ref("");
const urlPreview = ref("");

/**
 * 同一个视频可能一边是 `/media/x.mp4`、一边是 `https://host/media/x.mp4`，
 * 直接比字符串永远不相等，于是“已有内置视频”总被当成第三方 URL。按文件名比。
 */
function sameVideo(a: string, b: string): boolean {
  const norm = (value: string) =>
    decodeURIComponent(String(value || ""))
      .split("/")
      .pop() || "";
  return !!a && norm(a) === norm(b);
}

watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return;
    const predefined = props.options.some((option) => sameVideo(props.current, option.value));
    if (props.current && !predefined) {
      mode.value = "url";
      urlInput.value = props.current;
      urlPreview.value = props.current;
      return;
    }
    mode.value = "select";
    urlInput.value = "";
    urlPreview.value = "";
  },
  { immediate: true },
);

watch(urlInput, (value) => {
  urlPreview.value = /^https?:\/\/.+/.test(value) ? value : "";
});
function togglePlay(event: MouseEvent, play: boolean): void {
  const video = (event.currentTarget as HTMLElement).querySelector("video");
  if (!video) return;
  if (play) void video.play().catch(() => undefined);
  else video.pause();
}

function pick(src: string): void {
  emit("select", src);
  emit("update:modelValue", false);
}

function confirmUrl(): void {
  const url = urlInput.value.trim();
  if (!url) {
    ElMessage.warning("请输入视频 URL");
    return;
  }
  // 站内相对路径（/media/xxx.mp4）也是合法值：已有背景视频往往就是这种形态
  if (!/^https?:\/\/.+/.test(url) && !url.startsWith("/")) {
    ElMessage.warning("请输入 http(s) 链接或站内路径（/media/...）");
    return;
  }
  pick(url);
}
</script>

<style lang="scss" scoped>
.video-dialog {
  &__mode {
    margin-bottom: 14px;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    max-height: 420px;
    overflow: auto;
  }

  &__url {
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
  }

  &__preview {
    width: 100%;
    max-height: 260px;
    background: #000;
    border-radius: 6px;
  }
}

.video-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px;
  cursor: pointer;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  &.is-selected {
    border-color: var(--el-color-primary);
    box-shadow: 0 0 0 1px var(--el-color-primary) inset;
  }

  &__video {
    width: 100%;
    height: 96px;
    object-fit: cover;
    background: #000;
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
</style>
