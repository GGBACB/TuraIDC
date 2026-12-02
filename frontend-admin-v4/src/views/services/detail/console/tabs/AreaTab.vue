<template>
  <section class="console-tab">
    <el-card shadow="never">
      <template #header>
        <div class="area-head">
          <span class="area-head__title">{{ panelTitle }}</span>
          <div v-if="frameSrc" class="area-head__actions">
            <el-radio-group v-if="showAreaSwitch" v-model="activeArea" size="small">
              <el-radio-button v-for="area in areaList" :key="area.key" :value="area.key">
                {{ area.name }}
              </el-radio-button>
            </el-radio-group>
            <el-button :loading="loading" @click="reloadArea">
              <el-icon><Refresh /></el-icon>
              刷新
            </el-button>
            <!-- 面板型产品的跳转按钮在 iframe 内，跨域 iframe 里的 window.open 常被浏览器当成无手势拦截，
                 这里由父页面直接代开，绕开 iframe 的弹窗限制 -->
            <el-button v-if="panelEntryUrl" type="primary" @click="openPanelEntry">
              <el-icon><TopRight /></el-icon>
              进入面板
            </el-button>
            <el-button @click="openInNewWindow">
              <el-icon><TopRight /></el-icon>
              新窗口打开
            </el-button>
          </div>
        </div>
      </template>

      <div class="area-shell">
        <iframe
          v-if="frameSrc && !errorText"
          :key="frameSrc"
          ref="frameRef"
          class="area-frame"
          :src="frameSrc"
          :title="panelTitle"
          referrerpolicy="no-referrer"
          @load="handleFrameLoaded"
        />
        <div v-else-if="errorText" class="area-state">
          <p>{{ errorText }}</p>
          <el-button size="small" @click="reloadArea">重新加载</el-button>
        </div>

        <!-- 面板内容真正渲染出来之前一直压着加载态：
             iframe 的 load 事件要等其子资源（CSS/JS）也加载完才触发，用它作为「内容已出来」的信号 -->
        <div
          v-if="!errorText && !frameLoaded"
          v-loading="true"
          element-loading-text="正在加载功能面板"
          class="area-loading"
        />
      </div>
    </el-card>
  </section>
</template>

<script setup lang="ts">
import { Refresh, TopRight } from "@element-plus/icons-vue";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { createServiceConsoleApi } from "../composables/adminServiceApi";
import { resolveErrorMessage } from "../composables/useConsoleCore";
import type { ConsoleServiceDetail, ServiceConsoleAreaTicket, ServiceConsoleCapabilities } from "../types";

const props = defineProps<{
  userId: number | string;
  serviceId: number | string;
  service: ConsoleServiceDetail;
  capabilities?: ServiceConsoleCapabilities | null;
  /** 自定义区域 key（父级把它作为 tab 名传进来） */
  moduleKey?: string;
  /** 区域中文名，取不到时退回 key */
  label?: string;
}>();

const emit = defineEmits<{ (e: "refresh"): void }>();

const TICKET_TTL_MS = 10 * 60 * 1000;
const TICKET_SAFE_MARGIN_MS = 60 * 1000;

interface TicketEntry {
  ticket: string;
  expiresAt: number;
}

// 票据按服务缓存（内容接口本身不区分模块），多个自定义 tab 切换时可复用，避免频繁签发触发限流
const ticketCache = new Map<number, TicketEntry>();

const serviceId = computed(() => Number(props.serviceId || 0));
const clientApi = createServiceConsoleApi(props.userId);

const loading = ref(false);
const errorText = ref("");
const ticket = ref("");
// 请求序号：切换区域/连续刷新时只认最后一次的结果
const requestSeq = ref(0);
// 面板内容是否已真正渲染出来（iframe load：含其子资源加载完成）
const frameLoaded = ref(false);
// 用于校验 postMessage 来源，避免任意窗口借桥接打开外部地址
const frameRef = ref<HTMLIFrameElement | null>(null);

const panelEntryUrl = computed(() => String(props.service?.panel?.panel_url || "").trim());

/** 自定义区域列表：父级只给能力矩阵时，多区域在页内用单选按钮切换 */
const areaList = computed(() => {
  const areas = Array.isArray(props.capabilities?.areas) ? props.capabilities?.areas : [];
  return areas
    .map((area) => ({ key: String(area?.key || "").trim(), name: String(area?.name || area?.key || "").trim() }))
    .filter((area) => area.key !== "");
});
const activeArea = ref(String(props.moduleKey || ""));
const showAreaSwitch = computed(() => !props.moduleKey && areaList.value.length > 1);

const moduleKeyValue = computed(() => String(props.moduleKey || activeArea.value || areaList.value[0]?.key || "").trim());
const panelTitle = computed(() => {
  if (props.label) return props.label;
  const hit = areaList.value.find((area) => area.key === moduleKeyValue.value);
  return hit?.name || moduleKeyValue.value || "自定义功能面板";
});
const frameSrc = computed(() => {
  const id = serviceId.value;
  const key = moduleKeyValue.value;
  const stamp = ticket.value;
  return id > 0 && key && stamp ? clientApi.serviceConsoleAreaContentUrl(id, stamp, key) : "";
});

