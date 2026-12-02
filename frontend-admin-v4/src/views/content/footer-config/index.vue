<template>
  <div class="page-container footer-page">
    <el-card v-if="canView" class="page-content" shadow="never">
      <div class="page-filter">
        <div class="page-filter__actions">
          <el-button type="primary" :disabled="!canManage" @click="addColumn">
            <el-icon><Plus /></el-icon>
            新增一列
          </el-button>
          <el-button @click="toggleExpandAll">
            {{ expandedAll ? "全部收起" : "全部展开" }}
          </el-button>
          <el-button :loading="loading" @click="load">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>
      </div>

      <div class="page-table-wrapper">
        <el-table
          ref="tableRef"
          v-loading="loading"
          class="page-table"
          :data="tableRows"
          row-key="rowKey"
          :tree-props="{ children: 'children' }"
          :expand-row-keys="expandKeys"
          border
        >
          <el-table-column label="页脚列" min-width="170">
            <template #default="scope">
              <span :class="scope.row.kind === 'link' ? 'footer-link' : 'footer-column'">
                {{ scope.row.kind === "link" ? scope.row.data.label : scope.row.data.title }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="跳转地址" min-width="170" show-overflow-tooltip>
            <template #default="scope">
              <span class="footer-muted">
                {{ scope.row.kind === "link" ? scope.row.data.path : scope.row.linkCount + " 条链接" }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="排序" width="88" align="center">
            <template #default="scope">
              <el-button link :disabled="!canManage || scope.row.index === 0" @click="moveRow(scope.row as FooterRow, -1)">
                <el-icon><ArrowUp /></el-icon>
              </el-button>
              <el-button
                link
                :disabled="!canManage || scope.row.index === scope.row.siblingCount - 1"
                @click="moveRow(scope.row as FooterRow, 1)"
              >
                <el-icon><ArrowDown /></el-icon>
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="150" align="center" fixed="right">
            <template #default="scope">
              <el-button
                v-if="scope.row.kind === 'column'"
                link
                type="primary"
                :disabled="!canManage"
                @click="openEditor(scope.row.index)"
              >
                编辑
              </el-button>
              <el-button link type="danger" :disabled="!canManage" @click="removeRow(scope.row as FooterRow)">
                删除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <el-divider content-position="left">二维码（固定 3 个槽位）</el-divider>

      <div class="qr-grid">
        <div v-for="(slot, index) in qrs" :key="index" class="qr-slot" :class="{ 'is-on': slot.enabled && slot.src }">
          <div class="qr-slot__head">
            <span class="qr-slot__no">{{ index + 1 }}</span>
            <span class="qr-slot__state">
              {{ slot.enabled && slot.src ? "已开启" : "未开启" }}
            </span>
          </div>
          <div class="qr-slot__preview">
            <img v-if="slot.src" :src="assetUrl(slot.src)" alt="" />
            <span v-else class="qr-slot__empty">未选择图片</span>
          </div>
              <el-input v-model="slot.caption" maxlength="30" placeholder="说明文字，如：扫码关注公众号" :disabled="!canManage" />
              <el-input v-model="slot.src" maxlength="255" placeholder="图片地址" :disabled="!canManage" />
          <div class="qr-slot__actions">
            <el-switch
              v-model="slot.enabled"
              :disabled="!canManage || !slot.src"
              @change="() => persistQrs()"
            />
              <el-button link type="primary" :disabled="!canManage" @click="pickFromLibrary(index)">
              媒体库
            </el-button>
            <el-button link :loading="uploadingIndex === index" :disabled="!canManage" @click="pickFile(index)">
              上传
            </el-button>
            <el-button link type="danger" :disabled="!canManage || !slot.src" @click="clearSlot(index)">移除</el-button>
          </div>
        </div>
      </div>

      <div class="footer-contact">
        <span class="footer-contact__title">联系我们</span>
        <span class="footer-contact__text">
          QQ 群 {{ contact.qq || "—" }} · 邮箱 {{ contact.email || "—" }} · 服务时间 {{ contact.hours || "—" }}
        </span>
        <span class="footer-contact__hint">内容取自「站点设置 · 联系方式」，不在此处重复维护。</span>
      </div>
    </el-card>
    <el-alert v-else title="当前账号无站点设置查看权限" type="error" :closable="false" show-icon />

    <el-drawer v-model="drawerVisible" size="560px" destroy-on-close :title="drawerTitle">
      <div v-if="draft" class="footer-form">
        <el-form label-position="top" :disabled="!canManage">
          <el-form-item label="列标题">
            <el-input v-model="draft.title" maxlength="20" show-word-limit />
          </el-form-item>
        </el-form>
        <div class="footer-links">
          <div v-for="(link, index) in draft.links" :key="index" class="footer-link-row">
              <el-input v-model="link.label" maxlength="30" placeholder="链接文字" :disabled="!canManage" />
              <el-input v-model="link.path" maxlength="255" placeholder="/products 或 https://" :disabled="!canManage" />
              <el-button
                link
                type="danger"
                :disabled="!canManage || draft.links.length <= 1"
              @click="draft.links.splice(index, 1)"
            >
              删除
            </el-button>
          </div>
        </div>
        <div class="footer-form__foot">
          <el-button :disabled="!canManage || draft.links.length >= MAX_LINKS" @click="draft.links.push({ label: '', path: '' })">
            新增链接
          </el-button>
          <span class="footer-muted">{{ draft.links.length }} / {{ MAX_LINKS }}</span>
        </div>
      </div>
      <template #footer>
        <el-button @click="drawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!canManage" @click="applyDraft">保存</el-button>
      </template>
    </el-drawer>

    <MediaPickerDialog
      v-model="mediaVisible"
      :selected-url="qrs[pendingQrIndex]?.src || ''"
      default-type="image"
      @select="applyLibraryImage"
    />
    <input ref="fileInput" type="file" accept="image/*" class="hidden-input" @change="onFileChange" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { ArrowDown, ArrowUp, Plus, Refresh } from "@element-plus/icons-vue";
import { SettingsPermissions, mediaApi, settingsApi } from "@/api/settings";
import { hasPerm } from "@/utils/permission";
import MediaPickerDialog from "@/views/settings/components/MediaPickerDialog.vue";

interface FooterLink {
  label: string;
  path: string;
}

interface FooterColumn {
  key: string;
  title: string;
  links: FooterLink[];
}

type FooterRow =
  | { kind: "column"; index: number; siblingCount: number; linkCount: number; data: FooterColumn }
  | { kind: "link"; index: number; siblingCount: number; parentIndex: number; data: FooterLink };

interface FooterQr {
  enabled: boolean;
  src: string;
  caption: string;
}

const MAX_COLUMNS = 6;
const MAX_LINKS = 12;
const QR_SLOTS = 3;

const canView = computed(() => hasPerm(SettingsPermissions.VIEW));
const canManage = computed(() => hasPerm(SettingsPermissions.MANAGE));

const loading = ref(false);
const saving = ref(false);
const columns = ref<FooterColumn[]>([]);
const qrs = ref<FooterQr[]>([]);
const contact = ref<{ qq: string; email: string; hours: string }>({ qq: "", email: "", hours: "" });
const expandKeys = ref<string[]>([]);
const tableRef = ref();

const drawerVisible = ref(false);
const draft = ref<FooterColumn | null>(null);
const editingIndex = ref(-1);

const mediaVisible = ref(false);
const pendingQrIndex = ref(0);
const uploadingIndex = ref(-1);
const fileInput = ref<HTMLInputElement>();

const drawerTitle = computed(() => (draft.value ? `编辑列「${draft.value.title || "未命名"}」` : "编辑列"));

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeQrs(list: FooterQr[]): FooterQr[] {
  const slots = Array.isArray(list) ? list : [];
  return Array.from({ length: QR_SLOTS }, (_, index) => {
    const slot = slots[index] ?? {};
    return {
      enabled: Boolean(slot.enabled) && Boolean(slot.src),
      src: String(slot.src || ""),
      caption: String(slot.caption || ""),
    };
  });
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    const result = await settingsApi.list("basic");
    const map = new Map((result.list ?? []).map((row) => [row.key, row.value]));
    columns.value = parseJson<FooterColumn[]>(map.get("footer_columns"), []);
    qrs.value = normalizeQrs(parseJson<FooterQr[]>(map.get("footer_qrs"), []));
    contact.value = {
      qq: String(map.get("service_qq_group") ?? ""),
      email: String(map.get("service_email") ?? ""),
      hours: String(map.get("service_hours") ?? ""),
    };
    expandKeys.value = [];
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

async function persistColumns(): Promise<void> {
  if (!canManage.value) {
    ElMessage.warning("当前账号无站点管理权限");
    return;
  }
  saving.value = true;
  try {
    await settingsApi.save("basic", { footer_columns: JSON.stringify(columns.value) });
    ElMessage.success("已保存");
  } catch {
    // 请求层已提示
  } finally {
    saving.value = false;
  }
}

async function persistQrs(): Promise<void> {
  if (!canManage.value) return;
  // 没有图片的槽位一律按关闭下发，避免官网渲染空框
  const payload = qrs.value.map((slot) => ({
    enabled: Boolean(slot.enabled) && Boolean(slot.src),
    src: slot.src,
    caption: slot.caption,
  }));
  try {
    await settingsApi.save("basic", { footer_qrs: JSON.stringify(payload) });
  } catch {
    // 请求层已提示
  }
}

const tableRows = computed(() =>
  columns.value.map((column, index) => ({
    rowKey: `${column.key}::${index}`,
    kind: "column" as const,
    data: column,
    index,
    siblingCount: columns.value.length,
    linkCount: column.links.length,
    children: column.links.map((link, li) => ({
      rowKey: `${column.key}::${index}::l${li}`,
      kind: "link" as const,
      data: link,
      index: li,
      siblingCount: column.links.length,
      parentIndex: index,
    })),
  })),
);

const expandedAll = computed(() => expandKeys.value.length >= columns.value.length && columns.value.length > 0);

function toggleExpandAll(): void {
  expandKeys.value = expandedAll.value
    ? []
    : tableRows.value.map((row) => row.rowKey);
}

function addColumn(): void {
  if (!canManage.value) {
    ElMessage.warning("当前账号无站点管理权限");
    return;
  }
  if (columns.value.length >= MAX_COLUMNS) {
    ElMessage.warning(`页脚最多 ${MAX_COLUMNS} 列，再多在 1200 版心里会挤成窄条`);
    return;
  }
  const column: FooterColumn = {
    key: `footer_${Date.now().toString(36)}`,
    title: "新分栏",
    links: [{ label: "", path: "" }],
  };
  columns.value.push(column);
  openEditor(columns.value.length - 1);
}

function openEditor(index: number): void {
  if (!canManage.value) return;
  editingIndex.value = index;
  draft.value = JSON.parse(JSON.stringify(columns.value[index]));
  drawerVisible.value = true;
}

async function applyDraft(): Promise<void> {
  if (!canManage.value || !draft.value) return;
  const next: FooterColumn = {
    key: draft.value.key,
    title: draft.value.title.trim(),
    links: draft.value.links
      .map((link) => ({ label: link.label.trim(), path: link.path.trim() }))
      .filter((link) => link.label && link.path),
  };
  if (!next.title) {
    ElMessage.warning("列标题不能为空");
    return;
  }
  if (!next.links.length) {
    ElMessage.warning("每列至少保留一条有效链接");
    return;
  }
  columns.value[editingIndex.value] = next;
  await persistColumns();
  drawerVisible.value = false;
}

async function moveRow(row: FooterRow, offset: number): Promise<void> {
  if (!canManage.value) return;
  if (row.kind === "column") {
    const target = row.index + offset;
    if (target < 0 || target >= columns.value.length) return;
    const [moved] = columns.value.splice(row.index, 1);
    columns.value.splice(target, 0, moved);
  } else {
    const parent = columns.value[row.parentIndex ?? -1];
    if (!parent) return;
    const target = row.index + offset;
    if (target < 0 || target >= parent.links.length) return;
    const [moved] = parent.links.splice(row.index, 1);
    parent.links.splice(target, 0, moved);
  }
  await persistColumns();
}

async function removeRow(row: FooterRow): Promise<void> {
  if (!canManage.value) return;
  try {
    await ElMessageBox.confirm("删除后立即生效，确定继续？", "删除确认", { type: "warning" });
  } catch {
    return;
  }
  if (row.kind === "column") {
    columns.value.splice(row.index, 1);
  } else {
    const parent = columns.value[row.parentIndex];
    if (!parent) return;
    if (parent.links.length <= 1) {
      ElMessage.warning("每列至少保留一条链接");
      return;
    }
    parent.links.splice(row.index, 1);
  }
  await persistColumns();
}

function assetUrl(path: string | undefined): string {
  const value = String(path || "");
  if (/^(https?:)?\/\//.test(value) || value.startsWith("data:")) return value;
  return value;
}

function clearSlot(index: number): void {
  const slot = qrs.value[index];
  slot.src = "";
  slot.caption = "";
  slot.enabled = false;
  void persistQrs();
}

function pickFromLibrary(index: number): void {
  pendingQrIndex.value = index;
  mediaVisible.value = true;
}

function applyLibraryImage(payload: { url?: string } | string): void {
  const url = typeof payload === "string" ? payload : String(payload?.url || "");
  if (!url) return;
  const slot = qrs.value[pendingQrIndex.value];
  slot.src = url;
  slot.enabled = true;
  void persistQrs();
}

function pickFile(index: number): void {
  // loading 只在真正拿到文件后置位：在系统文件框点「取消」时 change 不会触发
  pendingQrIndex.value = index;
  if (fileInput.value) {
    fileInput.value.value = "";
    fileInput.value.click();
  }
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const index = pendingQrIndex.value;
  uploadingIndex.value = index;
  try {
    const result = await mediaApi.upload(file, "site-settings");
    const url = String(result.url || result.path || "");
    if (!url) throw new Error("上传结果缺少图片地址");
    qrs.value[index].src = url;
    qrs.value[index].enabled = true;
    await persistQrs();
  } catch {
    ElMessage.error("上传失败，请重试");
  } finally {
    uploadingIndex.value = -1;
    input.value = "";
  }
}

onMounted(load);
</script>

<style scoped lang="scss">
/* 这页是「表格 + 二维码卡」两段式，内容比一屏长：整页滚动，不让表格高度把 1fr 抽成 0 */
.footer-page {
  height: auto;
  min-height: 100%;

  :deep(.page-content) {
    overflow: visible;
  }

  :deep(.page-content > .el-card__body) {
    display: block;
  }
}
.footer-column {
  font-weight: 500;
}

.footer-link {
  padding-left: 14px;
}

.footer-muted {
  color: var(--el-text-color-secondary);
}

.qr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.qr-slot {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;

  &.is-on {
    border-color: var(--el-color-primary-light-5);
  }
}

.qr-slot__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.qr-slot__no {
  width: 20px;
  height: 20px;
  font-size: 12px;
  line-height: 20px;
  color: #fff;
  text-align: center;
  background: var(--el-color-primary);
  border-radius: 50%;
}

.qr-slot__state {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.qr-slot.is-on .qr-slot__state {
  color: var(--el-color-primary);
}

.qr-slot__preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 112px;
  height: 112px;
  background: #fff;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.qr-slot__empty {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

.qr-slot__actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.footer-contact {
  display: flex;
  gap: 10px;
  align-items: baseline;
  padding: 10px 14px;
  font-size: 13px;
  background: var(--el-fill-color-lighter);
  border-radius: 8px;
}

.footer-contact__title {
  font-weight: 600;
}

.footer-contact__hint {
  color: var(--el-text-color-secondary);
}

.footer-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.footer-link-row {
  display: grid;
  grid-template-columns: 1fr 1.4fr 44px;
  gap: 8px;
  align-items: center;
}

.footer-form__foot {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-top: 10px;
}

.hidden-input {
  display: none;
}
</style>
