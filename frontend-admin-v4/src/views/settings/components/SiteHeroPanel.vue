<template>
  <!-- 轮播项与特色卡片拆成两个页签：各自独立操作，避免一页堆两套表格 -->
  <el-card class="page-content hero-card" shadow="never">
    <el-tabs v-model="heroTab" class="hero-tabs">
      <el-tab-pane label="轮播项" name="slides">
        <div class="hero-pane">
          <el-table
            :data="hero.slides"
            class="hero-table"
            border
            row-key="rail_title"
            height="100%"
          >
            <el-table-column label="轮播" min-width="300">
              <template #default="scope">
                <div class="hero-row">
                  <div class="hero-row__thumb">
                    <el-icon><Picture /></el-icon>
                    <img
                      v-if="scope.row.image"
                      :src="assetUrl(scope.row.image)"
                      alt=""
                      @error="hideBrokenImage"
                    />
                  </div>
                  <div class="hero-row__text">
                    <span class="hero-row__title">
                      {{ scope.row.rail_title || "未命名轮播" }}
                    </span>
                    <span class="hero-row__sub">
                      {{ scope.row.title || "未设置主标题" }}
                    </span>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="88" align="center">
              <template #default="scope">
                <el-switch
                  :model-value="scope.row.enabled !== false"
                  :disabled="!canManage"
                  @change="(value: string | number | boolean) => setRowEnabled(scope.row, value)"
                />
              </template>
            </el-table-column>
            <el-table-column label="按钮" min-width="180">
              <template #default="scope">
                <span class="hero-row__muted">
                  {{ scope.row.primary_text || "—" }} /
                  {{ scope.row.secondary_text || "—" }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="排序" width="90" align="center">
              <template #default="scope">{{ scope.$index + 1 }}</template>
            </el-table-column>
            <el-table-column label="操作" width="210" align="center" fixed="right">
              <template #default="scope">
                <el-button link type="primary" :disabled="!canManage" @click="openSlideEditor(scope.$index)">
                  编辑
                </el-button>
                <el-tooltip content="上移" placement="top">
                  <el-button
                    link
                    :disabled="!canManage || scope.$index === 0"
                    @click="moveItem(hero.slides, scope.$index, -1)"
                  >
                    <el-icon><ArrowUp /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-tooltip content="下移" placement="top">
                  <el-button
                    link
                    :disabled="!canManage || scope.$index === hero.slides.length - 1"
                    @click="moveItem(hero.slides, scope.$index, 1)"
                  >
                    <el-icon><ArrowDown /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-button
                  link
                  type="danger"
                  :disabled="!canManage || hero.slides.length <= 1"
                  @click="removeItem(hero.slides, scope.$index)"
                >
                  删除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>

      <el-tab-pane label="特色卡片" name="features">
        <div class="hero-pane">
          <el-table :data="hero.features" class="hero-table" border height="100%">
            <el-table-column label="卡片" min-width="300">
              <template #default="scope">
                <div class="hero-row__text">
                  <span class="hero-row__title">
                    {{ scope.row.title || "未设置标题" }}
                  </span>
                  <span class="hero-row__sub">{{ scope.row.kicker || "无标签" }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="88" align="center">
              <template #default="scope">
                <el-switch
                  :model-value="scope.row.enabled !== false"
                  :disabled="!canManage"
                  @change="(value: string | number | boolean) => setRowEnabled(scope.row, value)"
                />
              </template>
            </el-table-column>
            <el-table-column label="描述" min-width="260" show-overflow-tooltip>
              <template #default="scope">
                <span class="hero-row__muted">{{ scope.row.desc || "—" }}</span>
              </template>
            </el-table-column>
            <el-table-column label="跳转" min-width="140" show-overflow-tooltip>
              <template #default="scope">
                <span class="hero-row__muted">{{ scope.row.path || "—" }}</span>
              </template>
            </el-table-column>
            <el-table-column label="排序" width="90" align="center">
              <template #default="scope">{{ scope.$index + 1 }}</template>
            </el-table-column>
            <el-table-column label="操作" width="210" align="center" fixed="right">
              <template #default="scope">
                <el-button link type="primary" :disabled="!canManage" @click="openFeatureEditor(scope.$index)">
                  编辑
                </el-button>
                <el-tooltip content="上移" placement="top">
                  <el-button
                    link
                    :disabled="!canManage || scope.$index === 0"
                    @click="moveItem(hero.features, scope.$index, -1)"
                  >
                    <el-icon><ArrowUp /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-tooltip content="下移" placement="top">
                  <el-button
                    link
                    :disabled="!canManage || scope.$index === hero.features.length - 1"
                    @click="moveItem(hero.features, scope.$index, 1)"
                  >
                    <el-icon><ArrowDown /></el-icon>
                  </el-button>
                </el-tooltip>
                <el-button
                  link
                  type="danger"
                  :disabled="!canManage || hero.features.length <= 1"
                  @click="removeItem(hero.features, scope.$index)"
                >
                  删除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>
  </el-card>
  <!-- 编辑抽屉：与菜单管理一致的右侧抽屉，不占列表空间 -->
  <el-drawer
    v-model="slideDrawerVisible"
    :title="`编辑轮播 · 第 ${slideEditingIndex + 1} 项`"
    size="480px"
    destroy-on-close
  >
    <div v-if="slideEditing" class="drawer-body">
      <el-form label-position="top" :disabled="!canManage">
        <el-form-item label="启用">
          <el-switch
            v-model="slideEditing.enabled"
            :active-value="true"
            :inactive-value="false"
            :disabled="!canManage"
          />
        </el-form-item>
        <div class="drawer-grid">
          <el-form-item label="启用背景图">
            <el-switch
              v-model="slideEditing.image_enabled"
              :active-value="true"
              :inactive-value="false"
              :disabled="!canManage"
            />
          </el-form-item>
          <el-form-item label="启用背景视频">
            <el-switch
              v-model="slideEditing.video_enabled"
              :active-value="true"
              :inactive-value="false"
              :disabled="!canManage"
            />
          </el-form-item>
        </div>
        <el-form-item label="导航名称">
          <el-input v-model="slideEditing.rail_title" maxlength="20" placeholder="导航名" />
        </el-form-item>
        <el-form-item label="主标题">
          <el-input
            v-model="slideEditing.title"
            maxlength="80"
            placeholder="主标题，例如：官网焕新 · 云上新体验"
          />
        </el-form-item>
        <el-form-item label="描述">
          <el-input
            v-model="slideEditing.desc"
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 6 }"
            maxlength="300"
            show-word-limit
          />
        </el-form-item>
        <div class="drawer-grid">
          <el-form-item label="主按钮文案">
            <el-input v-model="slideEditing.primary_text" maxlength="20" />
          </el-form-item>
          <el-form-item label="主按钮跳转">
            <el-input v-model="slideEditing.primary_path" maxlength="255" />
          </el-form-item>
          <el-form-item label="次按钮文案">
            <el-input v-model="slideEditing.secondary_text" maxlength="20" />
          </el-form-item>
          <el-form-item label="次按钮跳转">
            <el-input v-model="slideEditing.secondary_path" maxlength="255" />
          </el-form-item>
        </div>
        <el-form-item label="背景图片">
          <div class="media-field">
            <div class="media-field__preview">
              <el-icon><Picture /></el-icon>
              <img
                v-if="slideEditing.image"
                :src="assetUrl(slideEditing.image)"
                alt=""
                @error="hideBrokenImage"
              />
            </div>
            <div class="media-field__body">
              <span class="media-field__name">
                {{ slideEditing.image ? fileName(slideEditing.image) : "未设置" }}
              </span>
              <div class="media-field__actions">
                <el-button link type="primary" :disabled="!canManage" @click="openSlideImage()">
                  选择
                </el-button>
                <el-button
                  v-if="slideEditing.image"
                  link
                  type="danger"
                  :disabled="!canManage"
                  @click="slideEditing.image = ''"
                >
                  清除
                </el-button>
              </div>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="背景视频">
          <div class="media-field">
            <div class="media-field__body">
              <span class="media-field__name">
                {{ videoDisplayName(slideEditing.video || "") }}
              </span>
              <div class="media-field__actions">
                <el-button
                  link
                  type="primary"
                  :disabled="!canManage"
                  @click="openVideoDialog(slideEditingIndex)"
                >
                  选择
                </el-button>
                <el-button
                  v-if="slideEditing.video"
                  link
                  type="danger"
                  :disabled="!canManage"
                  @click="slideEditing.video = ''"
                >
                  清除
                </el-button>
              </div>
            </div>
          </div>
        </el-form-item>
      </el-form>
    </div>
    <template #footer>
      <el-button @click="slideDrawerVisible = false">关闭</el-button>
    </template>
  </el-drawer>

  <el-drawer
    v-model="featureDrawerVisible"
    :title="`编辑卡片 · 第 ${featureEditingIndex + 1} 项`"
    size="420px"
    destroy-on-close
  >
    <div v-if="featureEditing" class="drawer-body">
      <el-form label-position="top" :disabled="!canManage">
        <el-form-item label="启用">
          <el-switch
            v-model="featureEditing.enabled"
            :active-value="true"
            :inactive-value="false"
            :disabled="!canManage"
          />
        </el-form-item>
        <el-form-item label="标签">
          <el-input v-model="featureEditing.kicker" maxlength="20" placeholder="标签 kicker" />
        </el-form-item>
        <el-form-item label="主标题">
          <el-input v-model="featureEditing.title" maxlength="50" placeholder="标题" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input
            v-model="featureEditing.desc"
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 5 }"
            maxlength="120"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="跳转路径（可选）">
          <el-input v-model="featureEditing.path" maxlength="255" placeholder="跳转路径" />
        </el-form-item>
      </el-form>
    </div>
    <template #footer>
      <el-button @click="featureDrawerVisible = false">关闭</el-button>
    </template>
  </el-drawer>

  <MediaPickerDialog
    v-model="mediaVisible"
    :selected-url="slideEditing?.image || ''"
    default-type="image"
    @select="applySlideImage"
  />
  <VideoPickerDialog
    v-model="videoDialogVisible"
    :title="videoDialogTitle"
    :options="heroVideoOptions"
    :current="videoTargetSrc"
    @select="applyVideo"
  />
