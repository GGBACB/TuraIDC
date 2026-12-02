<template>
  <div class="page-container">
    <el-card class="page-content" shadow="never">
      <el-scrollbar v-loading="loading" class="product-display__body">
        <section class="field-section">
          <h3 class="field-section__title">展示形态</h3>
          <div class="field-grid">
            <div class="field field--full">
              <span class="field__label">商品列表形态</span>
              <p class="field__desc">
                列表式适合规格维度多的商品（逐行对比参数）；卡片式适合突出商品名、描述与价格的站点。
              </p>
              <el-radio-group v-model="form.product_display_mode" class="field__control">
                <el-radio-button value="list">列表式</el-radio-button>
                <el-radio-button value="card">卡片式</el-radio-button>
              </el-radio-group>
            </div>
          </div>
        </section>

        <section class="field-section">
          <h3 class="field-section__title">卡片式样式</h3>
          <div class="field-grid">
            <div class="field field--full">
              <span class="field__label">卡片显示库存</span>
              <el-switch v-model="form.product_card_show_stock" />
              <p class="field__desc">关闭后卡片只在售罄时提示；库存充足与剩余台数不展示。</p>
            </div>
          </div>
        </section>

        <section class="field-section">
          <h3 class="field-section__title">独立配置页</h3>
          <div class="field-grid">
            <div class="field field--full">
              <span class="field__label">展示机型对比</span>
              <el-switch v-model="form.product_detail_spec_compare" />
              <p class="field__desc">
                开启后独立配置页展示同组机型对比表，移动端改为抽屉选择机型；关闭后只展示当前商品。
              </p>
            </div>
          </div>
        </section>

        <section class="field-section">
          <h3 class="field-section__title">页面版心</h3>
          <div class="field-grid">
            <div class="field">
              <span class="field__label">版心方式</span>
              <p class="field__desc">选购页与独立配置页共用同一套版心，避免一个居中、一个铺满。</p>
              <el-radio-group v-model="form.product_page_layout" class="field__control">
                <el-radio-button value="contained">居中</el-radio-button>
                <el-radio-button value="full">铺满</el-radio-button>
              </el-radio-group>
            </div>
            <div class="field">
              <span class="field__label">版心最大宽度</span>
              <p class="field__desc">仅在「居中」时生效，可设置 960–1920px。</p>
              <el-input-number
                v-model="form.product_page_max_width"
                :min="960"
                :max="1920"
                :step="20"
                :disabled="form.product_page_layout !== 'contained'"
                controls-position="right"
                class="field__control field__control--narrow"
              />
            </div>
          </div>
        </section>
      </el-scrollbar>

      <div v-if="canManage" class="product-display__actions">
        <el-button type="primary" :loading="saving" @click="save">保存设置</el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { productDisplayApi, type SettingItem } from "@/api/content";
import { hasPerm } from "@/utils/permission";

/** 后端权限码：AdminPermissions 里没有 SETTINGS_MANAGE 常量，这里用同一字符串 */
const canManage = computed(() => hasPerm("settings.manage"));

const loading = ref(false);
const saving = ref(false);

const form = reactive({
  product_display_mode: "list" as "list" | "card",
  product_card_show_stock: true,
  product_detail_spec_compare: true,
  product_page_layout: "contained" as "contained" | "full",
  product_page_max_width: 1280,
});

/** 设置值可能是 1/0、"1"/"0"、"true"/"on"，统一收敛成布尔 */
function normalizeFlag(value: unknown, fallback: boolean): boolean {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;

  const text = String(value ?? "")
    .trim()
    .toLowerCase();
  if (["1", "true", "on", "yes"].includes(text)) return true;
  if (["0", "false", "off", "no"].includes(text)) return false;

  return fallback;
}

function applySettings(settings: Record<string, unknown>): void {
  form.product_display_mode =
    String(settings.product_display_mode || "").trim() === "card" ? "card" : "list";
  form.product_card_show_stock = normalizeFlag(settings.product_card_show_stock, true);
  form.product_detail_spec_compare = normalizeFlag(settings.product_detail_spec_compare, true);
  form.product_page_layout =
    String(settings.product_page_layout || "").trim() === "full" ? "full" : "contained";

  const width = Number(settings.product_page_max_width);
  form.product_page_max_width =
    Number.isFinite(width) && width > 0 ? Math.min(Math.max(width, 960), 1920) : 1280;
}

async function loadSettings(): Promise<void> {
  loading.value = true;
  try {
    const result = await productDisplayApi.list();
    const settings: Record<string, unknown> = {};
    (result?.list || []).forEach((item: SettingItem) => {
      settings[item.key] = item.value;
    });
    applySettings(settings);
  } catch {
    // 失败提示由请求层统一给出，表单保留默认值
  } finally {
    loading.value = false;
  }
}

async function save(): Promise<void> {
  if (!canManage.value) {
    ElMessage.warning("没有修改站点设置的权限");
    return;
  }

  saving.value = true;
  try {
    await productDisplayApi.save({
      product_display_mode: form.product_display_mode,
      // 与站点设置页一致：开关按 1 / 0 存，后端统一按字符串收敛
      product_card_show_stock: form.product_card_show_stock ? 1 : 0,
      product_detail_spec_compare: form.product_detail_spec_compare ? 1 : 0,
      product_page_layout: form.product_page_layout,
      product_page_max_width: form.product_page_max_width,
    });
    ElMessage.success("商品展示设置已保存");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

onMounted(loadSettings);
</script>

<style lang="scss" scoped>
.page-content :deep(.el-card__body) {
  grid-template-rows: minmax(0, 1fr) auto;
}

.product-display__body {
  min-height: 0;
  padding-right: 8px;
}

.field-section {
  padding: 16px 0;
  border-top: 1px solid var(--el-border-color-lighter);

  &:first-child {
    padding-top: 0;
    border-top: 0;
  }
}

.field-section__title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field--full {
  grid-column: 1 / -1;
}

.field__label {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.field__desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--el-text-color-secondary);
}

.field__control {
  align-self: flex-start;
}

.field__control--narrow {
  width: 180px;
}

// 保存条吸在视口底部右对齐，与站点设置页同一形态
.product-display__actions {
  display: flex;
  flex-shrink: 0;
  justify-content: flex-end;
  padding-top: 12px;
  margin-top: 4px;
  border-top: 1px solid var(--el-border-color-lighter);
}

@media (width <= 900px) {
  .field-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .field__control--narrow {
    width: 100%;
  }
}
</style>
