<template>
  <div class="page-container profile-page">
    <section class="profile-hero">
      <div class="profile-hero__body">
        <div class="profile-avatar">
          <el-avatar :size="72" class="profile-avatar__fallback">{{ initial }}</el-avatar>
        </div>
        <div class="profile-hero__info">
          <div class="profile-hero__title">
            <h2 class="profile-hero__name">{{ userStore.displayName }}</h2>
            <el-tag effect="light" round>{{ roleText }}</el-tag>
          </div>
          <p class="profile-hero__desc">{{ accountLine }}</p>
          <div class="profile-hero__meta">
            <span class="profile-hero__meta-item">
              <el-icon><User /></el-icon>
              管理员 ID {{ info.id || "-" }}
            </span>
            <span class="profile-hero__meta-item">
              <el-icon><Key /></el-icon>
              {{ permissionText }}
            </span>
          </div>
        </div>
      </div>

      <div class="profile-hero__actions">
        <el-button @click="openProfileDialog">编辑资料</el-button>
        <el-button type="primary" @click="openPasswordDialog">修改密码</el-button>
      </div>
    </section>

    <div class="profile-page__layout">
      <aside class="profile-page__side">
        <section class="profile-card">
          <header class="profile-card__header">
            <h3 class="profile-card__title">个人资料</h3>
          </header>

          <dl class="profile-info">
            <div v-for="item in profileInfoItems" :key="item.label" class="profile-info__item">
              <dt class="profile-info__label">
                <el-icon><component :is="item.icon" /></el-icon>
                {{ item.label }}
              </dt>
              <dd class="profile-info__value" :class="{ 'is-muted': item.muted }">
                {{ item.value }}
              </dd>
            </div>
          </dl>
        </section>

        <section class="profile-card">
          <header class="profile-card__header">
            <h3 class="profile-card__title">角色权限</h3>
            <span class="profile-card__extra">{{ permissionText }}</span>
          </header>

          <div class="profile-tags">
            <el-tag v-for="item in permissionTags" :key="item" size="small" effect="light">
              {{ item }}
            </el-tag>
            <span v-if="!permissionTags.length" class="profile-empty">未分配权限</span>
          </div>
        </section>
      </aside>

      <main class="profile-page__main">
        <section class="profile-card">
          <header class="profile-card__header">
            <h3 class="profile-card__title">账号安全</h3>
          </header>

          <div class="profile-security">
            <div v-for="item in securityItems" :key="item.key" class="profile-security__item">
              <div class="profile-security__body">
                <div class="profile-security__title">
                  <span>{{ item.title }}</span>
                  <el-tag size="small" :type="item.statusType" effect="plain">
                    {{ item.status }}
                  </el-tag>
                </div>
                <p class="profile-security__desc">{{ item.description }}</p>
              </div>
              <div class="profile-security__actions">
                <el-button v-if="item.action" link type="primary" @click="item.action.onClick">
                  {{ item.action.label }}
                </el-button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>

    <!-- 编辑资料：后端只接受 nickname，邮箱等字段在「系统设置 → 员工管理」维护 -->
    <el-dialog v-model="profileVisible" title="编辑资料" width="460px" destroy-on-close>
      <el-form ref="profileFormRef" :model="profileForm" :rules="profileRules" label-position="top">
        <el-form-item label="昵称" prop="nickname">
          <el-input
            v-model.trim="profileForm.nickname"
            maxlength="50"
            show-word-limit
            placeholder="留空则顶栏显示账号"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="profileVisible = false">取消</el-button>
        <el-button type="primary" :loading="profileSubmitting" @click="submitProfile">
          保存
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="passwordVisible" title="修改密码" width="460px" destroy-on-close>
      <el-form
        ref="passwordFormRef"
        :model="passwordForm"
        :rules="passwordRules"
        label-position="top"
      >
        <el-form-item label="当前密码" prop="current_password">
          <el-input
            v-model="passwordForm.current_password"
            type="password"
            show-password
            autocomplete="current-password"
          />
        </el-form-item>
        <el-form-item label="新密码" prop="password">
          <el-input
            v-model="passwordForm.password"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="8–64 位"
          />
        </el-form-item>
        <el-form-item label="确认新密码" prop="password_confirmation">
          <el-input
            v-model="passwordForm.password_confirmation"
            type="password"
            show-password
            autocomplete="new-password"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordVisible = false">取消</el-button>
        <el-button type="primary" :loading="passwordSubmitting" @click="submitPassword">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Key, Message, Postcard, User, UserFilled } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { authApi } from "@/api/auth";
import { useUserStore } from "@/stores";

defineOptions({ name: "AdminProfileCenter" });

const userStore = useUserStore();
const info = computed(() => userStore.userInfo);

const roleText = computed(() =>
  userStore.role === "super_admin" ? "超级管理员" : userStore.role || "管理员",
);
const accountLine = computed(() => {
  const parts = [info.value.username, info.value.email].filter(Boolean);
  return parts.join(" · ") || "-";
});
const initial = computed(() => {
  const name = String(userStore.displayName || "").trim();
  return name ? name.slice(0, 1).toUpperCase() : "A";
});

const permissionCount = computed(() => userStore.permissions.length);
const isSuperAdmin = computed(() => userStore.permissions.includes("*"));
const permissionText = computed(() => {
  if (isSuperAdmin.value) return "全部权限";
  return permissionCount.value ? `${permissionCount.value} 项权限` : "无权限";
});
/** 权限码可能有几十条，列表最多铺 12 个，其余收成 +N */
const MAX_PERMISSION_TAGS = 12;
const permissionTags = computed(() => {
  if (isSuperAdmin.value) return ["全部权限"];
  const shown = userStore.permissions.slice(0, MAX_PERMISSION_TAGS);
  const rest = permissionCount.value - shown.length;
  return rest > 0 ? [...shown, `+${rest}`] : shown;
});