</template>

<script setup lang="ts">
import { siteHeroApi, type HomeHeroFeature, type HomeHeroSlide } from "@/api/settings";
import { assetUrl, fileName } from "@/utils/media";

import MediaPickerDialog from "./MediaPickerDialog.vue";
import VideoPickerDialog from "./VideoPickerDialog.vue";

/**
 * 首页轮播面板：轮播项 / 特色卡片两张表 + 两个抽屉，编辑不占页面高度。
 *
 * hero 数据只在这里存在；页头的「新增 / 恢复默认 / 保存设置」通过 ref 调这里暴露的方法。
 */
const props = defineProps<{ canManage: boolean }>();

const MAX_SLIDES = 5;
const MAX_FEATURES = 5;

const loading = ref(false);
const saving = ref(false);

/** 图片 404 时藏掉 <img>，露出底层占位图标（后端 /media 偶发 500） */
function hideBrokenImage(event: Event): void {
  const target = event.target as HTMLImageElement | null;
  if (target) target.style.display = "none";
}

/** 视频卡片上展示体积 */
function formatFileSize(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  if (size >= 1024) return `${Math.round(size / 1024)} KB`;
  return `${size} B`;
}

const hero = reactive<{ slides: HomeHeroSlide[]; features: HomeHeroFeature[] }>({
  slides: [],
  features: [],
});
const heroDefaults = reactive<{ slides: HomeHeroSlide[]; features: HomeHeroFeature[] }>({
  slides: [],
  features: [],
});
const heroVideoOptions = ref<Array<{ label: string; value: string }>>([]);
const heroSnapshot = ref("");

