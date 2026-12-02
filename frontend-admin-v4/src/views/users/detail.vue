<template>
  <div class="page-container">
    <div class="page-toolbar">
      <div class="page-toolbar__left">
        <div class="page-head-inline">
          <span class="page-header__title">用户详情</span>
          <span class="page-head-inline__meta">#{{ fieldValue(user.id) }}</span>
          <template v-if="displayName && displayName !== fieldValue(user.email)">
            <span class="page-head-inline__meta">· {{ displayName }}</span>
          </template>
        </div>
      </div>
      <div class="page-toolbar__right">
        <el-tag :type="isEnabled ? 'success' : 'danger'" effect="light">
          {{ isEnabled ? "正常" : "禁用" }}
        </el-tag>
        <el-button
          v-if="canLoginAs"
          type="primary"
          :disabled="!user.id"
          :loading="loginAsLoading"
          @click="handleLoginAs"
        >
          代登录
        </el-button>
        <el-button v-if="canManage" :disabled="!user.id" @click="openEdit">编辑资料</el-button>
        <el-button v-if="canManage" :disabled="!user.id" @click="openResetPassword">
          重置密码
        </el-button>
        <el-button
          v-if="canManage"
          :type="isEnabled ? 'danger' : 'success'"
          plain
          :disabled="!user.id"
          :loading="statusSaving"
          @click="toggleUserStatus"
        >
          {{ isEnabled ? "禁用" : "启用" }}
        </el-button>
        <el-button
          class="page-icon-btn"
          :icon="Refresh"
          :loading="loading"
          title="刷新"
          @click="loadDetail"
        />
        <el-button :icon="Back" @click="goBack">返回列表</el-button>
      </div>
    </div>

    <el-card v-loading="loading" shadow="never">
      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <el-tab-pane label="基本信息" name="basic">
          <el-descriptions class="w-full" title="基础信息" :column="3" border>
            <el-descriptions-item label="邮箱">{{ fieldValue(user.email) }}</el-descriptions-item>
            <el-descriptions-item label="手机号">{{ fieldValue(user.phone) }}</el-descriptions-item>
            <el-descriptions-item label="账号状态">
              <el-text :type="isEnabled ? 'success' : 'danger'">
                {{ isEnabled ? "正常" : "禁用" }}
              </el-text>
            </el-descriptions-item>
            <el-descriptions-item label="公司">{{ fieldValue(user.company) }}</el-descriptions-item>
            <el-descriptions-item label="QQ">{{ fieldValue(user.qq) }}</el-descriptions-item>
            <el-descriptions-item label="账户余额">
              <div class="inline-edit">
                <el-text type="success">{{ formatMoney(user.cash_balance) }}</el-text>
                <el-tooltip v-if="canRecharge" content="余额调账" placement="top">
                  <el-button link type="primary" :icon="EditPen" @click="openRecharge" />
                </el-tooltip>
              </div>
            </el-descriptions-item>
            <el-descriptions-item label="在线工单">
              <el-text :type="Number(stats.ticket_open ?? 0) > 0 ? 'warning' : 'info'">
                {{ Number(stats.ticket_open ?? 0) }}
              </el-text>
            </el-descriptions-item>
            <el-descriptions-item label="总消费">
              {{ formatMoney(stats.total_expense) }}
            </el-descriptions-item>
            <el-descriptions-item label="会员等级">{{ memberLevelName }}</el-descriptions-item>
            <el-descriptions-item label="代理组">{{ agentGroupName }}</el-descriptions-item>
            <el-descriptions-item label="实名认证">
              <el-text :type="verified ? 'success' : 'warning'">{{ verificationText }}</el-text>
            </el-descriptions-item>
            <el-descriptions-item label="证件号">
              {{ fieldValue(user.id_card_masked) }}
            </el-descriptions-item>
            <el-descriptions-item label="推荐人 ID">
              {{ fieldValue(user.referrer_user_id) }}
            </el-descriptions-item>
            <el-descriptions-item label="最后登录时间">
              {{ formatDateTime(user.last_login_at) }}
            </el-descriptions-item>
            <el-descriptions-item label="最后登录 IP">
              {{ fieldValue(user.last_login_ip) }}
            </el-descriptions-item>
          </el-descriptions>

          <el-descriptions class="w-full mt-16" title="管理员备注" :column="1" border>
            <el-descriptions-item label="备注">
              <div class="inline-edit inline-edit--start">
                <el-text v-if="user.admin_note">{{ user.admin_note }}</el-text>
                <el-text v-else type="info">暂无备注</el-text>
                <el-button v-if="canManage" link type="primary" :icon="EditPen" @click="openNote">
                  编辑
                </el-button>
              </div>
            </el-descriptions-item>
          </el-descriptions>
        </el-tab-pane>

        <el-tab-pane label="推荐信息" name="referral">
          <el-descriptions class="w-full" title="推广概览" :column="3" border>
            <el-descriptions-item
              v-for="item in referralItems"
              :key="item.label"
              :label="item.label"
            >
              {{ item.value }}
            </el-descriptions-item>
          </el-descriptions>

          <div class="mt-16">
            <el-text tag="b">最近推荐</el-text>
            <el-table v-if="recentReferrals.length" :data="recentReferrals" border class="mt-12">
              <el-table-column label="用户" min-width="240">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title">{{ referralUserName(scope.row) }}</span>
                      <span class="cell-main__sub">{{ fieldValue(scope.row.email) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="推荐时间" width="180">
                <template #default="scope">
                  {{ formatDateTime(scope.row.referred_at || scope.row.created_at) }}
                </template>
              </el-table-column>
            </el-table>
            <el-empty v-else description="暂无推荐记录" :image-size="80" />
          </div>
        </el-tab-pane>

        <el-tab-pane label="实例" name="services">
          <div class="tab-filter">
            <el-form :inline="true" @submit.prevent="searchServices">
              <el-form-item label="关键词">
                <el-input
                  v-model="serviceFilters.keyword"
                  placeholder="搜索实例名、域名、账单号、配置名"
                  clearable
                  style="width: 260px"
                  @keyup.enter="searchServices"
                  @clear="searchServices"
                />
              </el-form-item>
              <el-form-item label="状态">
                <el-select
                  v-model="serviceFilters.status"
                  placeholder="状态"
                  clearable
                  style="width: 120px"
                  @change="searchServices"
                >
                  <el-option
                    v-for="option in serviceStatusOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" @click="searchServices">搜索</el-button>
                <el-button @click="resetServiceFilters">重置</el-button>
              </el-form-item>
              <el-form-item v-if="hasPerm(AdminPermissions.USER_MANAGE)" class="filter-right">
                <el-button type="primary" @click="openAddService">添加实例</el-button>
                <el-button
                  :disabled="!lists.services.rows.length"
                  :loading="refreshingAllServices"
                  @click="refreshAllServices"
                >
                  批量刷新状态
                </el-button>
              </el-form-item>
            </el-form>
          </div>
          <el-table
            v-if="lists.services.rows.length"
            v-loading="refreshingAllServices"
            :data="lists.services.rows"
            border
          >
            <el-table-column label="ID" width="90">
              <template #default="scope">
                <el-button link type="primary" @click="goService(scope.row)">
                  {{ fieldValue(scope.row.id) }}
                </el-button>
              </template>
            </el-table-column>
            <el-table-column label="配置/实例" min-width="240" show-overflow-tooltip>
              <template #default="scope">
                <div class="cell-main">
                  <span class="cell-main__text">
                    <el-button link type="primary" class="cell-link" @click="goService(scope.row)">
                      {{ serviceName(scope.row) }}
                    </el-button>
                    <span class="cell-main__sub">{{ serviceSubName(scope.row) }}</span>
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="公网 IP" min-width="130">
              <template #default="scope">
                {{ fieldValue(toRecord(scope.row.upstream).dedicated_ip) }}
              </template>
            </el-table-column>
            <el-table-column label="金额" min-width="110">
              <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
            </el-table-column>
            <el-table-column label="商品类型" min-width="110">
              <template #default="scope">
                {{ fieldValue(toRecord(scope.row.product).type_label) }}
              </template>
            </el-table-column>
            <el-table-column label="计费周期" min-width="110">
              <template #default="scope">{{ fieldValue(scope.row.billing_cycle_label) }}</template>
            </el-table-column>
            <el-table-column label="购买时间" width="180">
              <template #default="scope">{{ formatDateTime(scope.row.created_at) }}</template>
            </el-table-column>
            <el-table-column label="到期时间" width="180">
              <template #default="scope">{{ formatDateTime(scope.row.expires_at) }}</template>
            </el-table-column>
            <el-table-column label="状态" min-width="100" align="center">
              <template #default="scope">
                <StatusTag
                  :status="scope.row.status"
                  :map="SERVICE_STATUS_MAP"
                  :label="String(scope.row.status_label || '')"
                />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right" align="center">
              <template #default="scope">
                <el-button link type="primary" @click="goService(scope.row)">管理实例</el-button>
                <el-button
                  link
                  type="primary"
                  :loading="refreshingServiceId === scope.row.id"
                  @click="refreshService(scope.row)"
                >
                  刷新
                </el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="该用户暂无实例" :image-size="80" />
          <Pagination
            v-if="lists.services.total > 0"
            v-model:page="lists.services.page"
            v-model:limit="lists.services.size"
            :total="lists.services.total"
            :page-sizes="[10, 20, 50]"
            class="page-pagination"
            @pagination="() => loadList('services')"
          />
        </el-tab-pane>

        <el-tab-pane label="账单" name="invoices">
          <div class="tab-filter">
            <el-form :inline="true" @submit.prevent="searchInvoices">
              <el-form-item label="状态">
                <el-select
                  v-model="invoiceFilters.status"
                  placeholder="状态"
                  clearable
                  style="width: 120px"
                  @change="searchInvoices"
                >
                  <el-option
                    v-for="option in invoiceStatusOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="类型">
                <el-select
                  v-model="invoiceFilters.type"
                  placeholder="类型"
                  clearable
                  style="width: 120px"
                  @change="searchInvoices"
                >
                  <el-option
                    v-for="option in invoiceTypeOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item class="filter-right">
                <el-button type="primary" @click="searchInvoices">搜索</el-button>
                <el-button @click="resetInvoiceFilters">重置</el-button>
              </el-form-item>
            </el-form>
          </div>
          <el-table v-if="lists.invoices.rows.length" :data="lists.invoices.rows" border>
            <el-table-column label="账单编号" min-width="200" show-overflow-tooltip>
              <template #default="scope">{{ fieldValue(scope.row.invoice_no) }}</template>
            </el-table-column>
            <el-table-column label="生成时间" width="180">
              <template #default="scope">{{ formatDateTime(scope.row.created_at) }}</template>
            </el-table-column>
            <el-table-column label="到期时间" width="120">
              <template #default="scope">{{ fieldValue(scope.row.due_date) }}</template>
            </el-table-column>
            <el-table-column label="支付时间" width="180">
              <template #default="scope">{{ formatDateTime(scope.row.paid_at) }}</template>
            </el-table-column>
            <el-table-column label="金额" min-width="110">
              <template #default="scope">{{ formatMoney(scope.row.amount) }}</template>
            </el-table-column>
            <el-table-column label="支付方式" min-width="120">
              <template #default="scope">
                {{ fieldValue(toRecord(scope.row.payment_summary).gateway) }}
              </template>
            </el-table-column>
            <el-table-column label="状态" min-width="100" align="center">
              <template #default="scope">
                <StatusTag
                  :status="scope.row.status"
                  :map="INVOICE_STATUS_MAP"
                  :label="String(scope.row.status_label || '')"
                />
              </template>
            </el-table-column>
            <el-table-column label="账单类型" min-width="120">
              <template #default="scope">
                {{ fieldValue(scope.row.type_label || INVOICE_TYPE_MAP[String(scope.row.type)]) }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="130" align="center">
              <template #default="scope">
                <el-button link type="primary" @click="openInvoice(scope.row)">详情</el-button>
                <el-button
                  v-if="canCancelInvoice(scope.row)"
                  link
                  type="danger"
                  @click="cancelInvoice(scope.row)"
                >
                  取消
                </el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="该用户暂无账单" :image-size="80" />
          <Pagination
            v-if="lists.invoices.total > 0"
            v-model:page="lists.invoices.page"
            v-model:limit="lists.invoices.size"
            :total="lists.invoices.total"
            :page-sizes="[10, 20, 50]"
            class="page-pagination"
            @pagination="() => loadList('invoices')"
          />
        </el-tab-pane>

        <el-tab-pane label="资金流水" name="balance">
          <div class="tab-filter">
            <el-form :inline="true" @submit.prevent="searchBalance">
              <el-form-item label="类型">
                <el-select
                  v-model="balanceFilters.event_type"
                  placeholder="类型"
                  clearable
                  style="width: 150px"
                  @change="searchBalance"
                >
                  <el-option
                    v-for="option in balanceTypeOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item class="filter-right">
                <el-button type="primary" @click="searchBalance">搜索</el-button>
                <el-button @click="resetBalanceFilters">重置</el-button>
              </el-form-item>
            </el-form>
          </div>
          <el-table v-if="lists.balance.rows.length" :data="lists.balance.rows" border>
            <el-table-column label="时间" width="190">
              <template #default="scope">
                {{ formatDateTime(scope.row.occurred_at || scope.row.created_at) }}
              </template>
            </el-table-column>
            <el-table-column label="类型" min-width="140">
              <template #default="scope">
                <el-tag :type="balanceTagType(scope.row.event_type)" effect="light" size="small">
                  {{ balanceTypeLabel(scope.row) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="变动金额" min-width="120">
              <template #default="scope">
                <el-text :type="Number(scope.row.change_amount) >= 0 ? 'success' : 'danger'">
                  {{ signedMoney(scope.row.change_amount) }}
                </el-text>
              </template>
            </el-table-column>
            <el-table-column label="变动后余额" min-width="120">
              <template #default="scope">{{ formatMoney(scope.row.balance_after) }}</template>
            </el-table-column>
            <el-table-column label="备注" min-width="240" show-overflow-tooltip>
              <template #default="scope">{{ fieldValue(scope.row.remark) }}</template>
            </el-table-column>
            <el-table-column label="操作人" width="120" align="center">
              <template #default="scope">{{ fieldValue(scope.row.operator) }}</template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="暂无资金流水" :image-size="80" />
          <Pagination
            v-if="lists.balance.total > 0"
            v-model:page="lists.balance.page"
            v-model:limit="lists.balance.size"
            :total="lists.balance.total"
            :page-sizes="[10, 20, 50]"
            class="page-pagination"
            @pagination="() => loadList('balance')"
          />
        </el-tab-pane>

        <el-tab-pane label="工单" name="tickets">
          <el-table v-if="lists.tickets.rows.length" :data="lists.tickets.rows" border>
            <el-table-column label="ID" width="80">
              <template #default="scope">
                <el-button link type="primary" @click="goTicket(scope.row)">
                  {{ fieldValue(scope.row.id) }}
                </el-button>
              </template>
            </el-table-column>
            <el-table-column label="标题" min-width="320" show-overflow-tooltip>
              <template #default="scope">{{ fieldValue(scope.row.subject) }}</template>
            </el-table-column>
            <el-table-column label="优先级" width="100" align="center">
              <template #default="scope">
                <el-tag :type="priorityType(scope.row.priority)" effect="light" size="small">
                  {{ priorityLabel(scope.row.priority) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="110" align="center">
              <template #default="scope">
                <StatusTag
                  :status="scope.row.status"
                  :map="TICKET_STATUS_MAP"
                  :label="String(scope.row.status_label || '')"
                />
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="180">
              <template #default="scope">{{ formatDateTime(scope.row.created_at) }}</template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="该用户暂无工单" :image-size="80" />
          <Pagination
            v-if="lists.tickets.total > 0"
            v-model:page="lists.tickets.page"
            v-model:limit="lists.tickets.size"
            :total="lists.tickets.total"
            :page-sizes="[10, 20, 50]"
            class="page-pagination"
            @pagination="() => loadList('tickets')"
          />
        </el-tab-pane>

        <el-tab-pane label="操作日志" name="logs">
          <div class="tab-filter">
            <el-form :inline="true" @submit.prevent="searchLogs">
              <el-form-item label="开始日期">
                <el-date-picker
                  v-model="logFilters.start_date"
                  type="date"
                  placeholder="开始日期"
                  value-format="YYYY-MM-DD"
                  style="width: 150px"
                  @change="searchLogs"
                />
              </el-form-item>
              <el-form-item label="结束日期">
                <el-date-picker
                  v-model="logFilters.end_date"
                  type="date"
                  placeholder="结束日期"
                  value-format="YYYY-MM-DD"
                  style="width: 150px"
                  @change="searchLogs"
                />
              </el-form-item>
              <el-form-item label="描述">
                <el-input
                  v-model="logFilters.keyword"
                  placeholder="描述"
                  clearable
                  style="width: 160px"
                  @keyup.enter="searchLogs"
                  @clear="searchLogs"
                />
              </el-form-item>
              <el-form-item label="IP 地址">
                <el-input
                  v-model="logFilters.ip_address"
                  placeholder="IP 地址"
                  clearable
                  style="width: 150px"
                  @keyup.enter="searchLogs"
                  @clear="searchLogs"
                />
              </el-form-item>
              <el-form-item label="来源">
                <el-select
                  v-model="logFilters.source"
                  placeholder="来源"
                  clearable
                  style="width: 100px"
                  @change="searchLogs"
                >
                  <el-option label="Web" value="web" />
                  <el-option label="API" value="api" />
                </el-select>
              </el-form-item>
              <el-form-item class="filter-right">
                <el-button type="primary" @click="searchLogs">搜索</el-button>
                <el-button @click="resetLogFilters">重置</el-button>
              </el-form-item>
            </el-form>
          </div>
          <el-table v-if="lists.logs.rows.length" :data="lists.logs.rows" border>
            <el-table-column label="时间" width="180">
              <template #default="scope">{{ formatDateTime(scope.row.created_at) }}</template>
            </el-table-column>
            <el-table-column label="模块" width="120">
              <template #default="scope">{{ fieldValue(scope.row.module) }}</template>
            </el-table-column>
            <el-table-column label="IP" width="150">
              <template #default="scope">{{ fieldValue(scope.row.ip_address) }}</template>
            </el-table-column>
            <el-table-column label="动作" min-width="340" show-overflow-tooltip>
              <template #default="scope">
                <span class="log-action">{{ fieldValue(scope.row.action) }}</span>
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="暂无操作日志" :image-size="80" />
          <Pagination
            v-if="lists.logs.total > 0"
            v-model:page="lists.logs.page"
            v-model:limit="lists.logs.size"
            :total="lists.logs.total"
            :page-sizes="[10, 20, 50]"
            class="page-pagination"
            @pagination="() => loadList('logs')"
          />
        </el-tab-pane>

        <el-tab-pane label="通知记录" name="notify">
          <el-radio-group
            v-model="notifyChannel"
            class="notify-switch"
            @change="() => reloadNotify()"
          >
            <el-radio-button value="email">邮件</el-radio-button>
            <el-radio-button value="sms">短信</el-radio-button>
          </el-radio-group>

          <el-table v-if="lists.notify.rows.length" :data="lists.notify.rows" border>
            <el-table-column label="接收地址" width="220" show-overflow-tooltip>
              <template #default="scope">
                {{ fieldValue(scope.row.to_email || scope.row.phone) }}
              </template>
            </el-table-column>
            <el-table-column label="主题 / 模板" min-width="280" show-overflow-tooltip>
              <template #default="scope">
                {{ fieldValue(scope.row.subject || scope.row.template_code) }}
              </template>
            </el-table-column>
            <el-table-column label="状态" width="110" align="center">
              <template #default="scope">
                <StatusTag :status="scope.row.status" :map="NOTIFY_STATUS_MAP" />
              </template>
            </el-table-column>
            <el-table-column label="发送时间" width="180">
              <template #default="scope">
                {{ formatDateTime(scope.row.sent_at || scope.row.created_at) }}
              </template>
            </el-table-column>
          </el-table>
          <el-empty v-else description="暂无通知记录" :image-size="80" />
          <Pagination
            v-if="lists.notify.total > 0"
            v-model:page="lists.notify.page"
            v-model:limit="lists.notify.size"
            :total="lists.notify.total"
            :page-sizes="[10, 20, 50]"
            class="page-pagination"
            @pagination="() => loadList('notify')"
          />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-dialog
      v-model="invoiceVisible"
      :title="'账单详情 · ' + fieldValue(invoiceRow.invoice_no)"
      width="1000px"
      top="6vh"
      destroy-on-close
      append-to-body
    >
      <div class="invoice-dialog__body">
        <InvoiceDetailPanel
          v-if="invoiceVisible"
          ref="invoicePanelRef"
          :invoice-id="String(invoiceRow.id)"
        />
      </div>
      <template #footer>
        <el-button v-if="invoiceServiceId" @click="goInvoiceService">查看实例</el-button>
        <el-button
          v-if="canCancelInvoice(invoiceRow)"
          type="danger"
          plain
          @click="cancelInvoice(invoiceRow)"
        >
          取消账单
        </el-button>
        <el-button
          v-if="canRefundInvoice(invoiceRow)"
          type="danger"
          :disabled="!isRefundAllowed(invoiceRow)"
          :title="invoiceRefundBlockedReason"
          :loading="invoiceRefundLoading"
          @click="openInvoiceRefund"
        >
          退款
        </el-button>
        <el-button @click="invoicePanelRef?.reload()">刷新</el-button>
        <el-button @click="invoiceVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="invoiceRefundVisible" title="账单退款" width="500px" destroy-on-close>
      <el-form
        ref="invoiceRefundFormRef"
        :model="invoiceRefundForm"
        :rules="refundRules"
        label-width="90px"
      >
        <el-form-item label="退款金额">
          <el-input-number
            v-model="invoiceRefundForm.amount"
            :precision="2"
            :min="0.01"
            :max="invoiceRefundMax"
            style="width: 100%"
          />
          <p class="form-hint">可退上限 {{ formatMoney(invoiceRefundMax) }}，支持部分退款</p>
        </el-form-item>
        <el-form-item label="退款方式" prop="refund_method">
          <el-radio-group v-model="invoiceRefundForm.refund_method">
            <el-radio value="balance">退回余额</el-radio>
            <el-radio value="original" :disabled="!canOriginalInvoiceRefund">原路退款</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="退款原因" prop="remark">
          <el-input
            v-model.trim="invoiceRefundForm.remark"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="请输入退款原因"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="invoiceRefundVisible = false">取消</el-button>
        <el-button type="danger" :loading="invoiceRefundLoading" @click="submitInvoiceRefund">
          确认退款
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="addServiceVisible" title="添加实例" width="680px" destroy-on-close>
      <el-form
        ref="addServiceFormRef"
        :model="addServiceForm"
        :rules="addServiceRules"
        label-width="96px"
      >
        <el-form-item label="商品" prop="product_id">
          <el-select
            v-model="addServiceForm.product_id"
            filterable
            placeholder="选择商品"
            class="w-full"
            @change="onProductChange"
          >
            <el-option
              v-for="item in productOptions"
              :key="item.id"
              :label="item.label"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="计费周期" prop="billing_cycle">
              <el-select
                v-model="addServiceForm.billing_cycle"
                placeholder="选择周期"
                class="w-full"
                @change="syncAmountFromCycle"
              >
                <el-option
                  v-for="item in billingOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="金额">
              <el-input-number
                v-model="addServiceForm.amount"
                :min="0"
                :precision="2"
                class="w-full"
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="系统类型">
              <el-select
                v-model="addServiceForm.os"
                clearable
                filterable
                placeholder="可选"
                class="w-full"
              >
                <el-option
                  v-for="item in osOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-select v-model="addServiceForm.status" class="w-full">
                <el-option
                  v-for="item in serviceStatusOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="实例名">
          <el-input
            v-model.trim="addServiceForm.name"
            maxlength="100"
            placeholder="留空按商品默认命名"
          />
        </el-form-item>
        <el-form-item label="自动动作">
          <div class="add-service-switches">
            <el-checkbox v-model="addServiceForm.auto_renew">自动续费</el-checkbox>
            <el-checkbox v-model="addServiceForm.create_order">生成订单</el-checkbox>
            <el-checkbox v-model="addServiceForm.create_invoice">生成账单</el-checkbox>
            <el-checkbox v-model="addServiceForm.deduct_balance">扣余额</el-checkbox>
          </div>
        </el-form-item>
        <el-form-item label="备注">
          <el-input
            v-model="addServiceForm.remark"
            type="textarea"
            :rows="2"
            maxlength="255"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addServiceVisible = false">取消</el-button>
        <el-button type="primary" :loading="addServiceSubmitting" @click="submitAddService">
          确认创建
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="rechargeVisible" title="余额调账" width="460px" destroy-on-close>
      <div class="recharge-tip">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="正数加余额，负数扣余额；会写入资金流水，操作人记为当前管理员"
        />
      </div>
      <el-form
        ref="rechargeFormRef"
        :model="rechargeForm"
        :rules="rechargeRules"
        label-width="80px"
      >
        <el-form-item label="调整金额" prop="amount">
          <el-input-number
            v-model="rechargeForm.amount"
            :precision="2"
            :step="10"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input
            v-model.trim="rechargeForm.remark"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="必填，会展示在资金流水里"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rechargeVisible = false">取消</el-button>
        <el-button type="primary" :loading="recharging" @click="submitRecharge">确认调账</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="noteVisible" title="编辑管理员备注" width="520px" destroy-on-close>
      <el-input
        v-model="noteDraft"
        type="textarea"
        :rows="4"
        maxlength="2000"
        show-word-limit
        placeholder="仅管理员可见"
      />
      <template #footer>
        <el-button @click="noteVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingNote" @click="submitNote">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="editVisible" title="编辑资料" width="520px" destroy-on-close>
      <el-form ref="editFormRef" :model="editForm" :rules="editRules" label-width="80px">
        <el-form-item label="邮箱">
          <el-input :model-value="fieldValue(user.email)" disabled />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname">
          <el-input v-model.trim="editForm.nickname" maxlength="50" placeholder="留空则不修改" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model.trim="editForm.phone" maxlength="20" placeholder="留空则清空手机号" />
        </el-form-item>
        <el-form-item label="代理组">
          <el-select
            v-model="editForm.agent_group_id"
            clearable
            placeholder="不加入代理组"
            class="w-full"
          >
            <el-option
              v-for="item in agentGroupOptions"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="editForm.status" :active-value="1" :inactive-value="0" />
          <span class="form-hint">{{ editForm.status === 1 ? "正常" : "禁用" }}</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingProfile" @click="submitProfile">
          保存修改
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="resetPasswordVisible" title="重置登录密码" width="440px" destroy-on-close>
      <el-form
        ref="resetPasswordFormRef"
        :model="resetPasswordForm"
        :rules="resetPasswordRules"
        label-width="90px"
      >
        <el-form-item label="新密码" prop="password">
          <el-input
            v-model.trim="resetPasswordForm.password"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="至少 8 位"
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input
            v-model.trim="resetPasswordForm.confirmPassword"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="再次输入新密码"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetPasswordVisible = false">取消</el-button>
        <el-button type="primary" :loading="resettingPassword" @click="submitResetPassword">
          确认重置
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Back, EditPen, Refresh } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useRoute, useRouter } from "vue-router";
import { userApi, type AdminUser, type UserUpdatePayload } from "@/api/users";
import { invoiceApi } from "@/api/finance";
import { agentGroupApi } from "@/api/marketing";
import { productApi } from "@/api/products";
import InvoiceDetailPanel from "@/views/invoices/components/InvoiceDetailPanel.vue";
import { AdminPermissions } from "@/api/auth";
import {
  ACCOUNT_TRANSACTION_EVENT_MAP,
  INVOICE_STATUS_MAP,
  INVOICE_TYPE_MAP,
  NOTIFY_STATUS_MAP,
  SERVICE_STATUS_MAP,
  TICKET_STATUS_MAP,
  toSelectOptions,
} from "@/shared/statusConfig";
import { fieldValue, formatDateTime, formatMoney } from "@/utils/format";
import { hasPerm } from "@/utils/permission";

type Row = Record<string, unknown>;
type ListName = "services" | "invoices" | "balance" | "tickets" | "logs" | "notify";

const route = useRoute();
const router = useRouter();
const userId = computed(() => String(route.params.id));
const loading = ref(false);
/** 每个列表各自的请求序号：来回切 tab 时旧响应不能写回新 tab */
const listSeq: Record<string, number> = {};
const activeTab = ref("basic");
const user = ref<AdminUser>({ id: userId.value });
const stats = ref<Record<string, string | number>>({});
const referral = ref<Record<string, unknown>>({});
const notifyChannel = ref<"email" | "sms">("email");

/** 六个子列表共用一套分页状态，切到哪个页签才拉哪个 */
const lists = reactive(
  Object.fromEntries(
    (["services", "invoices", "balance", "tickets", "logs", "notify"] as ListName[]).map((name) => [
      name,
      { rows: [] as Row[], total: 0, page: 1, size: 10 },
    ]),
  ) as Record<ListName, { rows: Row[]; total: number; page: number; size: number }>,
);

const canManage = computed(() => hasPerm(AdminPermissions.USER_MANAGE));
const canRecharge = computed(() => hasPerm(AdminPermissions.USER_RECHARGE));
const canLoginAs = computed(() => hasPerm(AdminPermissions.USER_LOGIN_AS));
const isEnabled = computed(() => Number(user.value.status) === 1);

const displayName = computed(() =>
  fieldValue(user.value.display_name || user.value.nickname || user.value.email),
);

const verified = computed(
  () => Number(user.value.verification_status) === 2 || Number(user.value.is_verified) === 1,
);

const verificationText = computed(() => {
  if (!verified.value) return "未实名";
  const realName = String(user.value.real_name || "").trim();
  return realName ? `已实名认证 / ${realName}` : "已实名认证";
});

const memberLevelName = computed(() => {
  const level = (user.value.member_level || {}) as Row;
  return String(level.name || "未分级");
});

const agentGroupName = computed(() => {
  const group = (user.value.agent_group || {}) as Row;
  return String(group.name || "未设置");
});

const referralItems = computed(() => {
  const level = (referral.value.member_level || {}) as Row;
  return [
    { label: "推荐码", value: fieldValue(referral.value.referral_code) },
    { label: "当前等级", value: String(level.name || memberLevelName.value || "未分级") },
    { label: "直推人数", value: String(Number(stats.value.direct_referral_count ?? 0)) },
    { label: "累计奖励", value: formatMoney(stats.value.total_referral_reward) },
    { label: "可提现奖励", value: formatMoney(referral.value.referral_available_amount) },
  ];
});

const recentReferrals = computed(() =>
  Array.isArray(referral.value.recent_referrals) ? (referral.value.recent_referrals as Row[]) : [],
);

function toRecord(value: unknown): Row {
  return value && typeof value === "object" ? (value as Row) : {};
}

function referralUserName(row: Row): string {
  return fieldValue(row.nickname || row.display_name || row.email);
}

function serviceName(row: Row): string {
  const product = toRecord(row.product);
  return fieldValue(
    row.product_full_path || row.name || row.product_display_name || product.display_name,
  );
}

function serviceSubName(row: Row): string {
  const product = toRecord(row.product);
  return fieldValue(row.domain || product.group_name);
}

// ── 跨模块跳转（v3 的 goService / goTicket） ──
function goService(row: Row): void {
  const id = Number(row.id || 0);
  if (!id) return;
  void router.push({ path: `/admin/services/list/${id}`, query: { user: userId.value } });
}

function goTicket(row: Row): void {
  const id = Number(row.id || 0);
  if (!id) return;
  void router.push(`/admin/tickets/conversations/${id}`);
}

const invoiceServiceId = computed(() => {
  const service = toRecord(invoiceRow.value.service);
  return Number(service.id || invoiceRow.value.service_id || 0) || 0;
});

function goInvoiceService(): void {
  if (!invoiceServiceId.value) return;
  void router.push({
    path: `/admin/services/list/${invoiceServiceId.value}`,
    query: { user: userId.value },
  });
}

/** 正数带 +，负数带 -，便于一眼看出是入账还是扣款 */
function signedMoney(value: unknown): string {
  const num = Number(value ?? 0);
  const text = formatMoney(Math.abs(num));
  return num >= 0 ? `+${text}` : `-${text}`;
}

function priorityLabel(priority: unknown): string {
  const map: Record<string, string> = { "1": "低", "2": "中", "3": "高", "4": "紧急" };
  return map[String(priority ?? "")] || "-";
}

function priorityType(priority: unknown): "primary" | "success" | "warning" | "danger" | "info" {
  const map: Record<string, "primary" | "warning" | "danger" | "info"> = {
    "1": "info",
    "2": "primary",
    "3": "warning",
    "4": "danger",
  };
  return map[String(priority ?? "")] || "info";
}

// ── 子列表筛选 ──
const serviceFilters = reactive({ keyword: "", status: "" as string | number });
const invoiceFilters = reactive({ status: "" as string | number, type: "" });
const balanceFilters = reactive({ event_type: "" });
const logFilters = reactive({
  keyword: "",
  start_date: "",
  end_date: "",
  ip_address: "",
  source: "",
});

const serviceStatusOptions = toSelectOptions(SERVICE_STATUS_MAP, false);
const invoiceStatusOptions = toSelectOptions(INVOICE_STATUS_MAP, false);

/**
 * 后端 ListUserInvoicesRequest 只接受 normal/renew/manual；
 * v3 的 new/recharge/referral_credit 等值会被 422 拒绝，这里按白名单给选项。
 */
const INVOICE_TYPE_FILTERS = ["normal", "renew", "manual"];
const invoiceTypeOptions = INVOICE_TYPE_FILTERS.map((value) => ({
  value,
  label: String((INVOICE_TYPE_MAP as Record<string, string>)[value] || value),
}));

/** 与后端 ListUserBalanceLogsRequest 的 event_type 白名单一致 */
const BALANCE_EVENT_TYPES = [
  "recharge",
  "consume",
  "refund",
  "adjust",
  "admin_deduct",
  "manual_recharge",
  "manual_deduction",
  "invoice_payment",
  "invoice_refund",
  "system_adjustment",
  "referral_withdraw_approved",
  "referral_credit_cash",
];
const balanceTypeOptions = BALANCE_EVENT_TYPES.map((value) => ({
  value,
  label: String(
    (ACCOUNT_TRANSACTION_EVENT_MAP as Record<string, { label?: string }>)[value]?.label || value,
  ),
}));

function balanceTypeLabel(row: Row): string {
  const key = String(row.event_type ?? row.type ?? "");
  return String(
    row.event_type_label ||
      (ACCOUNT_TRANSACTION_EVENT_MAP as Record<string, { label?: string }>)[key]?.label ||
      key ||
      "-",
  );
}

function balanceTagType(eventType: unknown): "primary" | "success" | "warning" | "danger" | "info" {
  const config = (ACCOUNT_TRANSACTION_EVENT_MAP as Record<string, { tagType?: string }>)[
    String(eventType ?? "")
  ];
  const tagType = config?.tagType;
  if (tagType === "success" || tagType === "warning" || tagType === "danger") return tagType;
  if (tagType === "info") return "info";
  return "primary";
}

async function loadList(name: ListName): Promise<void> {
  const state = lists[name];
  const page = { page: state.page, page_size: state.size };
  const current = (listSeq[name] = (listSeq[name] || 0) + 1);
  try {
    const result =
      name === "services"
        ? await userApi.services(userId.value, {
            ...page,
            ...(serviceFilters.keyword.trim() ? { keyword: serviceFilters.keyword.trim() } : {}),
            ...(serviceFilters.status !== "" ? { status: serviceFilters.status } : {}),
          })
        : name === "invoices"
          ? await userApi.invoices(userId.value, {
              ...page,
              ...(invoiceFilters.status !== "" ? { status: invoiceFilters.status } : {}),
              ...(invoiceFilters.type ? { type: invoiceFilters.type } : {}),
            })
          : name === "balance"
            ? await userApi.balanceLogs(userId.value, {
                ...page,
                ...(balanceFilters.event_type ? { event_type: balanceFilters.event_type } : {}),
              })
            : name === "tickets"
              ? await userApi.tickets(userId.value, page)
              : name === "logs"
                ? await userApi.operationLogs(userId.value, {
                    ...page,
                    ...(logFilters.keyword.trim() ? { keyword: logFilters.keyword.trim() } : {}),
                    ...(logFilters.start_date ? { start_date: logFilters.start_date } : {}),
                    ...(logFilters.end_date ? { end_date: logFilters.end_date } : {}),
                    ...(logFilters.ip_address.trim()
                      ? { ip_address: logFilters.ip_address.trim() }
                      : {}),
                    ...(logFilters.source ? { source: logFilters.source } : {}),
                  })
                : notifyChannel.value === "email"
                  ? await userApi.emailLogs(userId.value, page)
                  : await userApi.smsLogs(userId.value, page);
    if (listSeq[name] !== current) return;
    state.rows = (result.list || []) as Row[];
    state.total = Number(result.total || 0);
  } catch {
    if (listSeq[name] !== current) return;
    state.rows = [];
    state.total = 0;
  }
}

function reloadFirstPage(name: ListName): void {
  lists[name].page = 1;
  void loadList(name);
}

function searchServices(): void {
  reloadFirstPage("services");
}

function resetServiceFilters(): void {
  serviceFilters.keyword = "";
  serviceFilters.status = "";
  reloadFirstPage("services");
}

function searchInvoices(): void {
  reloadFirstPage("invoices");
}

function resetInvoiceFilters(): void {
  invoiceFilters.status = "";
  invoiceFilters.type = "";
  reloadFirstPage("invoices");
}

function searchBalance(): void {
  reloadFirstPage("balance");
}

function resetBalanceFilters(): void {
  balanceFilters.event_type = "";
  reloadFirstPage("balance");
}

function searchLogs(): void {
  reloadFirstPage("logs");
}

function resetLogFilters(): void {
  logFilters.keyword = "";
  logFilters.start_date = "";
  logFilters.end_date = "";
  logFilters.ip_address = "";
  logFilters.source = "";
  reloadFirstPage("logs");
}

function reloadNotify(): void {
  lists.notify.page = 1;
  void loadList("notify");
}

async function loadDetail(): Promise<void> {
  loading.value = true;
  try {
    const result = await userApi.detail(userId.value);
    user.value = (result?.user || {}) as AdminUser;
    stats.value = (result?.stats || {}) as Record<string, string | number>;
    referral.value = (result?.referral || {}) as Record<string, unknown>;
  } catch {
    user.value = { id: userId.value };
  } finally {
    loading.value = false;
  }
}

function handleTabChange(name: string | number): void {
  const key = String(name);
  // 页签写回 URL：刷新或把链接发给同事都能落在同一个页签（basic 不带 tab 参数）
  const query = { ...route.query };
  if (key === "basic") delete query.tab;
  else query.tab = key;
  void router.replace({ query });
  if (key === "basic" || key === "referral") return;
  void loadList(key as ListName);
}

// ── 实例页签：远程状态刷新（与 v3 handleRefreshService 同源） ──
const refreshingServiceId = ref<unknown>(null);
const refreshingAllServices = ref(false);

async function refreshService(row: Row): Promise<void> {
  if (!row.id) return;
  refreshingServiceId.value = row.id;
  try {
    const detail = await userApi.serviceRemoteStatus(userId.value, row.id as number | string);
    // 只覆盖后端回写的状态字段，其余列保持列表值
    Object.assign(row, detail || {});
    ElMessage.success("实例状态已刷新");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    refreshingServiceId.value = null;
  }
}

async function refreshAllServices(): Promise<void> {
  const rows = lists.services.rows;
  if (!rows.length) return;
  refreshingAllServices.value = true;
  try {
    await userApi.refreshServiceStatuses(
      userId.value,
      rows.map((row) => row.id as number | string),
    );
    await loadList("services");
    ElMessage.success("已批量刷新实例状态");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    refreshingAllServices.value = false;
  }
}

// ── 子列表里的账单：详情弹窗、取消与退款 ──
const invoiceVisible = ref(false);
const invoicePanelRef = ref<InstanceType<typeof InvoiceDetailPanel>>();
const invoiceRow = ref<Row>({});

function openInvoice(row: Row): void {
  invoiceRow.value = row;
  invoiceVisible.value = true;
  void loadInvoiceActions(row);
}

/**
 * 列表接口的 AdminInvoiceSummaryResource 不含 payment_summary / refund_actions，
 * 退款按钮是否可用必须用用户维度详情补齐。
 */
async function loadInvoiceActions(row: Row): Promise<void> {
  try {
    const result = await userApi.invoiceDetail(userId.value, String(row.id));
    invoiceRow.value = { ...row, ...toRecord(result.invoice) };
  } catch {
    // 详情失败时保留列表行，退款按钮回落到状态判据
  }
}

function canCancelInvoice(row: Row): boolean {
  const status = Number(row.status ?? -1);
  const order = toRecord(row.order);
  const orderId = Number(order.id ?? row.order_id ?? 0) || 0;
  const orderStatus = Number(order.status ?? row.order_status ?? 0);
  // 与 v3 一致：订单已支付或不存在时不该允许取消账单（取消不可逆）
  const orderCancelable = orderId > 0 && orderStatus === 0;
  return hasPerm(AdminPermissions.INVOICE_MANAGE) && [0, 3].includes(status) && orderCancelable;
}

async function cancelInvoice(row: Row): Promise<void> {
  try {
    await ElMessageBox.confirm(`确认取消账单「${fieldValue(row.invoice_no)}」吗？`, "取消账单", {
      type: "warning",
      confirmButtonText: "确认取消",
      cancelButtonText: "取消",
    });
  } catch {
    return;
  }

  try {
    await invoiceApi.cancel(String(row.id));
    ElMessage.success("已取消账单");
    if (invoiceVisible.value) invoiceVisible.value = false;
    await loadList("invoices");
    await loadDetail();
  } catch {
    // 失败提示由请求层统一给出
  }
}

const invoiceRefundVisible = ref(false);
const invoiceRefundLoading = ref(false);
const invoiceRefundFormRef = ref<FormInstance>();
const invoiceRefundForm = reactive({
  refund_method: "balance" as "balance" | "original",
  amount: 0,
  remark: "",
});
const invoiceRefundMax = computed(() =>
  Number(invoiceRow.value.paid_amount ?? invoiceRow.value.amount ?? 0),
);
/** 详情接口下发的 refund_actions 决定可退方式；缺失时才退回 v3 的支付宝判据 */
const invoiceRefundActions = computed(() => toRecord(invoiceRow.value.refund_actions));
const canOriginalInvoiceRefund = computed(() => {
  const actions = invoiceRefundActions.value;
  if ("can_original" in actions) return actions.can_original === true;
  return (
    String(toRecord(invoiceRow.value.payment_summary).gateway || "").toLowerCase() === "alipay"
  );
});

function canRefundInvoice(row: Row): boolean {
  // 后端 resolveInvoiceRefundActions 只对「已支付」放行；是否真的可退再由 refund_actions 判断
  return hasPerm(AdminPermissions.INVOICE_MANAGE) && Number(row.status ?? -1) === 1;
}

function isRefundAllowed(row: Row): boolean {
  const actions = toRecord(row.refund_actions);
  if ("can_balance" in actions || "can_original" in actions) {
    return actions.can_balance === true || actions.can_original === true;
  }
  return true;
}

const invoiceRefundBlockedReason = computed(() => {
  const actions = invoiceRefundActions.value;
  return String(actions.blocked_reason || actions.original_blocked_reason || "");
});

function openInvoiceRefund(): void {
  if (!isRefundAllowed(invoiceRow.value)) return;
  invoiceRefundForm.refund_method = "balance";
  invoiceRefundForm.amount = invoiceRefundMax.value;
  invoiceRefundForm.remark = "";
  invoiceRefundVisible.value = true;
  invoiceRefundFormRef.value?.clearValidate();
}

async function submitInvoiceRefund(): Promise<void> {
  const valid = await invoiceRefundFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  const invoiceNo = fieldValue(invoiceRow.value.invoice_no);
  try {
    await ElMessageBox.confirm(
      `确认对账单「${invoiceNo}」退款 ${formatMoney(invoiceRefundForm.amount)} 吗？退款后不可撤销。`,
      "账单退款",
      { type: "warning", confirmButtonText: "确认退款", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  invoiceRefundLoading.value = true;
  try {
    await userApi.refundInvoice(userId.value, String(invoiceRow.value.id), {
      refund_method: invoiceRefundForm.refund_method,
      amount: invoiceRefundForm.amount,
      remark: invoiceRefundForm.remark,
    });
    ElMessage.success("账单已完成退款");
    invoiceRefundVisible.value = false;
    invoiceVisible.value = false;
    await Promise.all([loadList("invoices"), loadDetail()]);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    invoiceRefundLoading.value = false;
  }
}

const refundRules: FormRules = {
  refund_method: [{ required: true, message: "请选择退款方式", trigger: "change" }],
  amount: [
    { required: true, message: "请输入退款金额", trigger: "blur" },
    {
      validator: (_rule, value, callback) => {
        const amount = Number(value || 0);
        if (amount < 0.01) callback(new Error("退款金额不能低于 0.01"));
        else if (amount > invoiceRefundMax.value) callback(new Error("退款金额不能超过已付金额"));
        else callback();
      },
      trigger: "blur",
    },
  ],
  remark: [
    { required: true, message: "请输入退款原因", trigger: "blur" },
    { min: 2, max: 200, message: "退款原因需 2-200 字", trigger: "blur" },
  ],
};

// ── 编辑资料 ──
const editVisible = ref(false);
const savingProfile = ref(false);
const editFormRef = ref<FormInstance>();
const editForm = reactive<{
  nickname: string;
  phone: string;
  status: number;
  agent_group_id?: number | string;
}>({
  nickname: "",
  phone: "",
  status: 1,
  agent_group_id: undefined,
});
const agentGroupOptions = ref<Array<{ id: number | string; name: string }>>([]);
const editRules: FormRules = {
  nickname: [{ max: 50, message: "昵称最多 50 字", trigger: "blur" }],
};

function openEdit(): void {
  editForm.nickname = String(user.value.nickname || "");
  editForm.phone = String(user.value.phone || "");
  editForm.status = Number(user.value.status ?? 1);
  const group = toRecord(user.value.agent_group);
  editForm.agent_group_id = group.id ? (group.id as number | string) : undefined;
  editVisible.value = true;
  if (!agentGroupOptions.value.length) void loadAgentGroups();
  void nextTick(() => editFormRef.value?.clearValidate());
}

async function loadAgentGroups(): Promise<void> {
  // 代理组下拉只用于编辑资料；取不到不影响其它表单，失败静默
  try {
    agentGroupOptions.value = (await agentGroupApi.list()) as Array<{
      id: number | string;
      name: string;
    }>;
  } catch {
    agentGroupOptions.value = [];
  }
}

// ── 添加实例（v3 openAddServiceDialog / POST users/{id}/services） ──
const addServiceVisible = ref(false);
const addServiceSubmitting = ref(false);
const addServiceFormRef = ref<FormInstance>();
const productOptions = ref<Array<{ id: number | string; label: string }>>([]);
const productPricing = ref<Record<string, number>>({});
const osOptions = ref<Array<{ label: string; value: string }>>([]);
const addServiceForm = reactive({
  product_id: undefined as number | string | undefined,
  billing_cycle: "",
  amount: undefined as number | undefined,
  status: 1,
  name: "",
  os: "",
  auto_renew: false,
  create_order: false,
  create_invoice: false,
  deduct_balance: false,
  remark: "",
});

const addServiceRules: FormRules = {
  product_id: [{ required: true, message: "请选择商品", trigger: "change" }],
  billing_cycle: [{ required: true, message: "请选择计费周期", trigger: "change" }],
};

const CYCLE_LABEL: Record<string, string> = {
  hourly: "小时",
  daily: "天",
  weekly: "周",
  monthly: "月",
  quarterly: "季",
  semiannually: "半年",
  annually: "年",
  biennially: "两年",
  triennially: "三年",
  onetime: "一次性",
};

/** 周期选项来自商品自身的 pricing 键（后端没给价的周期不应出现） */
const billingOptions = computed(() =>
  Object.keys(productPricing.value)
    .filter((cycle) => cycle !== "onetime" || Object.keys(productPricing.value).length === 1)
    .map((cycle) => ({ value: cycle, label: CYCLE_LABEL[cycle] || cycle })),
);

async function openAddService(): Promise<void> {
  addServiceForm.product_id = undefined;
  addServiceForm.billing_cycle = "";
  addServiceForm.amount = undefined;
  addServiceForm.status = 1;
  addServiceForm.name = "";
  addServiceForm.os = "";
  addServiceForm.auto_renew = false;
  addServiceForm.create_order = false;
  addServiceForm.create_invoice = false;
  addServiceForm.deduct_balance = false;
  addServiceForm.remark = "";
  productPricing.value = {};
  addServiceVisible.value = true;
  void nextTick(() => addServiceFormRef.value?.clearValidate());

  if (!productOptions.value.length) {
    try {
      const page = await productApi.list({ page: 1, page_size: 200, status: 1 });
      productOptions.value = (page?.list || []).map((item) => ({
        id: Number(item.id),
        label: String(
          item.product_full_path || item.display_name || item.name || `商品 #${item.id}`,
        ),
      }));
    } catch {
      productOptions.value = [];
    }
  }
  if (!osOptions.value.length) {
    try {
      const response = await userApi.osOptions();
      osOptions.value = (response?.list || []).map((item) => ({
        label: String(item.label || item.name || item.value || ""),
        value: String(item.value || item.key || item.name || ""),
      }));
    } catch {
      osOptions.value = [];
    }
  }
}

async function onProductChange(productId: number | string | undefined): Promise<void> {
  productPricing.value = {};
  addServiceForm.billing_cycle = "";
  addServiceForm.amount = undefined;
  if (!productId) return;
  try {
    const detail = (await productApi.detail(productId)) as Row;
    const pricing = (detail.pricing || {}) as Record<string, unknown>;
    productPricing.value = Object.entries(pricing).reduce<Record<string, number>>(
      (resultMap, [cycle, value]) => {
        const amount = Number(value);
        if (Number.isFinite(amount)) resultMap[cycle] = amount;
        return resultMap;
      },
      {},
    );
    const cycles = Object.keys(productPricing.value);
    if (cycles.length === 1) {
      addServiceForm.billing_cycle = cycles[0];
      syncAmountFromCycle();
    }
  } catch {
    productPricing.value = {};
  }
}

function syncAmountFromCycle(): void {
  const value = productPricing.value[addServiceForm.billing_cycle];
  if (value !== undefined) addServiceForm.amount = value;
}

async function submitAddService(): Promise<void> {
  const valid = await addServiceFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  addServiceSubmitting.value = true;
  try {
    await userApi.storeService(userId.value, {
      product_id: Number(addServiceForm.product_id),
      billing_cycle: addServiceForm.billing_cycle,
      status: addServiceForm.status,
      name: addServiceForm.name,
      amount: addServiceForm.amount,
      auto_renew: addServiceForm.auto_renew ? 1 : 0,
      create_order: addServiceForm.create_order ? 1 : 0,
      create_invoice: addServiceForm.create_invoice ? 1 : 0,
      deduct_balance: addServiceForm.deduct_balance ? 1 : 0,
      os: addServiceForm.os,
      remark: addServiceForm.remark,
    });
    ElMessage.success("实例已创建");
    addServiceVisible.value = false;
    await Promise.all([loadList("services"), loadDetail()]);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    addServiceSubmitting.value = false;
  }
}

async function submitProfile(): Promise<void> {
  const valid = await editFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  const payload: UserUpdatePayload = {
    nickname: editForm.nickname,
    status: editForm.status,
    // 0 / 空 → null：后端用 null 表示移出代理组
    agent_group_id: editForm.agent_group_id ? Number(editForm.agent_group_id) : null,
  };
  const phone = editForm.phone.trim();
  // 没有隐私查看权限时回显的是脱敏号码（138****1234），原样提交会写坏数据；
  // 含 * 视为「未修改」，空串才是显式清空。
  if (!phone.includes("*")) payload.phone = phone;

  savingProfile.value = true;
  try {
    await userApi.update(userId.value, payload);
    ElMessage.success("用户资料已更新");
    editVisible.value = false;
    await loadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    savingProfile.value = false;
  }
}

// ── 重置登录密码（PUT users/{id} 的 password） ──
const resetPasswordVisible = ref(false);
const resettingPassword = ref(false);
const resetPasswordFormRef = ref<FormInstance>();
const resetPasswordForm = reactive({ password: "", confirmPassword: "" });
const resetPasswordRules: FormRules = {
  password: [
    { required: true, message: "请输入新密码", trigger: "blur" },
    { min: 8, message: "密码长度至少 8 位", trigger: "blur" },
  ],
  confirmPassword: [
    { required: true, message: "请再次输入新密码", trigger: "blur" },
    {
      validator: (_rule, value, callback) => {
        if (value !== resetPasswordForm.password) callback(new Error("两次输入的密码不一致"));
        else callback();
      },
      trigger: "blur",
    },
  ],
};

function openResetPassword(): void {
  resetPasswordForm.password = "";
  resetPasswordForm.confirmPassword = "";
  resetPasswordVisible.value = true;
  void nextTick(() => resetPasswordFormRef.value?.clearValidate());
}

async function submitResetPassword(): Promise<void> {
  const valid = await resetPasswordFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  try {
    await ElMessageBox.confirm(
      `确认为用户「${displayName.value}」重置登录密码吗？现有登录态不会失效。`,
      "重置登录密码",
      { type: "warning", confirmButtonText: "确认重置", cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  resettingPassword.value = true;
  try {
    await userApi.update(userId.value, { password: resetPasswordForm.password });
    ElMessage.success("登录密码已重置");
    resetPasswordVisible.value = false;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    resettingPassword.value = false;
  }
}

// ── 启用 / 禁用（PATCH users/{id}/status） ──
const statusSaving = ref(false);

async function toggleUserStatus(): Promise<void> {
  const enabled = !isEnabled.value;
  const action = enabled ? "启用" : "禁用";
  try {
    await ElMessageBox.confirm(
      enabled
        ? "确认启用该账号吗？启用后该用户可以正常登录。"
        : "确认禁用该账号吗？禁用后该用户将无法登录。",
      `${action}账号`,
      { type: "warning", confirmButtonText: `确认${action}`, cancelButtonText: "取消" },
    );
  } catch {
    return;
  }

  statusSaving.value = true;
  try {
    await userApi.toggleStatus(userId.value, enabled);
    ElMessage.success(`账号已${action}`);
    await loadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    statusSaving.value = false;
  }
}

// ── 代登录：新窗口 + postMessage 换一次性 code（协议与客户端 /client/login-as 对齐） ──
const loginAsLoading = ref(false);
const LOGIN_AS_READY_EVENT = "turaidc:login-as-ready";
const LOGIN_AS_CODE_EVENT = "turaidc:login-as-code";
const LOGIN_AS_READY_TIMEOUT_MS = 10000;

async function handleLoginAs(): Promise<void> {
  if (!canLoginAs.value) {
    ElMessage.error("当前账号没有代登录权限");
    return;
  }

  // 先同步开窗，避免 await 之后被浏览器当成非用户手势拦截
  const popup = window.open("about:blank", "_blank");
  if (!popup) {
    ElMessage.error("浏览器拦截了代登录窗口，请允许弹窗后重试");
    return;
  }

  loginAsLoading.value = true;
  try {
    const response = await userApi.loginAs(userId.value);
    const code = String(response?.login_code || "").trim();
    if (!code) {
      closeLoginAsPopup(popup);
      ElMessage.error("未获取到代登录凭证");
      return;
    }

    const target = resolveLoginAsTarget(response?.target_url);
    if (!target) {
      closeLoginAsPopup(popup);
      ElMessage.error("客户端代登录地址无效，请检查客户端控制台配置");
      return;
    }

    popup.location.replace(target);
    await waitForLoginAsReady(popup, target);
    popup.postMessage(
      { type: LOGIN_AS_CODE_EVENT, code },
      new URL(target, window.location.origin).origin,
    );
    ElMessage.success("已打开客户端登录页");
  } catch {
    closeLoginAsPopup(popup);
    ElMessage.error("代登录失败");
  } finally {
    loginAsLoading.value = false;
  }
}

function closeLoginAsPopup(popup: Window): void {
  if (!popup.closed) popup.close();
}

/**
 * 后端 target_url 已是完整的代登录页地址，只清空 query/hash，
 * 避免把旧票据或锚点带进新窗口。
 */
function resolveLoginAsTarget(targetUrl: string | undefined): string {
  const rawTarget = String(targetUrl || "").trim();
  if (!rawTarget) return "";
  try {
    const target = new URL(rawTarget, window.location.origin);
    if (!["http:", "https:"].includes(target.protocol)) return "";
    target.search = "";
    target.hash = "";
    return target.toString();
  } catch {
    return "";
  }
}

function waitForLoginAsReady(targetWindow: Window, targetUrl: string): Promise<void> {
  const targetOrigin = new URL(targetUrl, window.location.origin).origin;
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      window.removeEventListener("message", handleMessage);
      reject(new Error("客户端代登录窗口未完成初始化"));
    }, LOGIN_AS_READY_TIMEOUT_MS);

    function handleMessage(event: MessageEvent): void {
      if (event.source !== targetWindow || event.origin !== targetOrigin) return;
      if (event.data?.type !== LOGIN_AS_READY_EVENT) return;
      window.clearTimeout(timer);
      window.removeEventListener("message", handleMessage);
      resolve();
    }

    window.addEventListener("message", handleMessage);
  });
}

// ── 余额调账 ──
const rechargeVisible = ref(false);
const recharging = ref(false);
const rechargeFormRef = ref<FormInstance>();
const rechargeForm = reactive({ amount: 0, remark: "" });
const rechargeRules: FormRules = {
  amount: [
    { required: true, message: "请输入调整金额", trigger: "blur" },
    {
      validator: (_rule, value, callback) => {
        if (!value) callback(new Error("调整金额不能为 0"));
        else callback();
      },
      trigger: "blur",
    },
  ],
  remark: [{ required: true, message: "请填写操作备注", trigger: "blur" }],
};

function openRecharge(): void {
  rechargeForm.amount = 0;
  rechargeForm.remark = "";
  rechargeVisible.value = true;
}

async function submitRecharge(): Promise<void> {
  const valid = await rechargeFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  recharging.value = true;
  try {
    await userApi.recharge(userId.value, {
      amount: rechargeForm.amount,
      remark: rechargeForm.remark,
      // 同一次调账的重复提交（双击/重试）只会执行一次
      idempotency_key: crypto.randomUUID(),
    });
    ElMessage.success("调账成功");
    rechargeVisible.value = false;
    await loadDetail();
    lists.balance.page = 1;
    void loadList("balance");
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    recharging.value = false;
  }
}

// ── 管理员备注 ──
const noteVisible = ref(false);
const savingNote = ref(false);
const noteDraft = ref("");

function openNote(): void {
  noteDraft.value = String(user.value.admin_note || "");
  noteVisible.value = true;
}

async function submitNote(): Promise<void> {
  savingNote.value = true;
  try {
    await userApi.update(userId.value, { admin_note: noteDraft.value });
    ElMessage.success("备注已保存");
    noteVisible.value = false;
    await loadDetail();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    savingNote.value = false;
  }
}

function goBack(): void {
  router.push("/admin/users/list");
}

// 同一路由内切换到另一个用户（例如从账单里的用户链接跳进来）时组件会被复用
watch(userId, () => {
  user.value = { id: userId.value };
  stats.value = {};
  referral.value = {};
  void loadDetail();
  if (activeTab.value !== "basic" && activeTab.value !== "referral") {
    void loadList(activeTab.value as ListName);
  }
});

// 浏览器前进/后退改 ?tab= 时跟随，不重复写 URL
watch(
  () => route.query.tab,
  (value) => {
    const tab = Array.isArray(value) ? value[0] : value;
    const next = tab ? String(tab) : "basic";
    if (next === activeTab.value) return;
    activeTab.value = next;
    if (next !== "basic" && next !== "referral") void loadList(next as ListName);
  },
);

onMounted(() => {
  // 直接带 ?tab= 进来时落到对应页签并拉子列表；非法值回落到基本信息，避免空白页
  const VALID_TABS = ["referral", "services", "invoices", "balance", "tickets", "logs", "notify"];
  // v3 叫 notices，v4 改名 notify；旧分享链接照样落到通知记录
  const raw = String(route.query.tab || "");
  const tab = raw === "notices" ? "notify" : raw;
  if (VALID_TABS.includes(tab)) {
    activeTab.value = tab;
    void loadList(tab as ListName);
  }
  void loadDetail();
});
</script>

<style lang="scss" scoped>
.page-header__sep {
  margin: 0 6px;
  color: var(--el-text-color-placeholder);
}

// 动作多（代登录/编辑/重置密码/启停/刷新/返回），窄屏换行而不是挤出容器
.page-header__actions {
  flex-wrap: wrap;
  justify-content: flex-end;
}

:deep(.el-descriptions__table) {
  width: 100%;
}

.inline-edit {
  display: inline-flex;
  gap: 6px;
  align-items: center;

  &--start {
    justify-content: flex-start;
  }
}

// 操作日志的动作是一整串「GET api/v2/...」，强制单行，超出部分用 tooltip 看
.log-action {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

// 调账提示与表单项之间留出呼吸距离
.recharge-tip {
  margin-bottom: 18px;
}

// 邮件/短信切换与表格之间只留 12px
.notify-switch {
  margin-bottom: 12px;
}

.add-service-switches {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.invoice-dialog__body {
  height: min(66vh, 600px);
}

// 页签内的工具条只占一行；搜索/重置与主操作分列两端
.tab-filter {
  margin-bottom: 12px;

  :deep(.el-form--inline) {
    display: flex;
    flex-wrap: wrap;
    row-gap: 12px;
    align-items: center;
  }

  :deep(.el-form-item) {
    margin-right: 12px;
    margin-bottom: 0;
  }

  :deep(.el-form-item.filter-right) {
    flex-shrink: 0;
    margin-right: 0;
    margin-left: auto;
  }
}

// 表格里的实例名用 link 按钮，保留标题字号与左对齐
.cell-link {
  height: auto;
  padding: 0;
  font-size: inherit;
  font-weight: 600;
}

.form-hint {
  margin-left: 8px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
</style>