const profileInfoItems = computed(() => [
  { label: "账号", value: info.value.username || "-", icon: User, muted: !info.value.username },
  {
    label: "昵称",
    value: info.value.nickname || "未设置",
    icon: UserFilled,
    muted: !info.value.nickname,
  },
  { label: "邮箱", value: info.value.email || "未绑定", icon: Message, muted: !info.value.email },
  { label: "角色", value: roleText.value, icon: Postcard, muted: false },
]);

const securityItems = computed(() => [
  {
    key: "password",
    title: "登录密码",
    status: "已设置",
    statusType: "success" as const,
    description: "定期更换密码；修改后当前登录状态保持不变。",
    action: { label: "修改密码", onClick: openPasswordDialog },
  },
  {
    key: "email",
    title: "登录邮箱",
    status: info.value.email ? "已绑定" : "未绑定",
    statusType: info.value.email ? ("success" as const) : ("warning" as const),
    description: "邮箱由管理员在「系统设置 → 员工管理」中维护，个人中心不可修改。",
    action: null,
  },
]);

/** 资料 */
const profileVisible = ref(false);
const profileSubmitting = ref(false);
const profileFormRef = ref<FormInstance>();
const profileForm = reactive({ nickname: "" });
const profileRules: FormRules = {
  nickname: [{ max: 50, message: "昵称最多 50 个字符", trigger: "blur" }],
};

function openProfileDialog() {
  profileForm.nickname = String(info.value.nickname || "");
  profileVisible.value = true;
}

async function submitProfile() {
  const valid = await profileFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  profileSubmitting.value = true;
  try {
    await userStore.updateProfile({ nickname: profileForm.nickname || null });
    ElMessage.success("资料已更新");
    profileVisible.value = false;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    profileSubmitting.value = false;
  }
}

/** 密码 */
const passwordVisible = ref(false);
const passwordSubmitting = ref(false);
const passwordFormRef = ref<FormInstance>();
const passwordForm = reactive({ current_password: "", password: "", password_confirmation: "" });

const passwordRules: FormRules = {
  current_password: [{ required: true, message: "请输入当前密码", trigger: "blur" }],
  password: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 8, max: 64, message: "新密码长度为 8–64 位", trigger: "blur" },
  ],
  password_confirmation: [
    { required: true, message: "请再次输入新密码", trigger: "blur" },
    {
      validator: (_rule, value: string, callback: (error?: Error) => void) => {
        if (value !== passwordForm.password) callback(new Error("两次输入的新密码不一致"));
        else callback();
      },
      trigger: "blur",
    },
  ],
};

function openPasswordDialog() {
  passwordForm.current_password = "";
  passwordForm.password = "";
  passwordForm.password_confirmation = "";
  passwordVisible.value = true;
}

async function submitPassword() {
  const valid = await passwordFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  passwordSubmitting.value = true;
  try {
    await authApi.updatePassword({ ...passwordForm });
    ElMessage.success("密码已更新");
    passwordVisible.value = false;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    passwordSubmitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
/* 结构照 vue3-element-admin 的 workspace/account：英雄条 + 左资料/右安全的两栏卡片 */
.profile-page {
  overflow-y: auto;
}

@media (width <= 768px) {
  .profile-hero {
    flex-direction: column;
    align-items: flex-start;
    padding: 16px;
  }

  .profile-hero__actions {
    justify-content: flex-end;
    width: 100%;
  }

  .profile-page__layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

.profile-hero,
.profile-card {
  background: var(--content-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--card-radius);
  box-shadow: var(--card-shadow);
}

.profile-hero {
  display: flex;
  flex-shrink: 0;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
}

.profile-hero__body {
  display: flex;
  gap: 16px;
  align-items: center;
  min-width: 0;
}

.profile-avatar {
  flex-shrink: 0;
}

.profile-avatar__fallback {
  font-size: 26px;
  font-weight: 600;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-color-primary) 10%, var(--content-bg));
}

.profile-hero__info {
  min-width: 0;
}

.profile-hero__title {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.profile-hero__name {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 30px;
  color: var(--el-text-color-primary);
}

.profile-hero__desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.profile-hero__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.profile-hero__meta-item {
  display: flex;
  gap: 4px;
  align-items: center;
}

.profile-hero__actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.profile-page__layout {
  display: grid;
  grid-template-columns: minmax(280px, 340px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.profile-page__side,
.profile-page__main {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.profile-card {
  padding: 18px 20px;
}

.profile-card__header {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 14px;
}

.profile-card__title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  line-height: 22px;
  color: var(--el-text-color-primary);
}

.profile-card__extra,
.profile-empty {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}

.profile-info {
  display: grid;
  gap: 10px;
  margin: 0;
}

.profile-info__item {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  min-height: 34px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.profile-info__item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.profile-info__label {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.profile-info__value {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.profile-info__value.is-muted {
  color: var(--el-text-color-placeholder);
}

.profile-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.profile-security {
  display: grid;
  gap: 4px;
}

.profile-security__item {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid var(--el-border-color-extra-light);
}

.profile-security__item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.profile-security__body {
  min-width: 0;
}

.profile-security__title {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.profile-security__desc {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.profile-security__actions {
  flex-shrink: 0;
}
</style>
