<template>
  <div class="page-container">
    <!-- 上游域的两个系统开关：与插件配置表单同一套字段结构，说明独占一行 -->
    <el-card v-if="activeDomain === 'upstream'" class="panel-card" shadow="never">
      <div class="panel-card__grid">
        <div class="plugin-field">
          <span class="plugin-field__label">上游面板同源检测</span>
          <div class="plugin-field__control">
            <el-switch
              v-model="originCheckEnabled"
              :loading="panelSettingsLoading || originCheckSaving"
              :disabled="!canManageSettings"
              @change="saveOriginCheck"
            />
          </div>
          <p class="plugin-field__desc">
            开启后仅接受与本系统供应商接口同源的实例面板请求地址；上游为二次对接（面板片段指向再上游域名）时可关闭，关闭仅放宽域名比对，请求地址仍须是同系统动作路由。
          </p>
        </div>
        <div class="plugin-field">
          <span class="plugin-field__label">面板区域首屏预热</span>
          <div class="plugin-field__control">
            <el-switch
              v-model="areaPreloadAllEnabled"
              :loading="panelSettingsLoading || areaPreloadAllSaving"
              :disabled="!canManageSettings"
              @change="saveAreaPreloadAll"
            />
          </div>
          <p class="plugin-field__desc">
            开启后进入控制台就把所有自定义面板（魔方兼容 tab）一起加载好，切换 tab
            无需等待；关闭后只加载第一个面板，其余切到时才加载，可避免多个面板同时加载占用首屏带宽。
          </p>
        </div>
      </div>
    </el-card>

    <el-card class="plugins-card" shadow="never">
      <div class="plugins-toolbar">
        <el-button v-if="canManagePlugins" type="primary" :loading="scanning" @click="scanPlugins">
          扫描插件
        </el-button>
        <div class="plugins-toolbar__right">
          <el-radio-group v-model="viewMode" size="small">
            <el-radio-button value="card">卡片</el-radio-button>
            <el-radio-button value="table">列表</el-radio-button>
          </el-radio-group>
        </div>
      </div>

      <div v-loading="loading" class="plugins-body">
        <el-empty
          v-if="!loading && !plugins.length"
          description="当前目录没有可安装插件"
          :image-size="90"
        />

        <section v-else-if="viewMode === 'card'" class="plugin-grid">
          <article v-for="plugin in plugins" :key="`${plugin.domain}:${plugin.slug}`" class="plugin-card">
            <div class="plugin-card__main">
              <div class="plugin-card__icon">{{ domainLabel(plugin.domain).slice(0, 1) }}</div>
              <div class="plugin-card__body">
                <div class="plugin-card__title">
                  <strong>{{ plugin.name }}</strong>
                  <el-tag :type="statusTagType(plugin)" effect="light" size="small">
                    {{ pluginStatusText(plugin) }}
                  </el-tag>
                </div>
                <p class="plugin-card__slug">{{ plugin.slug }} / {{ plugin.key }}</p>
                <div class="plugin-card__meta">
                  <span>{{ domainLabel(plugin.domain) }}</span>
                  <span>v{{ plugin.version || "-" }}</span>
                  <el-tag
                    v-if="plugin.latest_runtime_log"
                    :type="runtimeStatusType(plugin)"
                    effect="light"
                    size="small"
                  >
                    {{ latestRuntimeText(plugin) }}
                  </el-tag>
                </div>
              </div>
            </div>
            <div class="plugin-card__actions">
              <PluginActions
                :plugin="plugin"
                :action-loading="actionLoading"
                :can-manage="canManagePlugins"
                :can-test="canTestPlugins"
                :enable-reason="enableDisabledReason(plugin)"
                @install="installPlugin(plugin)"
                @config="openConfig(plugin)"
                @disable="disablePlugin(plugin)"
                @enable="enablePlugin(plugin)"
                @health="healthCheck(plugin)"
                @logs="openRuntimeLogs(plugin)"
                @delete="deletePlugin(plugin)"
              />
            </div>
          </article>
        </section>

        <div v-else class="plugins-table-wrapper">
          <el-table class="page-table" :data="plugins" row-key="slug" height="100%" border>
            <el-table-column label="插件" min-width="220">
              <template #default="scope">
                <div class="cell-main">
                  <div class="cell-main__text">
                    <span class="cell-main__title">{{ scope.row.name }}</span>
                    <span class="cell-main__sub">{{ scope.row.slug }} / {{ scope.row.key }}</span>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="功能域" min-width="130">
              <template #default="scope">{{ domainLabel(scope.row.domain) }}</template>
            </el-table-column>
            <el-table-column label="版本" min-width="100">
              <template #default="scope">v{{ scope.row.version || "-" }}</template>
            </el-table-column>
            <el-table-column label="状态" min-width="110" align="center">
              <template #default="scope">
                <el-tag :type="statusTagType(scope.row)" effect="light" size="small">
                  {{ pluginStatusText(scope.row) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="最近运行" min-width="160">
              <template #default="scope">
                <el-tag
                  v-if="scope.row.latest_runtime_log"
                  :type="runtimeStatusType(scope.row)"
                  effect="light"
                  size="small"
                >
                  {{ latestRuntimeText(scope.row) }}
                </el-tag>
                <span v-else class="cell-sub">暂无运行记录</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="360" fixed="right">
              <template #default="scope">
                <PluginActions
                  :plugin="(scope.row as unknown as PluginActionTarget)"
                  :action-loading="actionLoading"
                  :can-manage="canManagePlugins"
                  :can-test="canTestPlugins"
                  :enable-reason="enableDisabledReason(scope.row)"
                  @install="installPlugin(scope.row)"
                  @config="openConfig(scope.row)"
                  @disable="disablePlugin(scope.row)"
                  @enable="enablePlugin(scope.row)"
                  @health="healthCheck(scope.row)"
                  @logs="openRuntimeLogs(scope.row)"
                  @delete="deletePlugin(scope.row)"
                />
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-card>

    <el-drawer
      v-model="configVisible"
      :size="560"
      :title="currentPlugin ? `${currentPlugin.name} 管理` : '插件管理'"
      destroy-on-close
    >
      <div v-if="configLoading" v-loading="true" class="config-loading" element-loading-text="正在加载插件配置" />
      <template v-else-if="currentPlugin">
        <dl class="plugin-detail">
          <div>
            <dt>插件目录</dt>
            <dd>{{ currentPlugin.slug }}</dd>
          </div>
          <div>
            <dt>业务标识</dt>
            <dd>{{ currentPlugin.key }}</dd>
          </div>
          <div>
            <dt>入口类</dt>
            <dd>{{ currentPlugin.entry_class || "-" }}</dd>
          </div>
          <div>
            <dt>安装时间</dt>
            <dd>{{ formatDateTime(currentPlugin.installed_at) }}</dd>
          </div>
        </dl>

        <div class="plugin-config">
          <template v-for="field in visibleSchema" :key="field.key">
            <button
              v-if="field.type === 'divider' && field.collapsible"
              type="button"
              class="config-section"
              :aria-expanded="!collapsedSections[field.key]"
              @click="toggleSection(field.key)"
            >
              <el-icon :class="{ 'is-expanded': !collapsedSections[field.key] }">
                <ArrowRight />
              </el-icon>
              <span class="config-section__title">{{ fieldLabel(field) }}</span>
              <span class="config-section__hint">
                {{ collapsedSections[field.key] ? "展开配置" : "收起" }}
              </span>
            </button>
            <div v-else-if="field.type === 'divider'" class="config-divider">
              {{ fieldLabel(field) }}
            </div>
            <el-alert
              v-else-if="field.type === 'notice'"
              v-show="!isSectionCollapsed(field)"
              class="config-notice"
              :type="noticeType(field)"
              :closable="false"
              :title="plainText(field.content || field.description || fieldLabel(field))"
            />
            <div
              v-else
              v-show="!isSectionCollapsed(field)"
              class="plugin-field"
              :class="{ 'plugin-field--switch': field.type === 'switch' }"
            >
              <span class="plugin-field__label" :class="{ 'is-required': field.required }">
                {{ fieldLabel(field) }}
              </span>
              <p v-if="fieldDescription(field)" class="plugin-field__desc">{{ fieldDescription(field) }}</p>
              <div class="plugin-field__control" :class="fieldControlClass(field)">
                <el-switch
                  v-if="field.type === 'switch'"
                  v-model="configForm[field.key]"
                  :disabled="!canManagePlugins || field.disabled"
                />
                <el-select
                  v-else-if="field.type === 'select' || field.type === 'multi_select'"
                  v-model="configForm[field.key]"
                  :multiple="field.type === 'multi_select'"
                  :placeholder="fieldPlaceholder(field)"
                  :disabled="!canManagePlugins || field.disabled"
                  clearable
                >
                  <el-option
                    v-for="option in fieldOptions(field)"
                    :key="String(option.value)"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
                <el-radio-group
                  v-else-if="field.type === 'radio'"
                  v-model="configForm[field.key]"
                  :disabled="!canManagePlugins || field.disabled"
                >
                  <el-radio-button
                    v-for="option in fieldOptions(field)"
                    :key="String(option.value)"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </el-radio-button>
                </el-radio-group>
                <el-checkbox-group
                  v-else-if="field.type === 'checkbox'"
                  v-model="configForm[field.key]"
                  :disabled="!canManagePlugins || field.disabled"
                >
                  <el-checkbox
                    v-for="option in fieldOptions(field)"
                    :key="String(option.value)"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </el-checkbox>
                </el-checkbox-group>
                <el-input-number
                  v-else-if="field.type === 'number'"
                  v-model="configForm[field.key]"
                  :min="field.min ?? 0"
                  :max="field.max"
                  :step="field.step"
                  :placeholder="fieldPlaceholder(field)"
                  :disabled="!canManagePlugins || field.disabled"
                  controls-position="right"
                />
                <el-input v-else-if="field.type === 'readonly'" :model-value="readonlyValue(field)" readonly />
                <div v-else-if="isSmtpAccountsField(field)" class="smtp-manager">
                  <div v-if="smtpAccounts.length" class="smtp-list">
                    <div
                      v-for="(account, index) in smtpAccounts"
                      :key="`${account.__index ?? 'new'}-${index}`"
                      class="smtp-item"
                    >
                      <div class="smtp-item__main">
                        <div class="smtp-item__title">
                          <strong>{{ account.host || "-" }}</strong>
                          <el-tag
                            :type="account.enabled === false ? 'info' : 'success'"
                            effect="light"
                            size="small"
                          >
                            {{ account.enabled === false ? "已暂停" : "已开启" }}
                          </el-tag>
                        </div>
                        <div class="smtp-item__meta">
                          <span>{{ account.username || "-" }}</span>
                          <span>端口 {{ account.port || "-" }}</span>
                          <span>{{ account.encryption || "自动加密" }}</span>
                          <span>
                            {{
                              account.password_configured || account.password
                                ? "密码已配置"
                                : "密码未配置"
                            }}
                          </span>
                        </div>
                      </div>
                      <el-dropdown
                        v-if="smtpAccountActions(account).length"
                        trigger="click"
                        @command="(command: string) => handleSmtpAccountAction(command, index)"
                      >
                        <el-button link :icon="MoreFilled" />
                        <template #dropdown>
                          <el-dropdown-menu>
                            <el-dropdown-item
                              v-for="action in smtpAccountActions(account)"
                              :key="action.value"
                              :command="action.value"
                            >
                              {{ action.label }}
                            </el-dropdown-item>
                          </el-dropdown-menu>
                        </template>
                      </el-dropdown>
                    </div>
                  </div>
                  <el-empty v-else description="暂无 SMTP 账号" :image-size="60" />
                  <el-button
                    v-if="canManagePlugins"
                    class="smtp-add"
                    @click="openSmtpAccountDialog()"
                  >
                    添加账号
                  </el-button>
                </div>
                <div v-else-if="isSecretTextareaField(field)" class="secret-textarea">
                  <el-input
                    v-model="configForm[field.key]"
                    type="textarea"
                    :autosize="{ minRows: textareaMinRows(field), maxRows: 10 }"
                    :placeholder="fieldPlaceholder(field)"
                    :disabled="!canManagePlugins || field.disabled"
                    @focus="handleSecretFocus(field)"
                  />
                  <el-button
                    v-if="fieldHasSecretValue(field) && canRevealSecrets"
                    link
                    type="primary"
                    :loading="revealingFields[field.key]"
                    @click="toggleSecretVisibility(field)"
                  >
                    {{ isSecretVisible(field) ? "隐藏" : "显示" }}
                  </el-button>
                </div>
                <el-input
                  v-else-if="field.type === 'textarea' || field.type === 'json'"
                  v-model="configForm[field.key]"
                  type="textarea"
                  :autosize="{ minRows: textareaMinRows(field), maxRows: 10 }"
                  :placeholder="fieldPlaceholder(field)"
                  :disabled="!canManagePlugins || field.disabled"
                />
                <el-input
                  v-else-if="isSecretField(field)"
                  v-model="configForm[field.key]"
                  :type="isSecretVisible(field) ? 'text' : 'password'"
                  :placeholder="fieldPlaceholder(field)"
                  :disabled="!canManagePlugins || field.disabled"
                  @focus="handleSecretFocus(field)"
                >
                  <template v-if="fieldHasSecretValue(field)" #suffix>
                    <el-button
                      v-if="canRevealSecrets"
                      link
                      :loading="revealingFields[field.key]"
                      @click.stop="toggleSecretVisibility(field)"
                    >
                      {{ isSecretVisible(field) ? "隐藏" : "显示" }}
                    </el-button>
                  </template>
                </el-input>
                <el-input
                  v-else
                  v-model="configForm[field.key]"
                  :type="inputType(field)"
                  :placeholder="fieldPlaceholder(field)"
                  :disabled="!canManagePlugins || field.disabled"
                />
              </div>
            </div>
          </template>
        </div>
      </template>

      <template #footer>
        <el-button @click="configVisible = false">关闭</el-button>
        <el-button v-if="canManagePlugins" type="primary" :loading="savingConfig" @click="saveConfig">
          保存配置
        </el-button>
      </template>
    </el-drawer>

    <el-dialog
      v-model="testVisible"
      :title="currentPlugin ? `${currentPlugin.name} 测试` : '插件测试'"
      width="560px"
      destroy-on-close
    >
      <template v-if="currentPlugin">
        <section v-if="currentPlugin.domain === 'sms'" class="test-section">
          <div class="test-section__head">
            <strong>发送测试短信</strong>
            <span>通过系统短信驱动发送一条验证码测试短信</span>
          </div>
          <el-input v-model="smsTestPhone" placeholder="请输入手机号码" maxlength="20" />
          <el-button class="test-section__btn" :loading="smsTesting" @click="sendTestSms">
            发送测试短信
          </el-button>
        </section>

        <section v-else-if="currentPlugin.domain === 'mail'" class="test-section">
          <div class="test-section__head">
            <strong>发送测试邮件</strong>
            <span>通过系统邮件驱动发送一封验证码测试邮件</span>
          </div>
          <el-input v-model="systemEmailTestTo" placeholder="请输入收件人邮箱" />
          <el-button class="test-section__btn" :loading="emailTesting" @click="sendSystemTestEmail">
            发送测试邮件
          </el-button>
        </section>

        <section v-else-if="currentPlugin.domain === 'verification'" class="test-section">
          <div class="test-section__head">
            <strong>创建测试认证任务</strong>
            <span>将真实创建一条认证任务，测试结果只返回不保存</span>
          </div>
          <el-input v-model="verificationTestForm.real_name" placeholder="请输入测试姓名" maxlength="64" />
          <el-input v-model="verificationTestForm.card_no" placeholder="请输入测试身份证号" maxlength="32" />
          <el-button class="test-section__btn" :loading="verificationTesting" @click="runVerificationTest">
            创建测试任务
          </el-button>
          <div v-if="verificationTestResult" class="test-result">
            <div class="test-result__row">
              <span class="test-result__label">认证链接</span>
              <el-input :model-value="String(verificationTestResult.verify_url || '')" readonly />
              <el-button link type="primary" @click="copyText(String(verificationTestResult.verify_url || ''))">
                复制
              </el-button>
            </div>
            <div v-if="verificationTestResult.task_no" class="test-result__row">
              <span class="test-result__label">任务编号</span>
              <span>{{ verificationTestResult.task_no }}</span>
            </div>
          </div>
        </section>

        <section v-else-if="currentPlugin.domain === 'payment'" class="test-section">
          <div class="test-section__head">
            <strong>创建测试支付订单</strong>
            <span>真实创建一笔 0.01 元测试订单，测试结果只返回不保存</span>
          </div>
          <el-button class="test-section__btn" :loading="paymentTesting" @click="runPaymentTest">
            创建 0.01 元测试订单
          </el-button>
          <div v-if="paymentTestResult" class="test-result">
            <div class="test-result__row">
              <span class="test-result__label">支付链接</span>
              <el-input :model-value="String(paymentTestResult.qr_code || '')" readonly />
              <el-button link type="primary" @click="copyText(String(paymentTestResult.qr_code || ''))">
                复制
              </el-button>
            </div>
            <div v-if="paymentTestResult.out_trade_no" class="test-result__row">
              <span class="test-result__label">测试单号</span>
              <span>{{ paymentTestResult.out_trade_no }}</span>
            </div>
          </div>
        </section>

        <section v-else-if="currentPlugin.domain === 'captcha'" class="test-section">
          <div class="test-section__head">
            <strong>真人验证测试</strong>
            <span>弹出验证码由管理员真人完成，走完整验证链路</span>
          </div>
          <el-button class="test-section__btn" :loading="captchaTesting" @click="runCaptchaTest">
            弹出验证码并测试
          </el-button>
          <div v-if="captchaTestResult" class="test-result">
            <div class="test-result__row">
              <span class="test-result__label">验证结果</span>
              <el-tag :type="captchaTestResult.verified ? 'success' : 'danger'" effect="light">
                {{ captchaTestResult.verified ? "验证通过" : "验证失败" }}
              </el-tag>
            </div>
            <div v-if="captchaTestResult.message" class="test-result__row">
              <span>{{ captchaTestResult.message }}</span>
            </div>
            <div v-if="captchaTestResult.error_type" class="test-result__row">
              <span class="test-result__label">诊断</span>
              <span>{{ captchaTestResult.error_type }}</span>
            </div>
          </div>
        </section>

        <section v-else-if="currentPlugin.domain === 'upstream'" class="test-section">
          <div class="test-section__head">
            <strong>连接测试</strong>
            <span>解析插件声明的第一个能力，验证上游插件加载正常</span>
          </div>
          <el-button class="test-section__btn" :loading="connectionTesting" @click="runConnectionTest">
            开始连接测试
          </el-button>
          <div v-if="connectionTestResult" class="test-result">
            <div class="test-result__row">
              <span class="test-result__label">连接状态</span>
              <el-tag :type="connectionTestResult.healthy ? 'success' : 'danger'" effect="light">
                {{ connectionTestResult.healthy ? "连接正常" : "连接异常" }}
              </el-tag>
            </div>
            <div v-if="connectionTestResult.capability" class="test-result__row">
              <span class="test-result__label">能力</span>
              <span>{{ connectionTestResult.capability }}</span>
            </div>
            <div v-if="connectionTestResult.message" class="test-result__row">
              <span>{{ connectionTestResult.message }}</span>
            </div>
          </div>
        </section>

        <el-empty v-else description="该功能域只提供加载检测" :image-size="70" />
      </template>
    </el-dialog>

    <el-dialog
      v-model="smtpAccountDialogVisible"
      :title="editingSmtpAccountIndex >= 0 ? '编辑 SMTP 账号' : '添加 SMTP 账号'"
      width="520px"
      destroy-on-close
    >
      <div class="plugin-field">
        <span class="plugin-field__label">SMTP 主机</span>
        <el-input v-model="smtpAccountForm.host" placeholder="例如 smtp.example.com" />
      </div>
      <div class="plugin-field">
        <span class="plugin-field__label">SMTP 端口</span>
        <el-input-number v-model="smtpAccountForm.port" :min="1" :max="65535" controls-position="right" />
      </div>
      <div class="plugin-field">
        <span class="plugin-field__label">账号</span>
        <el-input v-model="smtpAccountForm.username" placeholder="完整邮箱地址，例如 no-reply@example.com" />
      </div>
      <div class="plugin-field">
        <span class="plugin-field__label">密码</span>
        <el-input
          v-model="smtpAccountForm.password"
          type="password"
          show-password
          :placeholder="
            editingSmtpAccountIndex >= 0 && smtpAccountForm.password_configured
              ? '已配置，留空表示不修改'
              : 'SMTP 密码或邮箱授权码'
          "
        />
      </div>
      <div class="plugin-field">
        <span class="plugin-field__label">发件名称</span>
        <el-input v-model="smtpAccountForm.from_name" placeholder="收件人看到的发件人名称，例如图拉云" />
      </div>
      <div class="plugin-field">
        <span class="plugin-field__label">加密方式</span>
        <el-select v-model="smtpAccountForm.encryption" clearable style="width: 200px">
          <el-option label="自动" value="" />
          <el-option label="SSL" value="ssl" />
          <el-option label="TLS" value="tls" />
          <el-option label="无" value="none" />
        </el-select>
      </div>
      <div class="plugin-field plugin-field--switch">
        <span class="plugin-field__label">状态</span>
        <el-switch v-model="smtpAccountForm.enabled" />
      </div>
      <template #footer>
        <el-button @click="smtpAccountDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingConfig" @click="confirmSmtpAccount">保存账号</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="emailTestVisible" title="发送测试邮件" width="480px" destroy-on-close>
      <div class="plugin-field">
        <span class="plugin-field__label">收件人邮箱</span>
        <el-input v-model="emailTestForm.to" placeholder="请输入收件人邮箱" @input="emailTestError = ''" />
        <p v-if="emailTestError" class="plugin-field__desc plugin-field__desc--error">
          {{ emailTestError }}
        </p>
      </div>
      <template #footer>
        <el-button @click="emailTestVisible = false">取消</el-button>
        <el-button type="primary" :loading="emailTesting" @click="sendTestEmail">发送测试</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
/* eslint-disable @typescript-eslint/no-explicit-any -- 插件配置值的类型由后端 schema 决定，页面侧只能按字段动态渲染 */
import { ArrowRight, MoreFilled } from "@element-plus/icons-vue";
import { useRoute, useRouter } from "vue-router";
import {
  panelSettingsApi,
  pluginsApi,
  SystemPermissions,
  type IntegrationPluginConfigSchema,
  type IntegrationPluginDomain,
  type IntegrationPluginRecord,
  type IntegrationPluginTestResult,
  type IntegrationPluginTestResultData,
} from "@/api/system";
import { useLoginCaptcha } from "@/composables/useLoginCaptcha";
import { useViewMode } from "@/composables/useViewMode";
import PluginActions from "./components/PluginActions.vue";
import type { PluginActionTarget } from "./components/PluginActions.vue";
import { formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

defineOptions({ name: "AdminIntegrationPlugins" });

interface SmtpAccountForm {
  __index: number | null;
  host: string;
  port: number;
  username: string;
  password: string;
  from_name: string;
  encryption: string;
  enabled: boolean;
  password_configured: boolean;
}

type ConfigSchemaField = IntegrationPluginConfigSchema & { __section: string | null };

/** el-table 的行在模板里是 DefaultRow，页面辅助函数按结构取值 */
type PluginRow = Record<string, any>;

const DOMAIN_LABELS: Record<IntegrationPluginDomain, string> = {
  captcha: "人机验证",
  verification: "实名认证",
  payment: "支付渠道",
  mail: "邮件发送",
  sms: "短信发送",
  upstream: "上游开通",
  addons: "功能扩展",
};

/** 这些域同一时间只能启用一个插件，启用第二个要在按钮上给出原因 */
const SINGLE_ENABLED_DOMAINS = new Set<IntegrationPluginDomain>([
  "captcha",
  "verification",
  "mail",
  "sms",
]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@][^\s.@]*\.[^\s@]+$/;
const MASKED_SECRET_VALUE = "********";

const route = useRoute();
const router = useRouter();
const { mode: viewMode } = useViewMode("card");

const activeDomain = ref<IntegrationPluginDomain>(resolveRouteDomain());
const plugins = ref<IntegrationPluginRecord[]>([]);
const loading = ref(false);
const scanning = ref(false);
const actionLoading = ref("");
const savingConfig = ref(false);
const configVisible = ref(false);
const configLoading = ref(false);
const currentPlugin = ref<IntegrationPluginRecord | null>(null);
const configForm = reactive<Record<string, any>>({});
const collapsedSections = ref<Record<string, boolean>>({});

// 密钥状态用 reactive 存放：按字段 key 增删，不需要替换整个对象
// 密钥字段状态按 field.key 增删，用 reactive 承载，不整对象替换
const revealedFields = reactive<Record<string, boolean>>({});
const revealedValues = reactive<Record<string, string>>({});
const dirtyFields = reactive<Record<string, boolean>>({});
const revealingFields = reactive<Record<string, boolean>>({});

const smtpAccountDialogVisible = ref(false);
const editingSmtpAccountIndex = ref(-1);
const smtpAccountForm = reactive<SmtpAccountForm>({
  __index: null,
  host: "",
  port: 465,
  username: "",
  password: "",
  from_name: "",
  encryption: "",
  enabled: true,
  password_configured: false,
});

const panelSettingsLoading = ref(false);
const originCheckEnabled = ref(true);
const originCheckSaving = ref(false);
const areaPreloadAllEnabled = ref(true);
const areaPreloadAllSaving = ref(false);

const testVisible = ref(false);
const testSequence = ref(0);
const smsTestPhone = ref("");
const smsTesting = ref(false);
const systemEmailTestTo = ref("");
const emailTesting = ref(false);
const emailTestVisible = ref(false);
const emailTestForm = reactive({ to: "" });
const emailTestError = ref("");
const testingAccountIndex = ref(-1);
const verificationTestForm = reactive({ real_name: "", card_no: "" });
const verificationTesting = ref(false);
const verificationTestResult = ref<IntegrationPluginTestResultData | null>(null);
const paymentTesting = ref(false);
const paymentTestResult = ref<IntegrationPluginTestResultData | null>(null);
const captchaTesting = ref(false);
const captchaTestResult = ref<IntegrationPluginTestResultData | null>(null);
const connectionTesting = ref(false);
const connectionTestResult = ref<IntegrationPluginTestResultData | null>(null);

const { verify: openCaptchaVerify } = useLoginCaptcha();

const canManagePlugins = computed(() => hasPerm(SystemPermissions.INTEGRATION_PLUGIN_MANAGE));
const canTestPlugins = computed(() => hasPerm(SystemPermissions.INTEGRATION_PLUGIN_TEST));
const canRevealSecrets = computed(() => hasPerm(SystemPermissions.INTEGRATION_PLUGIN_SECRET_REVEAL));
const canManageSettings = computed(() => hasPerm(SystemPermissions.SETTINGS_MANAGE));

const currentSchema = computed(() => currentPlugin.value?.config_schema || []);
const smtpAccounts = computed<SmtpAccountForm[]>(() =>
  Array.isArray(configForm.accounts) ? configForm.accounts : [],
);

/**
 * 给每个字段标注所属的可折叠分组，并把 notice 提示提到分节顶部。
 *
 * 分组规则：标了 collapsible 的 divider，其后直到下一个 divider 的字段都归入该分组；
 * 普通 divider 清空归属。divider 自身永远可见——它就是折叠开关。
 * notice 前置是因为它是整段配置的说明，夹在两个字段中间读起来像某一个字段的备注。
 */
const visibleSchema = computed<ConfigSchemaField[]>(() => {
  const result: ConfigSchemaField[] = [];
  let sectionKey: string | null = null;
  let sectionFields: ConfigSchemaField[] = [];

  const flushSection = () => {
    if (!sectionFields.length) return;
    result.push(
      ...sectionFields.filter((field) => field.type === "notice"),
      ...sectionFields.filter((field) => field.type !== "notice"),
    );
    sectionFields = [];
  };

  currentSchema.value
    .filter((field) => isFieldVisible(field))
    .forEach((field) => {
      if (field.type === "divider") {
        flushSection();
        sectionKey = field.collapsible ? field.key : null;
        result.push({ ...field, __section: null });
        return;
      }
      sectionFields.push({ ...field, __section: sectionKey });
    });
  flushSection();

  return result;
});

onMounted(() => {
  void loadPlugins();
  void loadPanelSettings();
});

/** 域名由路由最后一段决定：每个域都是独立路由，页签状态不需要额外存 */
function isDomain(value: unknown): value is IntegrationPluginDomain {
  return typeof value === "string" && value in DOMAIN_LABELS;
}

function resolveRouteDomain(): IntegrationPluginDomain {
  const segment = route.path.split("/").filter(Boolean).pop() || "";
  if (isDomain(segment)) return segment;
  const query = Array.isArray(route.query.domain) ? route.query.domain[0] : route.query.domain;
  return isDomain(query) ? query : "captcha";
}

watch(
  () => [route.path, route.query.domain],
  () => {
    const next = resolveRouteDomain();
    if (next === activeDomain.value) return;
    activeDomain.value = next;
    void loadPlugins();
    void loadPanelSettings();
  },
);

watch(testVisible, (visible) => {
  if (!visible) resetTestResults();
});

async function loadPlugins(): Promise<void> {
  loading.value = true;
  try {
    const response = await pluginsApi.list({ domain: activeDomain.value });
    plugins.value = response.list || [];
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    loading.value = false;
  }
}

/** 上游两个面板开关都在 system 分组，一次读回来，不为两个布尔值打两遍 */
async function loadPanelSettings(): Promise<void> {
  if (activeDomain.value !== "upstream") return;

  panelSettingsLoading.value = true;
  try {
    const response = await panelSettingsApi.list({ group: "system", page: 1, page_size: 100 });
    const list = response.list || [];
    const read = (key: string): boolean | null => {
      const item = list.find((entry) => entry.key === key);
      const raw = item ? item.value : null;
      return raw === null || raw === "" ? null : [true, 1, "1", "true", "on"].includes(raw as string);
    };
    const originCheck = read("console_module_origin_check_enabled");
    if (originCheck !== null) originCheckEnabled.value = originCheck;
    const preloadAll = read("console_area_preload_all_enabled");
    if (preloadAll !== null) areaPreloadAllEnabled.value = preloadAll;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    panelSettingsLoading.value = false;
  }
}

async function savePanelSetting(
  key: string,
  value: string | number | boolean,
  successText: string,
): Promise<void> {
  await panelSettingsApi.save({ group: "system", settings: { [key]: value ? 1 : 0 } });
  ElMessage.success(successText);
}

async function saveOriginCheck(value: string | number | boolean): Promise<void> {
  if (!canManageSettings.value) {
    ElMessage.warning("当前账号无系统设置权限");
    originCheckEnabled.value = !value;
    return;
  }
  originCheckSaving.value = true;
  try {
    await savePanelSetting(
      "console_module_origin_check_enabled",
      value,
      value ? "已开启上游面板同源检测" : "已关闭上游面板同源检测",
    );
  } catch {
    originCheckEnabled.value = !value;
  } finally {
    originCheckSaving.value = false;
  }
}

async function saveAreaPreloadAll(value: string | number | boolean): Promise<void> {
  if (!canManageSettings.value) {
    ElMessage.warning("当前账号无系统设置权限");
    areaPreloadAllEnabled.value = !value;
    return;
  }
  areaPreloadAllSaving.value = true;
  try {
    await savePanelSetting(
      "console_area_preload_all_enabled",
      value,
      value ? "已开启面板区域首屏预热" : "已关闭面板区域首屏预热",
    );
  } catch {
    areaPreloadAllEnabled.value = !value;
  } finally {
    areaPreloadAllSaving.value = false;
  }
}

async function scanPlugins(): Promise<void> {
  if (!canManagePlugins.value) {
    ElMessage.warning("当前账号无插件管理权限");
    return;
  }
  scanning.value = true;
  try {
    const response = await pluginsApi.scan({ domain: activeDomain.value });
    plugins.value = response.list || [];
    ElMessage.success("插件目录扫描完成");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    scanning.value = false;
  }
}

async function runAction(
  plugin: PluginRow,
  action: string,
  callback: () => Promise<void>,
): Promise<void> {
  actionLoading.value = `${plugin.domain}:${plugin.slug}:${action}`;
  try {
    await callback();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    actionLoading.value = "";
  }
}

async function installPlugin(plugin: PluginRow): Promise<void> {
  if (!canManagePlugins.value) return;
  await runAction(plugin, "install", async () => {
    const installed = await pluginsApi.install({ domain: plugin.domain, slug: plugin.slug });
    ElMessage.success("插件安装成功");
    await loadPlugins();
    if (installed.id) openConfig(installed);
  });
}

function enableDisabledReason(plugin: PluginRow): string {
  const apiReason =
    typeof plugin.enable_disabled_reason === "string" ? plugin.enable_disabled_reason.trim() : "";
  if (apiReason) return apiReason;
  if (plugin.is_enabled || !SINGLE_ENABLED_DOMAINS.has(plugin.domain)) return "";

  const currentId = String(plugin.id ?? "");
  const enabledPlugin = plugins.value.find(
    (item) => item.domain === plugin.domain && item.is_enabled && String(item.id ?? "") !== currentId,
  );
  return enabledPlugin
    ? `当前功能域已启用「${enabledPlugin.name}」，请先停用后再启用其他插件`
    : "";
}

async function enablePlugin(plugin: PluginRow): Promise<void> {
  if (!canManagePlugins.value || !plugin.id) return;
  const reason = enableDisabledReason(plugin);
  if (reason) {
    ElMessage.warning(reason);
    return;
  }
  await runAction(plugin, "enable", async () => {
    await pluginsApi.setEnabled(plugin.id as number | string, true);
    ElMessage.success("插件已启用");
    await loadPlugins();
  });
}

async function disablePlugin(plugin: PluginRow): Promise<void> {
  if (!canManagePlugins.value || !plugin.id) return;
  await runAction(plugin, "disable", async () => {
    await pluginsApi.setEnabled(plugin.id as number | string, false);
    ElMessage.success("插件已停用");
    await loadPlugins();
  });
}

const BINDING_LABELS: Record<string, string> = {
  integration_plugin_bindings: "插件绑定",
  supplier_plugin_bindings: "供应商绑定",
  product_upstream_bindings: "商品上游绑定",
  service_upstream_bindings: "实例上游绑定",
};

function bindingSummary(plugin: PluginRow): string {
  return Object.entries(plugin.binding_counts || {})
    .filter(([, count]) => Number(count) > 0)
    .map(([table, count]) => `${BINDING_LABELS[table] || table} ${count} 条`)
    .join("、");
}

async function deletePlugin(plugin: PluginRow): Promise<void> {
  if (!canManagePlugins.value || !plugin.id) return;

  // 仍被业务引用的插件卸载会硬删绑定关系且不可恢复，必须让管理员先看到影响范围
  const summary = bindingSummary(plugin);
  const force = Number(plugin.business_reference_count || 0) > 0 || summary !== "";
  const confirmed = await ElMessageBox.confirm(
    force
      ? `插件「${plugin.name}」仍被业务数据引用${summary ? `（${summary}）` : ""}。卸载会一并删除这些绑定关系且无法恢复，确定继续吗？`
      : `确定删除插件「${plugin.name}」的安装记录和配置吗？插件目录文件不会被删除。`,
    force ? "强制卸载插件" : "删除插件",
    {
      confirmButtonText: force ? "强制卸载" : "确认删除",
      cancelButtonText: "取消",
      type: "warning",
    },
  ).catch(() => false);
  if (!confirmed) return;

  await runAction(plugin, "delete", async () => {
    await pluginsApi.remove(plugin.id as number | string, force);
    ElMessage.success("插件已删除");
    await loadPlugins();
    if (String(currentPlugin.value?.id ?? "") === String(plugin.id)) configVisible.value = false;
  });
}

async function healthCheck(plugin: PluginRow): Promise<void> {
  if (!canTestPlugins.value || !plugin.id) return;
  const sequence = ++testSequence.value;
  await runAction(plugin, "health", async () => {
    const result = await pluginsApi.healthCheck(plugin.id as number | string);
    if (sequence !== testSequence.value) return;
    const healthy = result.detail?.result?.healthy !== false;
    if (!healthy) {
      ElMessage.error(String(result.message || "插件检测失败"));
      return;
    }
    ElMessage.success(String(result.message || "插件加载正常"));
    await openTest(plugin, sequence);
  });
}

function supportsSystemTest(domain: IntegrationPluginDomain): boolean {
  return ["mail", "sms", "verification", "payment", "captcha", "upstream"].includes(domain);
}

async function openTest(plugin: PluginRow, sequence?: number): Promise<void> {
  if (!plugin.id || !supportsSystemTest(plugin.domain)) return;
  try {
    const detail = await pluginsApi.detail(plugin.id);
    if (sequence !== undefined && sequence !== testSequence.value) return;
    if (String(detail.id ?? "") !== String(plugin.id)) return;
    currentPlugin.value = detail;
    resetTestResults();
    testVisible.value = true;
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function openConfig(plugin: PluginRow): Promise<void> {
  if (!plugin.id) return;

  currentPlugin.value = plugin as IntegrationPluginRecord;
  // 切换插件时先清空折叠状态，避免沿用上一个插件的展开情况
  collapsedSections.value = {};
  fillConfigForm(plugin);
  initCollapsedSections();
  resetTestResults();
  configLoading.value = true;
  configVisible.value = true;

  try {
    const detail = await pluginsApi.detail(plugin.id);
    currentPlugin.value = detail;
    fillConfigForm(detail);
    initCollapsedSections();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    configLoading.value = false;
  }
}

function resetTestResults(): void {
  verificationTestResult.value = null;
  paymentTestResult.value = null;
  captchaTestResult.value = null;
  connectionTestResult.value = null;
  verificationTestForm.real_name = "";
  verificationTestForm.card_no = "";
  smsTestPhone.value = "";
  systemEmailTestTo.value = "";
}

/* ---------- 配置表单 ---------- */

function fillConfigForm(plugin: PluginRow): void {
  Object.keys(configForm).forEach((key) => delete configForm[key]);
  resetSecretState();
  const config = plugin.config || {};

  (plugin.config_schema || []).forEach((field: IntegrationPluginConfigSchema) => {
    if (isDisplayOnlyField(field) && field.type !== "readonly") return;

    if (isSmtpAccountsField(field)) {
      configForm[field.key] = smtpAccountPreview(field, plugin as IntegrationPluginRecord).map((account) => ({
        ...account,
        password: "",
      }));
      return;
    }

    // 已配置的密钥只回显掩码，真实值要点「显示」才去后端取
    if (field.secret && plugin.has_secret_values?.[field.key]) {
      configForm[field.key] = MASKED_SECRET_VALUE;
      return;
    }

    const value = config[field.key] ?? field.default ?? field.value ?? defaultFieldValue(field);
    if (field.type === "json") {
      configForm[field.key] = typeof value === "string" ? value : JSON.stringify(value || [], null, 2);
    } else if (field.type === "multi_select" || field.type === "checkbox") {
      configForm[field.key] = Array.isArray(value) ? value : [];
    } else if (field.type === "switch") {
      configForm[field.key] = Boolean(value);
    } else {
      configForm[field.key] = value;
    }
  });
}

function buildConfigPayload(): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  currentSchema.value.forEach((field) => {
    if (isDisplayOnlyField(field)) return;

    if (isSmtpAccountsField(field)) {
      payload[field.key] = smtpAccounts.value.map((account) => ({
        __index: account.__index,
        host: account.host,
        port: Number(account.port || 0),
        username: account.username,
        password: account.password,
        from_name: account.from_name,
        encryption: account.encryption,
        enabled: account.enabled !== false,
      }));
      return;
    }

    const value = configForm[field.key];
    // 没动过、或动过但没填内容的密钥都不提交：
    // 提交掩码会把真实密钥覆盖成 "********"，提交空串等于把密钥清空
    if (field.secret && fieldHasSecretValue(field) && (!dirtyFields[field.key] || isBlankSecretValue(value))) {
      return;
    }

    if (field.type === "json" && !isSmtpAccountsField(field)) {
      payload[field.key] = parseJsonField(value, fieldLabel(field));
    } else {
      payload[field.key] = value;
    }
  });

  return payload;
}

function parseJsonField(value: unknown, label: string): unknown {
  if (Array.isArray(value) || (value && typeof value === "object")) return value;
  const raw = String(value || "").trim();
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`${label} 必须是合法 JSON`);
  }
}

async function saveConfig(): Promise<void> {
  if (!canManagePlugins.value) {
    ElMessage.warning("当前账号无插件管理权限");
    return;
  }
  if (configLoading.value || !currentPlugin.value?.id) return;

  savingConfig.value = true;
  try {
    const payload = buildConfigPayload();
    const detail = await pluginsApi.updateConfig(currentPlugin.value.id, payload);
    currentPlugin.value = detail;
    fillConfigForm(detail);
    ElMessage.success("插件配置已保存");
    await loadPlugins();
  } catch (error) {
    // JSON 解析失败是我们自己抛的，请求层不会提示
    if (error instanceof Error && error.message.includes("JSON")) ElMessage.error(error.message);
  } finally {
    savingConfig.value = false;
  }
}

/** 按 schema 重建折叠状态：可折叠分组默认收起，除非显式声明 collapsed: false */
function initCollapsedSections(): void {
  const next: Record<string, boolean> = {};
  const current = collapsedSections.value;
  currentSchema.value.forEach((field) => {
    if (field.type === "divider" && field.collapsible) {
      next[field.key] = field.key in current ? current[field.key] : field.collapsed !== false;
    }
  });
  collapsedSections.value = next;
}

function toggleSection(key: string): void {
  collapsedSections.value = { ...collapsedSections.value, [key]: !collapsedSections.value[key] };
}

function isSectionCollapsed(field: ConfigSchemaField): boolean {
  return Boolean(field.__section) && collapsedSections.value[field.__section as string] === true;
}

function fieldLabel(field: IntegrationPluginConfigSchema): string {
  return field.label || field.title || field.key;
}

/** schema 文本是纯文本，后端为强调写了 markdown 加粗，直接渲染会露出 ** */
function plainText(value: unknown): string {
  return String(value ?? "")
    .replace(/\*\*/g, "")
    .trim();
}

function fieldDescription(field: IntegrationPluginConfigSchema): string {
  return plainText(field.description);
}

function fieldControlClass(field: IntegrationPluginConfigSchema): string {
  if (field.secret || field.type === "password") return "";
  if (field.type === "number" || field.type === "radio" || field.type === "checkbox") {
    return "plugin-field__control--narrow";
  }
  if (["text", "email", "phone", "select", "multi_select"].includes(field.type || "")) {
    return "plugin-field__control--medium";
  }
  return "";
}

function fieldPlaceholder(field: IntegrationPluginConfigSchema): string {
  if (field.placeholder) return field.placeholder;
  if (fieldHasSecretValue(field)) return "已配置，留空表示不修改";
  if (field.type === "json") return "按 JSON 数组或对象填写，留空表示空列表";
  return "";
}

function inputType(field: IntegrationPluginConfigSchema): string {
  if (field.type === "url") return "url";
  if (field.type === "phone") return "tel";
  return "text";
}

function noticeType(field: IntegrationPluginConfigSchema): "success" | "info" | "warning" | "error" {
  if (field.theme === "success" || field.theme === "warning" || field.theme === "error") {
    return field.theme;
  }
  return "info";
}

function isDisplayOnlyField(field: IntegrationPluginConfigSchema): boolean {
  return field.type === "notice" || field.type === "divider" || field.type === "readonly";
}

function defaultFieldValue(field: IntegrationPluginConfigSchema): boolean | unknown[] | string {
  if (field.type === "switch") return false;
  if (field.type === "multi_select" || field.type === "checkbox") return [];
  return "";
}

function isFieldVisible(field: IntegrationPluginConfigSchema): boolean {
  if (field.visible === false) return false;
  const condition = field.visible_when;
  if (!condition?.field) return true;

  const currentValue = configForm[condition.field];
  const expected = condition.value;
  if (condition.operator === "neq") return currentValue !== expected;
  if (condition.operator === "in") return Array.isArray(expected) && expected.includes(currentValue);
  if (condition.operator === "not_in") {
    return Array.isArray(expected) && !expected.includes(currentValue);
  }
  return currentValue === expected;
}

function textareaMinRows(field: IntegrationPluginConfigSchema): number {
  if (field.rows && field.rows > 0) return field.rows;
  return field.type === "json" ? 6 : 4;
}

function readonlyValue(field: IntegrationPluginConfigSchema): string {
  const value = configForm[field.key] ?? field.value ?? field.default ?? "";
  if (Array.isArray(value) || (value && typeof value === "object")) return JSON.stringify(value);
  return String(value);
}

function fieldOptions(
  field: IntegrationPluginConfigSchema,
): Array<{ label: string; value: string | number | boolean }> {
  const options = field.options;
  if (Array.isArray(options)) {
    return options.map((item) => ({
      label: String(item.label ?? item.value ?? ""),
      value: item.value ?? item.label ?? "",
    }));
  }
  return Object.entries(options || {}).map(([value, label]) => ({ label: String(label), value }));
}

/* ---------- 密钥 ---------- */

function isSecretField(field: IntegrationPluginConfigSchema): boolean {
  return !isSmtpAccountsField(field) && Boolean(field.secret || field.type === "password");
}

function isSecretTextareaField(field: IntegrationPluginConfigSchema): boolean {
  return (
    !isSmtpAccountsField(field) &&
    Boolean(field.secret) &&
    (field.type === "textarea" || field.type === "json")
  );
}

function fieldHasSecretValue(
  field: IntegrationPluginConfigSchema,
  plugin = currentPlugin.value,
): boolean {
  return Boolean(field.secret && plugin?.has_secret_values?.[field.key]);
}

function isBlankSecretValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  return typeof value === "string" ? value.trim() === "" : false;
}

function isSecretVisible(field: IntegrationPluginConfigSchema): boolean {
  return Boolean(revealedFields[field.key]);
}

function handleSecretFocus(field: IntegrationPluginConfigSchema): void {
  if (!fieldHasSecretValue(field) || isSecretVisible(field) || dirtyFields[field.key]) return;
  configForm[field.key] = "";
  dirtyFields[field.key] = true;
}

async function toggleSecretVisibility(field: IntegrationPluginConfigSchema): Promise<void> {
  if (!canRevealSecrets.value || !currentPlugin.value?.id || revealingFields[field.key]) return;

  if (isSecretVisible(field)) {
    revealedFields[field.key] = false;
    dirtyFields[field.key] = false;
    configForm[field.key] = MASKED_SECRET_VALUE;
    return;
  }

  if (revealedValues[field.key] !== undefined) {
    configForm[field.key] = revealedValues[field.key];
    revealedFields[field.key] = true;
    dirtyFields[field.key] = false;
    return;
  }

  revealingFields[field.key] = true;
  try {
    const response = await pluginsApi.revealSecret(currentPlugin.value.id, field.key);
    const value = response.value;
    revealedValues[field.key] = typeof value === "string" ? value : JSON.stringify(value ?? "");
    configForm[field.key] = revealedValues[field.key];
    revealedFields[field.key] = true;
    dirtyFields[field.key] = false;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    revealingFields[field.key] = false;
  }
}

function resetSecretState(): void {
  [revealedFields, revealedValues, dirtyFields, revealingFields].forEach((store) => {
    Object.keys(store).forEach((key) => delete store[key]);
  });
}

/* ---------- SMTP 账号 ---------- */

function isSmtpAccountsField(field: IntegrationPluginConfigSchema): boolean {
  return field.key === "accounts" && Boolean(field.secret) && field.type === "json";
}

function smtpAccountPreview(
  field: IntegrationPluginConfigSchema,
  plugin = currentPlugin.value,
): SmtpAccountForm[] {
  const preview = plugin?.secret_previews?.[field.key];
  if (!preview || preview.type !== "smtp_accounts" || !Array.isArray(preview.items)) return [];

  return preview.items.map((item) => ({
    __index: Number.isFinite(Number(item.index)) ? Number(item.index) : null,
    host: String(item.host || ""),
    username: String(item.username || ""),
    port: Number(item.port || 465),
    encryption: String(item.encryption || ""),
    from_name: String(item.from_name || ""),
    enabled: item.enabled !== false,
    password: "",
    password_configured: Boolean(item.password_configured),
  }));
}

function smtpAccountActions(account: SmtpAccountForm): Array<{ label: string; value: string }> {
  const actions: Array<{ label: string; value: string }> = [];
  if (canManagePlugins.value) {
    actions.push({
      label: account.enabled === false ? "开启" : "暂停",
      value: "toggle",
    });
    actions.push({ label: "编辑", value: "edit" });
  }
  if (canTestPlugins.value) actions.push({ label: "发送测试邮件", value: "test" });
  if (canManagePlugins.value) actions.push({ label: "删除", value: "delete" });
  return actions;
}

async function handleSmtpAccountAction(action: string, index: number): Promise<void> {
  if (action === "edit") {
    openSmtpAccountDialog(index);
    return;
  }

  if (action === "test") {
    if (!canTestPlugins.value) return;
    testingAccountIndex.value = index;
    emailTestForm.to = "";
    emailTestError.value = "";
    emailTestVisible.value = true;
    return;
  }

  if (action === "toggle") {
    if (!canManagePlugins.value) return;
    const account = smtpAccounts.value[index];
    if (!account) return;
    account.enabled = account.enabled === false;
    await saveConfig();
    return;
  }

  if (action === "delete") {
    if (!canManagePlugins.value) return;
    const confirmed = await ElMessageBox.confirm("确定删除这个 SMTP 账号吗？", "删除 SMTP 账号", {
      confirmButtonText: "确认删除",
      cancelButtonText: "取消",
      type: "warning",
    }).catch(() => false);
    if (!confirmed) return;
    smtpAccounts.value.splice(index, 1);
    await saveConfig();
  }
}

function openSmtpAccountDialog(index = -1): void {
  if (!canManagePlugins.value) return;

  editingSmtpAccountIndex.value = index;
  const account = index >= 0 ? smtpAccounts.value[index] : null;
  Object.assign(smtpAccountForm, {
    __index: account?.__index ?? null,
    host: account?.host ?? "",
    port: Number(account?.port || 465),
    username: account?.username ?? "",
    password: "",
    from_name: account?.from_name ?? "",
    encryption: account?.encryption ?? "",
    enabled: account?.enabled !== false,
    password_configured: Boolean(account?.password_configured),
  });
  smtpAccountDialogVisible.value = true;
}

async function confirmSmtpAccount(): Promise<void> {
  if (!canManagePlugins.value) return;

  if (smtpAccountForm.host.trim() === "" || smtpAccountForm.username.trim() === "") {
    ElMessage.error("请填写 SMTP 主机和账号");
    return;
  }
  if (editingSmtpAccountIndex.value < 0 && smtpAccountForm.password.trim() === "") {
    ElMessage.error("新增 SMTP 账号需要填写密码");
    return;
  }

  const payload: SmtpAccountForm = {
    __index: smtpAccountForm.__index,
    host: smtpAccountForm.host.trim(),
    port: Number(smtpAccountForm.port || 465),
    username: smtpAccountForm.username.trim(),
    // 编辑时留空表示沿用原密码，后端按 __index 合并
    password: editingSmtpAccountIndex.value >= 0 ? smtpAccountForm.password : smtpAccountForm.password,
    from_name: smtpAccountForm.from_name.trim(),
    encryption: smtpAccountForm.encryption,
    enabled: smtpAccountForm.enabled,
    password_configured: smtpAccountForm.password.trim() !== "" || smtpAccountForm.password_configured,
  };

  if (editingSmtpAccountIndex.value >= 0) {
    smtpAccounts.value.splice(editingSmtpAccountIndex.value, 1, payload);
  } else {
    smtpAccounts.value.push(payload);
  }

  smtpAccountDialogVisible.value = false;
  await saveConfig();
}

/* ---------- 测试 ---------- */

function readTestResult(response: IntegrationPluginTestResult): IntegrationPluginTestResultData | null {
  const raw = response?.detail?.result;
  if (!raw) return null;

  const data = raw.data && typeof raw.data === "object" ? raw.data : {};
  const source = { ...data, ...raw };
  const rawData = source.raw && typeof source.raw === "object" ? source.raw : {};
  const certifyId = String(source.certify_id || "");
  const taskNo = String(source.task_no || rawData.task_no || certifyId || "");

  return {
    ...source,
    message: String(source.message || data.message || response.message || ""),
    task_no: taskNo || undefined,
    verify_url: String(source.verify_url || rawData.verify_url || "") || undefined,
  } as IntegrationPluginTestResultData;
}

async function sendSystemTestEmail(): Promise<void> {
  const to = systemEmailTestTo.value.trim();
  if (!to || !EMAIL_PATTERN.test(to)) {
    ElMessage.error("请输入正确的收件人邮箱");
    return;
  }
  if (!currentPlugin.value?.id) return;

  emailTesting.value = true;
  try {
    await pluginsApi.testEmail(currentPlugin.value.id, { account_index: 0, to });
    ElMessage.success("测试邮件发送成功");
    systemEmailTestTo.value = "";
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    emailTesting.value = false;
  }
}

async function sendTestEmail(): Promise<void> {
  if (!canTestPlugins.value) return;

  const to = emailTestForm.to.trim();
  if (!to) {
    emailTestError.value = "请输入收件人邮箱";
    return;
  }
  if (!EMAIL_PATTERN.test(to)) {
    emailTestError.value = "请输入正确的邮箱地址";
    return;
  }
  if (!currentPlugin.value?.id) return;

  emailTesting.value = true;
  try {
    await pluginsApi.testEmail(currentPlugin.value.id, { account_index: testingAccountIndex.value, to });
    ElMessage.success("测试邮件发送成功");
    emailTestVisible.value = false;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    emailTesting.value = false;
  }
}

async function sendTestSms(): Promise<void> {
  if (!canTestPlugins.value) return;

  const phone = smsTestPhone.value.trim();
  if (!phone) {
    ElMessage.error("请输入手机号码");
    return;
  }
  if (!currentPlugin.value?.id) return;

  smsTesting.value = true;
  try {
    await pluginsApi.testSms(currentPlugin.value.id, { phone });
    ElMessage.success("测试短信发送成功");
    smsTestPhone.value = "";
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    smsTesting.value = false;
  }
}

async function runVerificationTest(): Promise<void> {
  if (!canTestPlugins.value) return;

  const realName = verificationTestForm.real_name.trim();
  const cardNo = verificationTestForm.card_no.trim();
  if (!realName || !cardNo) {
    ElMessage.error("请填写测试姓名和身份证号");
    return;
  }
  if (!currentPlugin.value?.id) return;

  verificationTesting.value = true;
  verificationTestResult.value = null;
  try {
    const response = await pluginsApi.testVerification(currentPlugin.value.id, {
      real_name: realName,
      card_no: cardNo,
    });
    const result = readTestResult(response);
    verificationTestResult.value = result;
    if (result?.success) {
      ElMessage.success(result.message || "测试任务创建成功");
      verificationTestForm.card_no = "";
    } else {
      ElMessage.error(result?.message || "测试任务创建失败");
    }
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    verificationTesting.value = false;
  }
}

async function runPaymentTest(): Promise<void> {
  if (!canTestPlugins.value || !currentPlugin.value?.id) return;

  paymentTesting.value = true;
  paymentTestResult.value = null;
  try {
    const response = await pluginsApi.testPayment(currentPlugin.value.id);
    const result = readTestResult(response);
    paymentTestResult.value = result;
    if (result?.success) {
      ElMessage.success(result.message || "测试支付单创建成功");
    } else {
      ElMessage.error(result?.message || "测试支付单创建失败");
    }
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    paymentTesting.value = false;
  }
}

async function runCaptchaTest(): Promise<void> {
  if (!canTestPlugins.value || !currentPlugin.value?.id) return;

  captchaTesting.value = true;
  captchaTestResult.value = null;
  try {
    const captcha = (await openCaptchaVerify()) as Record<string, unknown> | null;
    if (!captcha) {
      ElMessage.error("未获取到验证结果");
      return;
    }

    const response = await pluginsApi.testCaptcha(currentPlugin.value.id, {
      lot_number: String(captcha.lot_number || captcha.token || ""),
      captcha_output: String(captcha.captcha_output || ""),
      pass_token: String(captcha.pass_token || ""),
      gen_time: String(captcha.gen_time || ""),
    });
    const result = readTestResult(response);
    captchaTestResult.value = result;
    if (result?.success) {
      ElMessage.success(result.message || "验证通过");
    } else {
      ElMessage.error(result?.message || "验证未通过");
    }
  } catch (error) {
    if (error instanceof Error && error.message) ElMessage.error(error.message);
  } finally {
    captchaTesting.value = false;
  }
}

async function runConnectionTest(): Promise<void> {
  if (!canTestPlugins.value || !currentPlugin.value?.id) return;

  connectionTesting.value = true;
  connectionTestResult.value = null;
  try {
    const response = await pluginsApi.testConnection(currentPlugin.value.id);
    const result = readTestResult(response);
    connectionTestResult.value = result;
    if (result?.success) {
      ElMessage.success(result.message || "连接正常");
    } else {
      ElMessage.error(result?.message || "连接测试失败");
    }
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    connectionTesting.value = false;
  }
}

async function copyText(value: string): Promise<void> {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    ElMessage.success("已复制");
  } catch {
    ElMessage.error("复制失败，请手动选择文本复制");
  }
}

