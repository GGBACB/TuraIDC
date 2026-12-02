<template>
  <ErrorPage
    status-code="500"
    label="服务异常"
    title="抱歉，服务出现异常"
    description="后端返回了未处理的错误。可以先重新加载；持续出现请把时间和操作路径反馈给运维"
    variant="error"
  >
    <template #actions>
      <el-button type="primary" :icon="Refresh" @click="reload">重新加载</el-button>
      <el-button :icon="House" @click="goHome">返回首页</el-button>
    </template>
  </ErrorPage>
</template>

<script setup lang="ts">
import { House, Refresh } from "@element-plus/icons-vue";
import ErrorPage from "./components/ErrorPage.vue";

defineOptions({ name: "Page500" });

const router = useRouter();

function reload() {
  window.location.reload();
}

function goHome() {
  router.push("/");
}
</script>