const heroTab = ref<"slides" | "features">("slides");
const slideDrawerVisible = ref(false);
const slideEditingIndex = ref(-1);
const slideEditing = computed(() => hero.slides[slideEditingIndex.value] || null);

const featureDrawerVisible = ref(false);
const featureEditingIndex = ref(-1);
const featureEditing = computed(() => hero.features[featureEditingIndex.value] || null);

const videoDialogVisible = ref(false);
const videoSlideIndex = ref(-1);
const videoTargetSrc = ref("");

const videoDialogTitle = computed(() => {
  const slide = hero.slides[videoSlideIndex.value];
  if (videoSlideIndex.value < 0) return "选择背景视频";
  return slide?.rail_title
    ? `背景视频 · 第 ${videoSlideIndex.value + 1} 项（${slide.rail_title}）`
    : `背景视频 · 第 ${videoSlideIndex.value + 1} 项`;
});

/** 轮播图片：父级不再处理 slide 目标，弹窗选完直接写回当前编辑项 */
const mediaVisible = ref(false);

function openSlideImage(): void {
  if (!props.canManage) return;
  mediaVisible.value = true;
}

function applySlideImage(url: string): void {
  if (!props.canManage || !slideEditing.value) return;
  slideEditing.value.image = url;
  ElMessage.success("已选择");
}