function domainLabel(domain: string): string {
  return DOMAIN_LABELS[domain as IntegrationPluginDomain] || domain;
}

function pluginStatusText(plugin: PluginRow): string {
  if (plugin.is_enabled) return "已启用";
  if (plugin.is_installed) return "已安装";
  return "未安装";
}

function statusTagType(plugin: PluginRow): "success" | "warning" | "info" {
  if (plugin.is_enabled) return "success";
  if (plugin.is_installed) return "warning";
  return "info";
}

function latestRuntimeText(plugin: PluginRow): string {
  const log = plugin.latest_runtime_log;
  if (!log) return "暂无运行记录";
  const status = String(log.status || "").toLowerCase();
  const text = status === "failed" ? "失败" : status === "success" ? "成功" : status || "未知";
  return `最近运行 ${text}`;
}

function runtimeStatusType(plugin: PluginRow): "success" | "danger" | "info" {
  const status = String(plugin.latest_runtime_log?.status || "").toLowerCase();
  if (status === "failed") return "danger";
  if (status === "success") return "success";
  return "info";
}

function openRuntimeLogs(plugin: PluginRow): void {
  if (!plugin.id) return;
  router.push({ path: "/admin/logs/runtime", query: { plugin_id: String(plugin.id) } });
}
</script>