async function ensureTicket(id: number): Promise<string> {
  const cached = ticketCache.get(id);
  if (cached && cached.expiresAt - Date.now() > TICKET_SAFE_MARGIN_MS) {
    return cached.ticket;
  }

  const res = await clientApi.createServiceConsoleAreaTicket(id);
  const next = String((res.data as ServiceConsoleAreaTicket | undefined)?.ticket || "");
  if (!next) {
    throw new Error("访问凭证生成失败，请稍后重试");
  }

  ticketCache.set(id, { ticket: next, expiresAt: Date.now() + TICKET_TTL_MS });
  return next;
}

async function loadArea() {
  const id = serviceId.value;
  const key = moduleKeyValue.value;
  if (!(id > 0) || !key) return;

  requestSeq.value += 1;
  const seq = requestSeq.value;
  loading.value = true;
  errorText.value = "";

  try {
    const next = await ensureTicket(id);
    if (seq !== requestSeq.value) return;
    ticket.value = next;
  } catch (error: unknown) {
    if (seq !== requestSeq.value) return;
    errorText.value = resolveErrorMessage(error, "功能面板加载失败，请稍后重试");
  } finally {
    if (seq === requestSeq.value) {
      loading.value = false;
    }
  }
}

function reloadArea() {
  ticket.value = "";
  if (serviceId.value > 0) {
    ticketCache.delete(serviceId.value);
  }
  frameLoaded.value = false;
  void loadArea();
  emit("refresh");
}

function handleFrameLoaded() {
  loading.value = false;
  frameLoaded.value = true;
}

function openInNewWindow() {
  const url = frameSrc.value;
  if (url) {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function openPanelEntry() {
  if (panelEntryUrl.value) {
    window.open(panelEntryUrl.value, "_blank", "noopener,noreferrer");
  }
}

/**
 * 接住 iframe 内 window.open 的桥接请求。
 *
 * iframe 与控制台不同源，跨源弹窗会被浏览器静默拦掉（面板里「跳转到面板」点了没反应
 * 就是这个原因）。后端在注入运行时里包装了 window.open，把地址 postMessage 过来，
 * 这里以父页面的用户手势代开并回执。只放行 http/https 绝对地址。
 */
const POPUP_BRIDGE_EVENT = "tura:open-url";

function handleBridgeMessage(event: MessageEvent) {
  // 只接受本组件 iframe 发来的消息：监听器挂在 window 上，同页任意窗口都能发 postMessage
  const frame = frameRef.value;
  if (!frame || event.source !== frame.contentWindow) return;

  const data = event.data as { type?: string; id?: string; url?: string } | null;
  if (!data || data.type !== POPUP_BRIDGE_EVENT || !data.url) return;

  try {
    const parsed = new URL(String(data.url));
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
    window.open(parsed.href, "_blank", "noopener,noreferrer");
  } catch {
    return;
  }

  if (data.id) {
    try {
      // 回执只带 id；iframe 侧有 1.2s 兜底会自行打开
      (event.source as Window | null)?.postMessage({ type: `${POPUP_BRIDGE_EVENT}:ack`, id: data.id }, "*");
    } catch {
      // 回执失败不处理
    }
  }
}

onMounted(() => window.addEventListener("message", handleBridgeMessage));
onUnmounted(() => window.removeEventListener("message", handleBridgeMessage));

watch(
  () => serviceId.value,
  () => {
    ticket.value = "";
    errorText.value = "";
    void loadArea();
  },
  { immediate: true },
);

// 能力矩阵后到：先把第一个区域选上，否则首屏会停在「正在准备功能面板」
watch(
  areaList,
  (list) => {
    if (!activeArea.value && list.length) {
      activeArea.value = list[0].key;
    }
  },
  { immediate: true },
);

// 组件被复用于不同自定义模块时，清除旧错误态并重置加载态
watch(moduleKeyValue, () => {
  errorText.value = "";
  loading.value = false;
});

// 面板地址变了说明要重新加载：先把加载态压回去，等 iframe 真正 load 再撤掉
watch(frameSrc, (next, previous) => {
  if (next && next !== previous) {
    frameLoaded.value = false;
  }
});
</script>

<style lang="scss" scoped>
.console-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.area-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.area-head__title {
  font-size: 14px;
  font-weight: 600;
}

.area-head__actions {
  display: flex;
  gap: 8px;
}

.area-shell {
  position: relative;
  min-height: 520px;
}

.area-frame {
  width: 100%;
  height: 620px;
  border: 0;
}

.area-state {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
  justify-content: center;
  min-height: 480px;
  color: var(--el-text-color-secondary);
}

.area-loading {
  position: absolute;
  inset: 0;
  background: var(--el-bg-color);
}
</style>