async function loadHero(): Promise<void> {
  loading.value = true;
  try {
    const payload = await siteHeroApi.get();
    heroDefaults.slides = cloneList(payload.defaults?.slides);
    heroDefaults.features = cloneList(payload.defaults?.features);
    heroVideoOptions.value = normalizeVideoOptions(payload.options?.videos);
    hero.slides = cloneList(payload.slides).length
      ? withEnabled(cloneList(payload.slides))
      : withEnabled(cloneList(heroDefaults.slides));
    hero.features = cloneList(payload.features).length
      ? withEnabled(cloneList(payload.features))
      : withEnabled(cloneList(heroDefaults.features));
    heroSnapshot.value = JSON.stringify(hero);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

function validateHero(): boolean {
  for (const [index, slide] of hero.slides.entries()) {
    const requiredFields: Array<[keyof HomeHeroSlide, string]> = [
      ["rail_title", "导航名称"],
      ["title", "主标题"],
      ["desc", "描述"],
      ["primary_text", "主按钮文案"],
      ["primary_path", "主按钮跳转"],
      ["secondary_text", "次按钮文案"],
      ["secondary_path", "次按钮跳转"],
    ];
    for (const [key, label] of requiredFields) {
      if (!String(slide[key] ?? "").trim()) {
        ElMessage.warning(`第 ${index + 1} 个轮播项的${label}不能为空`);
        return false;
      }
    }
  }
  for (const [index, feature] of hero.features.entries()) {
    const requiredFields: Array<[keyof HomeHeroFeature, string]> = [
      ["kicker", "标签"],
      ["title", "主标题"],
      ["desc", "描述"],
    ];
    for (const [key, label] of requiredFields) {
      if (!String(feature[key] ?? "").trim()) {
        ElMessage.warning(`第 ${index + 1} 张卡片的${label}不能为空`);
        return false;
      }
    }
  }
  return true;
}

async function saveHero(): Promise<void> {
  if (!props.canManage) {
    ElMessage.warning("当前账号无站点管理权限");
    return;
  }
  if (!validateHero()) return;

  saving.value = true;
  try {
    const payload = {
      slides: hero.slides.map((item) => ({ ...item })),
      features: hero.features.map((item) => ({ ...item })),
    };
    const response = await siteHeroApi.save(payload);
    const slides = cloneList(response.slides).length ? cloneList(response.slides) : payload.slides;
    const features = cloneList(response.features).length
      ? cloneList(response.features)
      : payload.features;
    hero.slides = slides;
    hero.features = features;
    heroSnapshot.value = JSON.stringify(hero);
    ElMessage.success("首页 Banner 已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

function cloneList<T extends object>(list?: T[]): T[] {
  return Array.isArray(list) ? list.map((item) => ({ ...item })) : [];
}

/** 停用开关：后端缺省不带 enabled，统一补成 true，抽屉里的开关才有确定取值 */
function setRowEnabled(row: HomeHeroSlide | HomeHeroFeature, value: string | number | boolean): void {
  if (!props.canManage) return;
  row.enabled = value === true || value === "true";
}

function withEnabled<
  T extends { enabled?: boolean; image_enabled?: boolean; video_enabled?: boolean },
>(list: T[]): T[] {
  return list.map((item) => ({
    ...item,
    enabled: item.enabled !== false,
    image_enabled: item.image_enabled !== false,
    video_enabled: item.video_enabled !== false,
  }));
}

function moveItem<T>(list: T[], index: number, offset: number): void {
  if (!props.canManage) return;
  const target = index + offset;
  if (target < 0 || target >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(target, 0, item);
}

function removeItem<T>(list: T[], index: number): void {
  if (!props.canManage) return;
  if (list.length > 1) list.splice(index, 1);
}

function openSlideEditor(index: number): void {
  if (!props.canManage) return;
  slideEditingIndex.value = index;
  slideDrawerVisible.value = true;
}

function openFeatureEditor(index: number): void {
  if (!props.canManage) return;
  featureEditingIndex.value = index;
  featureDrawerVisible.value = true;
}

function addSlide(): void {
  if (!props.canManage || hero.slides.length >= MAX_SLIDES) return;
  hero.slides.push({
    rail_title: "新轮播项",
    title: "",
    desc: "",
    primary_text: "立即体验",
    primary_path: "/products",
    secondary_text: "查看详情",
    secondary_path: "/about",
    // 新卡片视频留空：默认取列表第一项会让新增的几张轮播全挂同一个视频
    video: "",
  });
}

function addFeature(): void {
  if (!props.canManage || hero.features.length >= MAX_FEATURES) return;
  hero.features.push({ kicker: "新卡片", title: "", desc: "", path: "" });
}

function resetSlides(): void {
  if (!props.canManage) return;
  ElMessageBox.confirm("恢复默认会覆盖当前轮播项，下次保存才会写入数据库。", "恢复默认轮播", {
    confirmButtonText: "恢复默认",
    cancelButtonText: "取消",
    type: "warning",
  })
    .then(() => {
      hero.slides = cloneList(heroDefaults.slides);
    })
    .catch(() => undefined);
}

function resetFeatures(): void {
  if (!props.canManage) return;
  ElMessageBox.confirm("恢复默认会覆盖当前特色卡片，下次保存才会写入数据库。", "恢复默认卡片", {
    confirmButtonText: "恢复默认",
    cancelButtonText: "取消",
    type: "warning",
  })
    .then(() => {
      hero.features = cloneList(heroDefaults.features);
    })
    .catch(() => undefined);
}

function normalizeVideoOptions(
  list?: Array<{ path?: string; url?: string; filename?: string; size?: number }>,
) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      const value = String(item.path || item.url || "").trim();
      if (!value) return null;
      const filename = String(item.filename || value.split("/").pop() || value);
      const size = Number(item.size || 0);
      return {
        value,
        filename,
        size,
        label: size > 0 ? `${filename} · ${formatFileSize(size)}` : filename,
      };
    })
    .filter(
      (item): item is { value: string; filename: string; size: number; label: string } =>
        item !== null,
    );
}

function videoDisplayName(src: string): string {
  if (!src) return "";
  const option = heroVideoOptions.value.find((item) => item.value === src);
  if (option) return option.label;
  // 外部地址只展示文件名，避免长 URL 把卡片撑开
  try {
    const url = new URL(src);
    return `外部 · ${url.pathname.split("/").filter(Boolean).pop() || url.hostname}`;
  } catch {
    return src.split("/").pop() || src;
  }
}

function openVideoDialog(index: number): void {
  if (!props.canManage) return;
  videoSlideIndex.value = index;
  // 是内置视频还是第三方 URL，由弹窗根据 options / current 自己判断
  videoTargetSrc.value = String(hero.slides[index]?.video || "");
  videoDialogVisible.value = true;
}

function applyVideo(src: string): void {
  if (!props.canManage) return;
  const index = videoSlideIndex.value;
  if (index >= 0 && index < hero.slides.length) hero.slides[index].video = src;
  ElMessage.success("已设置背景视频");
}

/** 页头的「恢复默认」按当前页签走 */
function resetCurrent(): void {
  if (!props.canManage) return;
  if (heroTab.value === "slides") resetSlides();
  else resetFeatures();
}

const slideCount = computed(() => hero.slides.length);
const featureCount = computed(() => hero.features.length);

onMounted(() => {
  void loadHero();
});

defineExpose({
  load: loadHero,
  save: saveHero,
  addSlide,
  addFeature,
  resetCurrent,
  heroTab,
  slideCount,
  featureCount,
});
</script>