<style lang="scss" scoped>
.panel-card {
  flex-shrink: 0;

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 24px;
  }
}

.plugins-card {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    padding: 16px 20px 20px;
  }
}

.plugins-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  margin-bottom: 14px;

  &__right {
    margin-left: auto;
  }
}

.plugins-body {
  flex: 1 1 auto;
  min-height: 120px;
  overflow: auto;
}

.plugin-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 12px;
}

.plugin-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--border-color);
  border-radius: var(--card-radius, 8px);

  &__main {
    display: flex;
    gap: 12px;
    min-width: 0;
  }

  &__icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    font-size: 15px;
    font-weight: 600;
    color: var(--el-color-primary);
    background: color-mix(in srgb, var(--el-color-primary) 10%, transparent);
    border-radius: 8px;
  }

  &__body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  &__title {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;

    strong {
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 14px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      white-space: nowrap;
    }
  }

  &__slug {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
  }
}

.plugins-table-wrapper {
  height: 100%;
  min-height: 320px;
}

.plugin-detail {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
  padding-bottom: 16px;
  margin: 0 0 16px;
  border-bottom: 1px solid var(--border-color);

  dt {
    margin-bottom: 2px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  dd {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    color: var(--el-text-color-primary);
    white-space: nowrap;
  }
}

.plugin-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.plugin-field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-primary);

    &.is-required::before {
      margin-right: 2px;
      color: var(--el-color-danger);
      content: "*";
    }
  }

  &__desc {
    margin: 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);

    &--error {
      color: var(--el-color-danger);
    }
  }

  &__control {
    width: 100%;

    &--narrow {
      max-width: 180px;
    }

    &--medium {
      max-width: 320px;
    }

    :deep(.el-input-number) {
      width: 100%;
    }
  }

  // 开关只有 44px 宽：标签与开关同行，说明独占下一行
  &--switch {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 12px;
    align-items: center;

    .plugin-field__desc {
      grid-column: 1 / -1;
    }

    .plugin-field__control {
      width: auto;
    }
  }
}

