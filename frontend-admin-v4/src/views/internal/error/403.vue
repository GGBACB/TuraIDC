<template>
  <ErrorPage
    status-code="403"
    label="无权访问"
    title="抱歉，你没有该页面的访问权限"
    description="当前账号的角色未包含这个页面的权限码；需要访问请联系超级管理员分配角色"
    variant="locked"
  >
    <template #actions>
      <el-button type="primary" :icon="House" @click="goHome">返回首页</el-button>
      <el-button :icon="Back" @click="goBack">返回上一页</el-button>
    </template>
  </ErrorPage>
</template>

<script setup lang="ts">
import { Back, House } from "@element-plus/icons-vue";
import ErrorPage from "./components/ErrorPage.vue";

defineOptions({ name: "Page403" });

const router = useRouter();

function goHome() {
  router.push("/");
}

function goBack() {
  if (window.history.length > 1) router.back();
  else router.push("/");
}
</script>
