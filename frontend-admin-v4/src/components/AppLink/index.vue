<template>
  <component :is="linkType" v-bind="linkProps(to)" @click="handleClick">
    <slot />
  </component>
</template>

<script setup lang="ts">
import { isExternal } from "@/utils/index";

/**
 * 应用内链接
 *
 * 侧边栏菜单项靠它包住 el-menu-item 才能跳转——P0 剥离模板时误删了这个组件，
 * 而 LayoutSidebarItem 仍在用 `<AppLink>`，导致所有菜单项点了没反应（未解析组件被当成
 * 普通标签渲染，不带任何导航行为）。这里按模板原实现恢复，别改成裸 router-link：
 * 外链菜单（帮助文档之类）要走 window.open，同源外链还要保留会话存储里的登录态。
 */
defineOptions({
  name: "AppLink",
  inheritAttrs: false,
});

interface AppLinkTo {
  path: string;
  meta?: {
    externalUrl?: string;
    type?: string;
  };
  query?: Record<string, unknown> | null;
}

const props = defineProps<{
  to: AppLinkTo;
}>();

const externalUrl = computed(() => (isExternal(props.to.path || "") ? props.to.path : ""));

const isExternalLink = computed(() => Boolean(externalUrl.value));

// 站内地址（同源）不能带 noopener，新页签要继承当前页签会话存储里的登录态
const isSameOriginLink = computed(() => externalUrl.value.startsWith(`${window.location.origin}/`));

const linkType = computed(() => (isExternalLink.value ? "a" : "router-link"));

/** 拼接链接属性：外链给 a 标签，内链交给 router-link */
const linkProps = (to: AppLinkTo) => {
  if (isExternalLink.value) {
    return {
      href: externalUrl.value,
      target: "_blank",
      rel: isSameOriginLink.value ? undefined : "noopener noreferrer",
    };
  }

  const { meta, ...routeTo } = to;
  void meta;
  return { to: routeTo };
};

/** 外链点击自行处理跳转，不走 router-link 的默认行为 */
function handleClick(event: MouseEvent) {
  if (!isExternalLink.value) return;

  event.preventDefault();
  event.stopPropagation();

  window.open(
    externalUrl.value,
    "_blank",
    isSameOriginLink.value ? undefined : "noopener,noreferrer",
  );
}
</script>