.config-section {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 8px 0;
  font: inherit;
  color: var(--el-text-color-primary);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;

  .el-icon {
    font-size: 13px;
    transition: transform 0.15s;

    &.is-expanded {
      transform: rotate(90deg);
    }
  }

  &__title {
    font-size: 13px;
    font-weight: 600;
  }

  &__hint {
    margin-left: auto;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.config-divider {
  padding-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  border-bottom: 1px solid var(--border-color);
}

.config-notice {
  margin: 0;
}

.config-loading {
  height: 240px;
}

.smtp-manager {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.secret-textarea {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
}

.smtp-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.smtp-item {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 12px;
  background: var(--el-fill-color-lighter);
  border-radius: var(--radius-control, 6px);

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  &__title {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.smtp-add {
  align-self: flex-start;
}

.test-section {
  display: flex;
  flex-direction: column;
  gap: 10px;

  &__head {
    display: flex;
    flex-direction: column;
    gap: 3px;

    strong {
      font-size: 14px;
      color: var(--el-text-color-primary);
    }

    span {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }
  }

  &__btn {
    align-self: flex-start;
  }
}

.test-result {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: var(--el-fill-color-lighter);
  border-radius: var(--radius-control, 6px);

  &__row {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 13px;
  }

  &__label {
    flex-shrink: 0;
    width: 64px;
    color: var(--el-text-color-secondary);
  }
}

@media (max-width: 768px) {
  .panel-card__grid {
    grid-template-columns: 1fr;
  }

  .plugin-grid {
    grid-template-columns: 1fr;
  }
}
</style>
