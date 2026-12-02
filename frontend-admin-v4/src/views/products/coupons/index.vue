<template>
  <div class="page-container">
    <el-alert
      v-if="activeTab === 'coupons' && featureChecked && !couponFeatureEnabled"
      class="coupons-alert"
      type="warning"
      :closable="false"
      title="优惠券功能未启用：请先在系统设置里开启，否则无法新增或修改优惠券。"
    />

    <!-- 优惠券列表 -->
    <el-card v-if="activeTab === 'coupons'" class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="filters.keyword"
              placeholder="券名 / 描述"
              clearable
              style="width: 180px"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="filters.status"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option label="启用" value="1" />
              <el-option label="停用" value="0" />
              <el-option label="已过期" value="expired" />
            </el-select>
          </el-form-item>
          <el-form-item label="优惠类型">
            <el-select
              v-model="filters.discount_type"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option label="满减" value="fixed" />
              <el-option label="折扣" value="percentage" />
            </el-select>
          </el-form-item>
          <el-form-item label="作用范围">
            <el-select
              v-model="filters.discount_scope"
              placeholder="全部"
              clearable
              style="width: 120px"
              @change="handleSearch"
            >
              <el-option label="首月" value="first_month" />
              <el-option label="续费周期" value="recurring" />
              <el-option label="续费单" value="renew" />
            </el-select>
          </el-form-item>
          <el-form-item label="发放方式">
            <el-select
              v-model="filters.distribution_type"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleSearch"
            >
              <el-option label="公开领取" value="public" />
              <el-option label="定向发放" value="private" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">搜索</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-form-item>
          <el-form-item class="filter-right">
            <el-button
              type="primary"
              :disabled="!canManage || !couponFeatureEnabled"
              @click="openCouponDialog()"
            >
              <el-icon><Plus /></el-icon>
              新增优惠券
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="page-table-wrapper">
        <el-table
          v-loading="loading"
          class="page-table"
          :data="coupons"
          row-key="id"
          height="100%"
          border
          highlight-current-row
        >
          <el-table-column label="ID" width="80" fixed="left">
            <template #default="scope">{{ scope.row.id }}</template>
          </el-table-column>
          <el-table-column label="优惠券" min-width="260">
            <template #default="scope">
              <div class="cell-main">
                <div class="cell-main__title">
                  {{ fieldValue(scope.row.name) }}
                  <el-tag size="small" effect="plain">
                    {{
                      scope.row.distribution_type_label ||
                      distributionLabel(scope.row.distribution_type)
                    }}
                  </el-tag>
                  <el-tag
                    v-if="scope.row.coupon_campaign_name"
                    size="small"
                    type="warning"
                    effect="light"
                  >
                    活动券 · {{ scope.row.coupon_campaign_name }}
                  </el-tag>
                  <el-tag v-if="hasLockedFields(scope.row)" size="small" type="info" effect="plain">
                    部分字段已锁定
                  </el-tag>
                </div>
                <span class="cell-main__sub">{{ scope.row.description || "无描述" }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="优惠规则" min-width="220">
            <template #default="scope">
              <div class="cell-main__text">
                <div class="cell-main__title">
                  <el-tag
                    size="small"
                    :type="scope.row.discount_type === 'fixed' ? 'danger' : 'warning'"
                    effect="light"
                  >
                    {{
                      scope.row.discount_type_label || discountTypeLabel(scope.row.discount_type)
                    }}
                  </el-tag>
                  <el-tag size="small" type="primary" effect="light">
                    {{
                      scope.row.discount_scope_label || discountScopeLabel(scope.row.discount_scope)
                    }}
                  </el-tag>
                </div>
                <strong>{{ scope.row.discount_label || formatDiscount(scope.row) }}</strong>
                <span class="cell-main__sub">满 {{ moneyText(scope.row.min_amount) }} 可用</span>
                <span v-if="scope.row.max_discount_amount" class="cell-main__sub">
                  最高抵扣 {{ moneyText(scope.row.max_discount_amount) }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="使用情况" min-width="180">
            <template #default="scope">
              <div class="cell-main__text">
                <span>已使用 {{ scope.row.used_count || 0 }} 次</span>
                <span class="cell-main__sub">
                  {{ limitText(scope.row.total_usage_limit, scope.row.remaining_stock, "总量") }}
                </span>
                <span class="cell-main__sub">
                  {{ limitText(scope.row.per_user_limit, null, "每人") }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110" align="center">
            <template #default="scope">
              <el-tag :type="statusTheme(scope.row.display_status)" effect="light">
                {{ scope.row.display_status_label || statusLabel(scope.row) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="有效期" min-width="200">
            <template #default="scope">
              <div class="cell-main__text">
                <span class="cell-nowrap">
                  {{ scope.row.validity_text || validityText(scope.row) }}
                </span>
                <span class="cell-main__sub">{{ scope.row.display_status_reason || "-" }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" min-width="170">
            <template #default="scope">
              <span class="cell-nowrap">{{ formatDateTime(scope.row.updated_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="180" fixed="right" align="center">
            <template #default="scope">
              <el-button
                link
                type="primary"
                :disabled="editDisabled(scope.row)"
                @click="openCouponDialog(scope.row)"
              >
                编辑
              </el-button>
              <el-button
                link
                :loading="actionLoading === scope.row.id"
                :disabled="!canManage || !couponFeatureEnabled"
                @click="handleToggleStatus(scope.row)"
              >
                {{ Number(scope.row.status) === 1 ? "停用" : "启用" }}
              </el-button>
              <el-button
                link
                type="danger"
                :disabled="deleteDisabled(scope.row)"
                @click="handleDelete(scope.row)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的优惠券" :image-size="90" />
          </template>
        </el-table>
      </div>

      <Pagination
        v-model:page="pagination.pageNum"
        v-model:limit="pagination.pageSize"
        :total="total"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="fetchCoupons"
      />
    </el-card>

    <!-- 活动券管理 -->
    <el-card v-else class="page-content" shadow="never">
      <div class="page-filter">
        <el-form :inline="true" :model="campaignFilters" @submit.prevent="handleCampaignSearch">
          <el-form-item label="关键词">
            <el-input
              v-model="campaignFilters.keyword"
              placeholder="活动名称 / 描述"
              clearable
              style="width: 200px"
              @keyup.enter="handleCampaignSearch"
              @clear="handleCampaignSearch"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select
              v-model="campaignFilters.status"
              placeholder="全部"
              clearable
              style="width: 110px"
              @change="handleCampaignSearch"
            >
              <el-option label="运行中" value="1" />
              <el-option label="已停止" value="0" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleCampaignSearch">搜索</el-button>
            <el-button @click="handleCampaignReset">重置</el-button>
          </el-form-item>
          <el-form-item class="filter-right">
            <el-button type="primary" :disabled="!canManage" @click="openCampaignDialog()">
              <el-icon><Plus /></el-icon>
              新增活动券
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="page-table-wrapper">
        <el-table
          v-loading="campaignLoading"
          class="page-table"
          :data="campaigns"
          row-key="id"
          height="100%"
          border
        >
          <el-table-column label="ID" width="80" fixed="left">
            <template #default="scope">{{ scope.row.id }}</template>
          </el-table-column>
          <el-table-column label="活动" min-width="260">
            <template #default="scope">
              <div class="cell-main">
                <div class="cell-main__title">
                  {{ fieldValue(scope.row.name) }}
                  <el-tag size="small" effect="plain">自动发放</el-tag>
                  <el-tag
                    v-if="Number(scope.row.generated_coupon_count || 0) > 0"
                    size="small"
                    type="info"
                    effect="plain"
                  >
                    已生成
                  </el-tag>
                </div>
                <span class="cell-main__sub">{{ scope.row.description || "无描述" }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="发放规则" min-width="220">
            <template #default="scope">
              <div class="cell-main__text">
                <strong>{{ scope.row.schedule_text || scheduleText(scope.row) }}</strong>
                <span class="cell-main__sub">
                  下次执行：{{ scope.row.next_run_at || "未配置" }}
                </span>
                <span class="cell-main__sub">
                  {{
                    scope.row.valid_duration_hours
                      ? `领取后 ${scope.row.valid_duration_hours} 小时过期`
                      : "长期有效"
                  }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="优惠规则" min-width="220">
            <template #default="scope">
              <div class="cell-main__text">
                <div class="cell-main__title">
                  <el-tag
                    size="small"
                    :type="scope.row.discount_type === 'fixed' ? 'danger' : 'warning'"
                    effect="light"
                  >
                    {{
                      scope.row.discount_type_label || discountTypeLabel(scope.row.discount_type)
                    }}
                  </el-tag>
                  <el-tag size="small" type="primary" effect="light">
                    {{
                      scope.row.discount_scope_label || discountScopeLabel(scope.row.discount_scope)
                    }}
                  </el-tag>
                </div>
                <strong>{{ scope.row.discount_label || formatDiscount(scope.row) }}</strong>
                <span class="cell-main__sub">每批发放 {{ scope.row.issue_quantity || 0 }} 张</span>
                <span class="cell-main__sub">满 {{ moneyText(scope.row.min_amount) }} 可用</span>
                <span class="cell-main__sub">
                  {{
                    scope.row.per_user_limit ? `每人限 ${scope.row.per_user_limit} 张` : "每人不限"
                  }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="最近发放" min-width="220">
            <template #default="scope">
              <div class="cell-main__text">
                <span>{{ scope.row.last_dispatched_at || "尚未发放" }}</span>
                <span v-if="scope.row.last_coupon_name" class="cell-main__sub">
                  批次：{{ scope.row.last_coupon_name }}
                </span>
                <span v-if="scope.row.last_coupon_code" class="cell-main__sub">
                  券码：{{ scope.row.last_coupon_code }}
                </span>
                <span class="cell-main__sub">
                  累计 {{ scope.row.generated_coupon_count || 0 }} 批
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110" align="center">
            <template #default="scope">
              <el-tag
                :type="
                  Number(scope.row.status) === 1 || scope.row.display_status === 'active'
                    ? 'success'
                    : 'info'
                "
                effect="light"
              >
                {{
                  scope.row.display_status_label ||
                  (Number(scope.row.status) === 1 ? "运行中" : "已停止")
                }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" min-width="170">
            <template #default="scope">
              <span class="cell-nowrap">{{ formatDateTime(scope.row.updated_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right" align="center">
            <template #default="scope">
              <el-button
                link
                type="primary"
                :disabled="campaignEditDisabled(scope.row)"
                @click="openCampaignDialog(scope.row)"
              >
                编辑
              </el-button>
              <el-button
                link
                type="success"
                :loading="rowActionState[String(scope.row.id)] === 'trigger'"
                :disabled="!canManage || Number(scope.row.status) !== 1 || isRowBusy(scope.row.id)"
                @click="handleTrigger(scope.row)"
              >
                立即发放
              </el-button>
              <el-button
                link
                :loading="rowActionState[String(scope.row.id)] === 'toggle'"
                :disabled="!canManage || isRowBusy(scope.row.id)"
                @click="handleCampaignToggle(scope.row)"
              >
                {{ Number(scope.row.status) === 1 ? "停止" : "启用" }}
              </el-button>
              <el-button
                link
                type="danger"
                :loading="rowActionState[String(scope.row.id)] === 'delete'"
                :disabled="campaignDeleteDisabled(scope.row)"
                @click="handleCampaignDelete(scope.row)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="没有符合条件的活动券" :image-size="90" />
          </template>
        </el-table>
      </div>

      <Pagination
        v-model:page="campaignPagination.pageNum"
        v-model:limit="campaignPagination.pageSize"
        :total="campaignTotal"
        :page-sizes="[20, 50, 100]"
        class="page-pagination"
        @pagination="fetchCampaigns"
      />
    </el-card>

    <!-- 优惠券编辑 -->
    <el-drawer
      v-model="couponDrawerVisible"
      :title="couponForm.id ? '编辑优惠券' : '新增优惠券'"
      size="820px"
      destroy-on-close
    >
      <el-alert
        v-if="lockedFields.length"
        class="drawer-alert"
        type="warning"
        :closable="false"
        :title="`${lockReason || '该券已发放，部分字段不可修改。'}`"
      />
      <el-form ref="couponFormRef" :model="couponForm" :rules="couponRules" label-position="top">
        <div class="form-section">
          <div class="form-section__title">基础信息</div>
          <div class="form-grid">
            <el-form-item label="券名称" prop="name">
              <el-input
                v-model.trim="couponForm.name"
                maxlength="120"
                placeholder="如：新用户首月 8 折"
              />
            </el-form-item>
            <el-form-item label="发放方式">
              <el-select
                v-model="couponForm.distribution_type"
                :disabled="isFieldLocked('distribution_type')"
              >
                <el-option label="公开领取" value="public" />
                <el-option label="定向发放" value="private" />
              </el-select>
            </el-form-item>
            <el-form-item label="优惠类型">
              <el-select
                v-model="couponForm.discount_type"
                :disabled="isFieldLocked('discount_type')"
              >
                <el-option label="满减（固定金额）" value="fixed" />
                <el-option label="折扣（百分比）" value="percentage" />
              </el-select>
            </el-form-item>
            <el-form-item label="作用范围">
              <el-select
                v-model="couponForm.discount_scope"
                :disabled="isFieldLocked('discount_scope')"
              >
                <el-option label="首月" value="first_month" />
                <el-option label="续费周期" value="recurring" />
                <el-option label="续费单" value="renew" />
              </el-select>
            </el-form-item>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">规则</div>
          <div class="form-grid">
            <el-form-item
              :label="
                couponForm.discount_type === 'percentage' ? '折扣百分比（%）' : '优惠金额（元）'
              "
              prop="discount_value"
            >
              <el-input-number
                v-model="couponForm.discount_value"
                :min="0"
                :max="couponForm.discount_type === 'percentage' ? 100 : 999999999"
                :precision="couponForm.discount_type === 'percentage' ? 0 : 2"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="最低消费（元）">
              <el-input-number
                v-model="couponForm.min_amount"
                :min="0"
                :precision="2"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="最高抵扣（元）">
              <el-input-number
                v-model="couponForm.max_discount_amount"
                :min="0"
                :precision="2"
                placeholder="不限"
                clearable
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="总量限制">
              <el-input-number
                v-model="couponForm.total_usage_limit"
                :min="0"
                placeholder="不限"
                clearable
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="每人限用">
              <el-input-number
                v-model="couponForm.per_user_limit"
                :min="0"
                placeholder="不限"
                clearable
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="排序">
              <el-input-number v-model="couponForm.sort_order" :min="0" style="width: 100%" />
            </el-form-item>
            <el-form-item label="状态">
              <el-switch
                v-model="couponForm.status"
                :active-value="1"
                :inactive-value="0"
                active-text="启用"
                inactive-text="停用"
              />
            </el-form-item>
            <el-form-item label="仅限首单">
              <el-switch v-model="couponForm.first_order_only" />
            </el-form-item>
            <el-form-item label="允许代理使用">
              <el-switch v-model="couponForm.allow_agent" />
            </el-form-item>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">有效期与范围</div>
          <div class="form-grid">
            <el-form-item label="生效时间">
              <el-date-picker
                v-model="couponForm.starts_at"
                type="datetime"
                value-format="YYYY-MM-DD HH:mm:ss"
                placeholder="不填表示立即生效"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="失效时间">
              <el-date-picker
                v-model="couponForm.expires_at"
                type="datetime"
                value-format="YYYY-MM-DD HH:mm:ss"
                placeholder="不填表示长期有效"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="适用计费周期" class="form-span-2">
              <el-select
                v-model="couponForm.billing_cycles"
                multiple
                clearable
                placeholder="不选表示全部周期"
              >
                <el-option
                  v-for="item in BILLING_CYCLE_OPTIONS"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="适用商品（使用范围）" class="form-span-2">
              <ProductBindingSelect
                v-model="couponForm.product_ids"
                placeholder="不选表示全部商品"
              />
            </el-form-item>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">发放对象</div>
          <div class="user-picker-head">
            <span v-if="couponForm.distribution_type === 'private'">
              定向券只会发放给下列用户；搜索后点「添加」加入名单。
            </span>
            <span v-else>公开券由用户自行领取，无需指定名单。</span>
            <el-tag
              :type="couponForm.distribution_type === 'private' ? 'primary' : 'info'"
              effect="light"
            >
              {{ distributionLabel(couponForm.distribution_type) }}
            </el-tag>
          </div>
          <div v-if="couponForm.distribution_type === 'private'" class="user-picker">
            <div class="user-picker__col">
              <el-input
                v-model="userKeyword"
                placeholder="搜索手机号 / 邮箱 / 昵称 / 用户 ID"
                clearable
                :loading="userSearchLoading"
                @keyup.enter="searchUsers"
                @clear="searchUsers"
              >
                <template #append>
                  <el-button :loading="userSearchLoading" @click="searchUsers">搜索</el-button>
                </template>
              </el-input>
              <div class="user-picker__title">搜索结果 {{ userSearchResults.length }} 条</div>
              <div class="user-picker__list">
                <button
                  v-for="item in userSearchResults"
                  :key="item.value"
                  type="button"
                  class="user-picker__item"
                  @click="toggleUser(item)"
                >
                  <span class="user-picker__item-title">{{ item.title }}</span>
                  <span class="user-picker__item-meta">{{ item.meta }}</span>
                  <em>{{ couponForm.user_ids.includes(item.value) ? "已选" : "添加" }}</em>
                </button>
                <el-empty
                  v-if="!userSearchResults.length"
                  description="没有搜索结果"
                  :image-size="60"
                />
              </div>
            </div>
            <div class="user-picker__col">
              <div class="user-picker__title">已选 {{ selectedUsers.length }} 人</div>
              <div class="user-picker__list">
                <button
                  v-for="item in selectedUsers"
                  :key="item.value"
                  type="button"
                  class="user-picker__item"
                  @click="removeUser(item.value)"
                >
                  <span class="user-picker__item-title">{{ item.title }}</span>
                  <span class="user-picker__item-meta">{{ item.meta }}</span>
                  <em>移除</em>
                </button>
                <el-empty
                  v-if="!selectedUsers.length"
                  description="还没有选择用户"
                  :image-size="60"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">描述与备注</div>
          <el-form-item label="商品券说明">
            <el-input
              v-model="couponForm.description"
              type="textarea"
              :rows="3"
              maxlength="255"
              show-word-limit
            />
          </el-form-item>
          <el-form-item label="管理员备注">
            <el-input
              v-model="couponForm.remark"
              type="textarea"
              :rows="3"
              maxlength="255"
              show-word-limit
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="closeCouponDrawer">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitCoupon">保存</el-button>
      </template>
    </el-drawer>

    <!-- 活动券编辑 -->
    <el-drawer
      v-model="campaignDrawerVisible"
      :title="campaignForm.id ? '编辑活动券' : '新增活动券'"
      size="820px"
      destroy-on-close
    >
      <el-form
        ref="campaignFormRef"
        :model="campaignForm"
        :rules="campaignRules"
        label-position="top"
      >
        <div class="form-section">
          <div class="form-section__title">基础信息</div>
          <div class="form-grid">
            <el-form-item label="活动名称" prop="name">
              <el-input
                v-model.trim="campaignForm.name"
                maxlength="120"
                placeholder="如：周五会员日 8 折券"
              />
            </el-form-item>
            <el-form-item label="发放星期" prop="weekdays">
              <el-select v-model="campaignForm.weekdays" multiple placeholder="选择每周哪几天发">
                <el-option
                  v-for="item in WEEKDAY_OPTIONS"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="发放时刻" prop="trigger_time">
              <el-time-picker
                v-model="campaignForm.trigger_time"
                value-format="HH:mm:ss"
                format="HH:mm:ss"
                placeholder="18:00:00"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="每批发放张数">
              <el-input-number v-model="campaignForm.issue_quantity" :min="1" style="width: 100%" />
            </el-form-item>
            <el-form-item label="状态">
              <el-switch
                v-model="campaignForm.status"
                :active-value="1"
                :inactive-value="0"
                active-text="运行中"
                inactive-text="停止"
              />
            </el-form-item>
            <el-form-item label="排序">
              <el-input-number v-model="campaignForm.sort_order" :min="0" style="width: 100%" />
            </el-form-item>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">优惠规则</div>
          <div class="form-grid">
            <el-form-item label="优惠类型">
              <el-select v-model="campaignForm.discount_type">
                <el-option label="满减（固定金额）" value="fixed" />
                <el-option label="折扣（百分比）" value="percentage" />
              </el-select>
            </el-form-item>
            <el-form-item label="作用范围">
              <el-select v-model="campaignForm.discount_scope">
                <el-option label="首月" value="first_month" />
                <el-option label="续费周期" value="recurring" />
                <el-option label="续费单" value="renew" />
              </el-select>
            </el-form-item>
            <el-form-item
              :label="
                campaignForm.discount_type === 'percentage' ? '折扣百分比（%）' : '优惠金额（元）'
              "
              prop="discount_value"
            >
              <el-input-number
                v-model="campaignForm.discount_value"
                :min="0"
                :max="campaignForm.discount_type === 'percentage' ? 100 : 999999999"
                :precision="campaignForm.discount_type === 'percentage' ? 0 : 2"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="最低消费（元）">
              <el-input-number
                v-model="campaignForm.min_amount"
                :min="0"
                :precision="2"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="最高抵扣（元）">
              <el-input-number
                v-model="campaignForm.max_discount_amount"
                :min="0"
                :precision="2"
                placeholder="不限"
                clearable
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="领取后有效期（小时）">
              <el-input-number
                v-model="campaignForm.valid_duration_hours"
                :min="1"
                placeholder="不填表示长期"
                clearable
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="每人限领">
              <el-input-number
                v-model="campaignForm.per_user_limit"
                :min="1"
                placeholder="不填表示不限"
                clearable
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="仅限首单">
              <el-switch v-model="campaignForm.first_order_only" />
            </el-form-item>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">时间与范围</div>
          <el-form-item label="适用计费周期">
            <el-select
              v-model="campaignForm.billing_cycles"
              multiple
              clearable
              placeholder="不选表示全部周期"
            >
              <el-option
                v-for="item in BILLING_CYCLE_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="适用商品（使用范围）">
            <ProductBindingSelect
              v-model="campaignForm.product_ids"
              placeholder="不选表示全部商品"
            />
          </el-form-item>
        </div>

        <div class="form-section">
          <div class="form-section__title">描述与备注</div>
          <el-form-item label="活动说明">
            <el-input
              v-model="campaignForm.description"
              type="textarea"
              :rows="3"
              maxlength="255"
              show-word-limit
            />
          </el-form-item>
          <el-form-item label="管理员备注">
            <el-input
              v-model="campaignForm.remark"
              type="textarea"
              :rows="3"
              maxlength="255"
              show-word-limit
            />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="campaignDrawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="campaignSaving" @click="submitCampaign">保存</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useRoute } from "vue-router";
import {
  BILLING_CYCLE_OPTIONS,
  WEEKDAY_OPTIONS,
  couponCampaignsApi,
  couponsApi,
  type CouponCampaignPayload,
  type CouponCampaignRecord,
  type CouponPayload,
  type CouponRecord,
} from "@/api/coupons";
import { ProductPermissions } from "@/api/products";
import { userApi } from "@/api/users";
import { fieldValue, formatDateTime } from "@/utils/format";
import { hasPerm } from "@/utils/permission";
import ProductBindingSelect from "../components/ProductBindingSelect.vue";

type RowData = Record<string, any>;

defineOptions({ name: "AdminCoupons" });

const route = useRoute();
// 两条路由共用本组件：/coupons 与 /coupon-campaigns
const activeTab = computed<"coupons" | "campaigns">(() =>
  route.path.endsWith("/coupon-campaigns") ? "campaigns" : "coupons",
);

const canManage = computed(() => hasPerm(ProductPermissions.COUPON_MANAGE));

/* ============ 优惠券 ============ */

interface UserOption {
  value: number;
  title: string;
  meta: string;
}

interface CouponForm {
  id: number | null;
  name: string;
  distribution_type: string;
  discount_scope: string;
  discount_type: string;
  discount_value: number;
  min_amount: number;
  max_discount_amount: number | null;
  billing_cycles: string[];
  product_ids: number[];
  first_order_only: boolean;
  allow_agent: boolean;
  user_ids: number[];
  total_usage_limit: number | null;
  per_user_limit: number | null;
  status: number;
  sort_order: number;
  starts_at: string;
  expires_at: string;
  description: string;
  remark: string;
}

const loading = ref(false);
/** 慢网连点搜索/翻页时，旧响应后到不能覆盖新结果 */
let couponSeq = 0;
const saving = ref(false);
const actionLoading = ref<number | string | null>(null);
const coupons = ref<CouponRecord[]>([]);
const total = ref(0);
const pagination = reactive({ pageNum: 1, pageSize: 20 });
const couponDrawerVisible = ref(false);
const couponFormRef = ref<FormInstance>();
const couponFeatureEnabled = ref(false);
const featureChecked = ref(false);
const lockedFields = ref<string[]>([]);
const lockReason = ref("");

const userKeyword = ref("");
const userSearchLoading = ref(false);
const userSearchResults = ref<UserOption[]>([]);
const userOptions = ref<UserOption[]>([]);

const filters = reactive({
  keyword: "",
  status: "" as string | number,
  discount_type: "",
  discount_scope: "",
  distribution_type: "",
});

function createDefaultCouponForm(): CouponForm {
  return {
    id: null,
    name: "",
    distribution_type: "public",
    discount_scope: "first_month",
    discount_type: "fixed",
    discount_value: 0,
    min_amount: 0,
    max_discount_amount: null,
    billing_cycles: [],
    product_ids: [],
    first_order_only: false,
    allow_agent: true,
    user_ids: [],
    total_usage_limit: null,
    per_user_limit: null,
    status: 1,
    sort_order: 0,
    starts_at: "",
    expires_at: "",
    description: "",
    remark: "",
  };
}

const couponForm = reactive<CouponForm>(createDefaultCouponForm());

const couponRules: FormRules = {
  name: [{ required: true, message: "请输入券名称", trigger: "blur" }],
  discount_value: [{ required: true, message: "请输入优惠值", trigger: "blur" }],
};

const selectedUsers = computed<UserOption[]>(() =>
  couponForm.user_ids.map((id) => {
    const matched = userOptions.value.find((item) => item.value === Number(id));
    return matched || { value: Number(id), title: `#${id}`, meta: "用户信息加载中" };
  }),
);

function distributionLabel(value: unknown) {
  return value === "private" ? "定向发放" : "公开领取";
}

function discountTypeLabel(value: unknown) {
  return value === "percentage" ? "折扣" : "满减";
}

function discountScopeLabel(value: unknown) {
  const map: Record<string, string> = {
    first_month: "首月",
    recurring: "续费周期",
    renew: "续费单",
  };
  return map[String(value || "")] || "-";
}

function statusTheme(value: unknown) {
  if (value === "active") return "success";
  if (value === "expired") return "warning";
  return "info";
}

function statusLabel(row: RowData) {
  if (row.display_status === "expired") return "已过期";
  return Number(row.status) === 1 ? "启用" : "停用";
}

function moneyText(value: unknown) {
  return `¥${Number(value || 0).toFixed(2)}`;
}

function formatDiscount(row: RowData) {
  const value = Number(row.discount_value_raw ?? row.discount_value ?? 0);
  return row.discount_type === "percentage" ? `${value}%` : moneyText(value);
}

function limitText(limit: unknown, remain: unknown, label: string) {
  if (!limit) return `${label}：不限`;
  if (remain !== null && remain !== undefined) return `${label}：${remain ?? 0} / ${limit}`;
  return `${label}：${limit}`;
}

function validityText(row: RowData) {
  if (!row.starts_at && !row.expires_at) return "长期有效";
  return `${row.starts_at || "立即"} ~ ${row.expires_at || "长期"}`;
}

function hasLockedFields(row: RowData) {
  return Array.isArray(row.locked_fields) && row.locked_fields.length > 0;
}

function editDisabled(row: RowData) {
  return !canManage.value || !couponFeatureEnabled.value || row.can_update === false;
}

function deleteDisabled(row: RowData) {
  return !canManage.value || !couponFeatureEnabled.value || row.can_delete === false;
}

function isFieldLocked(field: string) {
  return lockedFields.value.includes(field);
}

async function fetchCoupons() {
  const current = ++couponSeq;
  loading.value = true;
  try {
    const response = await couponsApi.list({
      page: pagination.pageNum,
      page_size: pagination.pageSize,
      ...(filters.keyword ? { keyword: filters.keyword.trim() } : {}),
      ...(filters.status !== "" ? { status: filters.status } : {}),
      ...(filters.discount_type ? { discount_type: filters.discount_type } : {}),
      ...(filters.discount_scope ? { discount_scope: filters.discount_scope } : {}),
      ...(filters.distribution_type ? { distribution_type: filters.distribution_type } : {}),
    });
    if (current !== couponSeq) return;
    coupons.value = (response?.list || []) as CouponRecord[];
    total.value = Number(response?.total || 0);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    if (current === couponSeq) loading.value = false;
  }
}

async function loadFeatureFlag() {
  try {
    const response = await couponsApi.summary();
    couponFeatureEnabled.value = Boolean(response?.enabled);
  } catch {
    couponFeatureEnabled.value = false;
  } finally {
    featureChecked.value = true;
  }
}

function handleSearch() {
  pagination.pageNum = 1;
  void fetchCoupons();
}

function handleReset() {
  filters.keyword = "";
  filters.status = "";
  filters.discount_type = "";
  filters.discount_scope = "";
  filters.distribution_type = "";
  pagination.pageNum = 1;
  void fetchCoupons();
}

function normalizeUserOption(row: Record<string, unknown>): UserOption {
  const id = Number(row.id);
  return {
    value: id,
    title: `#${id} / ${row.email || "无邮箱"}`,
    meta: `${row.phone || "无手机号"}${row.nickname ? ` / ${row.nickname}` : ""}`,
  };
}

function mergeUserOptions(items: UserOption[]) {
  const map = new Map(userOptions.value.map((item) => [item.value, item]));
  items.forEach((item) => map.set(item.value, item));
  userOptions.value = Array.from(map.values());
}

async function searchUsers() {
  userSearchLoading.value = true;
  try {
    const response = await userApi.list({
      page: 1,
      page_size: 50,
      ...(userKeyword.value.trim() ? { keyword: userKeyword.value.trim() } : {}),
    });
    const items = (response?.list || []).map((row) =>
      normalizeUserOption(row as Record<string, unknown>),
    );
    mergeUserOptions(items);
    userSearchResults.value = items;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    userSearchLoading.value = false;
  }
}

function toggleUser(item: UserOption) {
  couponForm.user_ids = couponForm.user_ids.includes(item.value)
    ? couponForm.user_ids.filter((id) => id !== item.value)
    : [...couponForm.user_ids, item.value];
}

function removeUser(id: number) {
  couponForm.user_ids = couponForm.user_ids.filter((item) => item !== Number(id));
}

async function ensureSelectedUsersLoaded(userIds: number[]) {
  const missing = userIds.filter(
    (id) => !userOptions.value.some((item) => item.value === Number(id)),
  );
  if (!missing.length) return;
  const results = await Promise.all(
    missing.map(async (userId) => {
      const response = await userApi.list({ page: 1, page_size: 1, keyword: String(userId) });
      const row = response?.list?.[0];
      return row ? normalizeUserOption(row as Record<string, unknown>) : null;
    }),
  );
  mergeUserOptions(results.filter((item): item is UserOption => !!item));
}

async function openCouponDialog(row?: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有优惠券管理权限");
    return;
  }
  if (!couponFeatureEnabled.value) {
    ElMessage.warning("优惠券功能未启用");
    return;
  }
  if (row?.can_update === false) {
    ElMessage.warning(String(row.lock_reason || "该券已发放，不能再修改"));
    return;
  }

  Object.assign(couponForm, createDefaultCouponForm());
  lockedFields.value = [];
  lockReason.value = "";

  if (row) {
    lockedFields.value = Array.isArray(row.locked_fields) ? [...row.locked_fields] : [];
    lockReason.value = String(row.lock_reason || "");
    Object.assign(couponForm, {
      id: Number(row.id),
      name: String(row.name || ""),
      distribution_type: String(row.distribution_type || "public"),
      discount_scope: String(row.discount_scope || "first_month"),
      discount_type: String(row.discount_type || "fixed"),
      discount_value: Number(row.discount_value_raw ?? row.discount_value ?? 0),
      min_amount: Number(row.min_amount_raw ?? row.min_amount ?? 0),
      max_discount_amount:
        row.max_discount_amount_raw === null || row.max_discount_amount_raw === undefined
          ? null
          : Number(row.max_discount_amount_raw || 0),
      billing_cycles: Array.isArray(row.billing_cycles) ? [...row.billing_cycles] : [],
      product_ids: Array.isArray(row.product_ids)
        ? row.product_ids.map(Number).filter(Boolean)
        : [],
      first_order_only: Boolean(row.first_order_only),
      allow_agent:
        row.allow_agent === undefined || row.allow_agent === null ? true : Boolean(row.allow_agent),
      user_ids: Array.isArray(row.user_ids) ? row.user_ids.map(Number).filter(Boolean) : [],
      total_usage_limit:
        row.total_usage_limit === null || row.total_usage_limit === undefined
          ? null
          : Number(row.total_usage_limit || 0),
      per_user_limit:
        row.per_user_limit === null || row.per_user_limit === undefined
          ? null
          : Number(row.per_user_limit || 0),
      status: Number(row.status ?? 1),
      sort_order: Number(row.sort_order || 0),
      starts_at: String(row.starts_at || ""),
      expires_at: String(row.expires_at || ""),
      description: String(row.description || ""),
      remark: String(row.remark || ""),
    });
  }

  couponDrawerVisible.value = true;
  if (couponForm.user_ids.length) await ensureSelectedUsersLoaded(couponForm.user_ids);
  userKeyword.value = "";
  void searchUsers();
}

function closeCouponDrawer() {
  couponDrawerVisible.value = false;
  couponFormRef.value?.clearValidate();
}

function buildCouponPayload(): CouponPayload {
  return {
    name: couponForm.name.trim(),
    description: couponForm.description.trim() || null,
    distribution_type: couponForm.distribution_type,
    discount_scope: couponForm.discount_scope,
    discount_type: couponForm.discount_type,
    discount_value: Number(couponForm.discount_value || 0),
    min_amount: Number(couponForm.min_amount || 0),
    max_discount_amount:
      couponForm.max_discount_amount === null ? null : Number(couponForm.max_discount_amount || 0),
    billing_cycles: couponForm.billing_cycles,
    product_ids: couponForm.product_ids.map(Number).filter((id) => id > 0),
    first_order_only: Boolean(couponForm.first_order_only),
    allow_agent: Boolean(couponForm.allow_agent),
    user_ids:
      couponForm.distribution_type === "private" ? couponForm.user_ids.filter((id) => id > 0) : [],
    total_usage_limit:
      couponForm.total_usage_limit === null ? null : Number(couponForm.total_usage_limit || 0),
    per_user_limit:
      couponForm.per_user_limit === null ? null : Number(couponForm.per_user_limit || 0),
    status: Number(couponForm.status ?? 1),
    sort_order: Number(couponForm.sort_order || 0),
    starts_at: couponForm.starts_at || null,
    expires_at: couponForm.expires_at || null,
    remark: couponForm.remark.trim() || null,
  };
}

async function submitCoupon() {
  if (!canManage.value) {
    ElMessage.warning("没有优惠券管理权限");
    return;
  }
  const valid = await couponFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  const value = Number(couponForm.discount_value || 0);
  if (value <= 0) {
    ElMessage.warning("优惠值必须大于 0");
    return;
  }
  if (couponForm.discount_type === "percentage" && value > 100) {
    ElMessage.warning("折扣百分比不能超过 100");
    return;
  }
  if (couponForm.distribution_type === "private" && !couponForm.user_ids.length) {
    ElMessage.warning("定向发放至少选择一个用户");
    return;
  }

  saving.value = true;
  try {
    const payload = buildCouponPayload();
    if (couponForm.id) {
      await couponsApi.update(couponForm.id, payload);
      ElMessage.success("优惠券已更新");
    } else {
      await couponsApi.create(payload);
      ElMessage.success("优惠券已创建");
    }
    couponDrawerVisible.value = false;
    await fetchCoupons();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    saving.value = false;
  }
}

async function handleToggleStatus(row: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有优惠券管理权限");
    return;
  }
  actionLoading.value = row.id;
  try {
    await couponsApi.toggleStatus(row.id, Number(row.status) !== 1);
    ElMessage.success("状态已更新");
    await fetchCoupons();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    actionLoading.value = null;
  }
}

async function handleDelete(row: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有优惠券管理权限");
    return;
  }
  if (row.can_delete === false) {
    ElMessage.warning(String(row.delete_reason || "该券已产生使用记录，不能删除"));
    return;
  }
  await ElMessageBox.confirm(`确认删除优惠券「${row.name || row.id}」？`, "删除优惠券", {
    type: "warning",
    confirmButtonText: "删除",
    cancelButtonText: "取消",
  });
  actionLoading.value = row.id;
  try {
    await couponsApi.delete(row.id);
    ElMessage.success("优惠券已删除");
    await fetchCoupons();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    actionLoading.value = null;
  }
}

/* ============ 活动券 ============ */

interface CampaignForm {
  id: number | null;
  name: string;
  weekdays: number[];
  trigger_time: string;
  issue_quantity: number;
  valid_duration_hours: number | null;
  discount_type: string;
  discount_scope: string;
  discount_value: number;
  min_amount: number;
  max_discount_amount: number | null;
  billing_cycles: string[];
  product_ids: number[];
  first_order_only: boolean;
  per_user_limit: number | null;
  status: number;
  sort_order: number;
  description: string;
  remark: string;
}

const campaignLoading = ref(false);
const campaignSaving = ref(false);
const campaigns = ref<CouponCampaignRecord[]>([]);
const campaignTotal = ref(0);
const campaignPagination = reactive({ pageNum: 1, pageSize: 20 });
const campaignDrawerVisible = ref(false);
const campaignFormRef = ref<FormInstance>();
const rowActionState = reactive<Record<string, string>>({});
const campaignFilters = reactive({ keyword: "", status: "" as string | number });

function createDefaultCampaignForm(): CampaignForm {
  return {
    id: null,
    name: "",
    weekdays: [5],
    trigger_time: "18:00:00",
    issue_quantity: 20,
    valid_duration_hours: 48,
    discount_type: "percentage",
    discount_scope: "first_month",
    discount_value: 80,
    min_amount: 0,
    max_discount_amount: null,
    billing_cycles: [],
    product_ids: [],
    first_order_only: false,
    per_user_limit: 1,
    status: 1,
    sort_order: 0,
    description: "",
    remark: "",
  };
}

const campaignForm = reactive<CampaignForm>(createDefaultCampaignForm());

const campaignRules: FormRules = {
  name: [{ required: true, message: "请输入活动名称", trigger: "blur" }],
  weekdays: [{ required: true, message: "请选择发放星期", trigger: "change" }],
  trigger_time: [{ required: true, message: "请选择发放时刻", trigger: "change" }],
  discount_value: [{ required: true, message: "请输入优惠值", trigger: "blur" }],
};

function scheduleText(row: RowData) {
  const weekdays = Array.isArray(row.weekdays) ? row.weekdays : [];
  const map = new Map(WEEKDAY_OPTIONS.map((item) => [item.value, item.label]));
  const dayText = weekdays.length
    ? weekdays.map((item) => map.get(Number(item)) || String(item)).join("、")
    : "未配置星期";
  return `${dayText} ${row.trigger_time || "未配置时刻"}`;
}

function campaignEditDisabled(row: RowData) {
  return !canManage.value || isRowBusy(row.id) || row.can_update === false;
}

function campaignDeleteDisabled(row: RowData) {
  return !canManage.value || isRowBusy(row.id) || row.can_delete === false;
}

function isRowBusy(rowId: number | string) {
  return Boolean(rowActionState[String(rowId)]);
}

async function fetchCampaigns() {
  campaignLoading.value = true;
  try {
    const response = await couponCampaignsApi.list({
      page: campaignPagination.pageNum,
      page_size: campaignPagination.pageSize,
      ...(campaignFilters.keyword ? { keyword: campaignFilters.keyword.trim() } : {}),
      ...(campaignFilters.status !== "" ? { status: campaignFilters.status } : {}),
    });
    campaigns.value = (response?.list || []) as CouponCampaignRecord[];
    campaignTotal.value = Number(response?.total || 0);
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    campaignLoading.value = false;
  }
}

function handleCampaignSearch() {
  campaignPagination.pageNum = 1;
  void fetchCampaigns();
}

function handleCampaignReset() {
  campaignFilters.keyword = "";
  campaignFilters.status = "";
  campaignPagination.pageNum = 1;
  void fetchCampaigns();
}

function openCampaignDialog(row?: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有活动券管理权限");
    return;
  }
  Object.assign(campaignForm, createDefaultCampaignForm());
  if (row) {
    Object.assign(campaignForm, {
      id: Number(row.id),
      name: String(row.name || ""),
      weekdays: Array.isArray(row.weekdays) ? row.weekdays.map(Number) : [5],
      trigger_time: String(row.trigger_time || "18:00:00"),
      issue_quantity: Number(row.issue_quantity || 1),
      valid_duration_hours:
        row.valid_duration_hours === null || row.valid_duration_hours === undefined
          ? null
          : Number(row.valid_duration_hours || 0),
      discount_type: String(row.discount_type || "fixed"),
      discount_scope: String(row.discount_scope || "first_month"),
      discount_value: Number(row.discount_value_raw ?? row.discount_value ?? 0),
      min_amount: Number(row.min_amount_raw ?? row.min_amount ?? 0),
      max_discount_amount:
        row.max_discount_amount_raw === null || row.max_discount_amount_raw === undefined
          ? null
          : Number(row.max_discount_amount_raw || 0),
      billing_cycles: Array.isArray(row.billing_cycles) ? [...row.billing_cycles] : [],
      product_ids: Array.isArray(row.product_ids)
        ? row.product_ids.map(Number).filter(Boolean)
        : [],
      first_order_only: Boolean(row.first_order_only),
      per_user_limit:
        row.per_user_limit === null || row.per_user_limit === undefined
          ? null
          : Number(row.per_user_limit || 0),
      status: Number(row.status ?? 1),
      sort_order: Number(row.sort_order || 0),
      description: String(row.description || ""),
      remark: String(row.remark || ""),
    });
  }
  campaignDrawerVisible.value = true;
}

function buildCampaignPayload(): CouponCampaignPayload {
  return {
    name: campaignForm.name.trim(),
    description: campaignForm.description.trim() || null,
    weekdays: campaignForm.weekdays.map(Number),
    trigger_time: campaignForm.trigger_time || null,
    issue_quantity: Number(campaignForm.issue_quantity || 0),
    valid_duration_hours:
      campaignForm.valid_duration_hours === null
        ? null
        : Number(campaignForm.valid_duration_hours || 0),
    discount_type: campaignForm.discount_type,
    discount_scope: campaignForm.discount_scope,
    discount_value: Number(campaignForm.discount_value || 0),
    min_amount: Number(campaignForm.min_amount || 0),
    max_discount_amount:
      campaignForm.max_discount_amount === null
        ? null
        : Number(campaignForm.max_discount_amount || 0),
    billing_cycles: campaignForm.billing_cycles,
    product_ids: campaignForm.product_ids.map(Number).filter((id) => id > 0),
    first_order_only: Boolean(campaignForm.first_order_only),
    per_user_limit:
      campaignForm.per_user_limit === null ? null : Number(campaignForm.per_user_limit || 0),
    status: Number(campaignForm.status ?? 1),
    sort_order: Number(campaignForm.sort_order || 0),
    remark: campaignForm.remark.trim() || null,
  };
}

async function submitCampaign() {
  if (!canManage.value) {
    ElMessage.warning("没有活动券管理权限");
    return;
  }
  const valid = await campaignFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  if (!campaignForm.weekdays.length) {
    ElMessage.warning("至少选择一个发放星期");
    return;
  }
  const value = Number(campaignForm.discount_value || 0);
  if (value <= 0) {
    ElMessage.warning("优惠值必须大于 0");
    return;
  }
  if (campaignForm.discount_type === "percentage" && value > 100) {
    ElMessage.warning("折扣百分比不能超过 100");
    return;
  }

  campaignSaving.value = true;
  try {
    const payload = buildCampaignPayload();
    if (campaignForm.id) {
      await couponCampaignsApi.update(campaignForm.id, payload);
      ElMessage.success("活动券已更新");
    } else {
      await couponCampaignsApi.create(payload);
      ElMessage.success("活动券已创建");
    }
    campaignDrawerVisible.value = false;
    await fetchCampaigns();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    campaignSaving.value = false;
  }
}

async function runCampaignAction(row: RowData, action: string, task: () => Promise<void>) {
  const key = String(row.id);
  if (isRowBusy(row.id)) return;
  rowActionState[key] = action;
  try {
    await task();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    if (rowActionState[key] === action) delete rowActionState[key];
  }
}

async function handleTrigger(row: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有活动券管理权限");
    return;
  }
  await ElMessageBox.confirm(`确认立即为「${row.name || row.id}」发放一批优惠券？`, "立即发放", {
    type: "warning",
    confirmButtonText: "发放",
    cancelButtonText: "取消",
  });
  await runCampaignAction(row, "trigger", async () => {
    await couponCampaignsApi.trigger(row.id);
    ElMessage.success("已提交发放任务");
    await fetchCampaigns();
  });
}

async function handleCampaignToggle(row: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有活动券管理权限");
    return;
  }
  await runCampaignAction(row, "toggle", async () => {
    await couponCampaignsApi.toggleStatus(row.id, Number(row.status) !== 1);
    ElMessage.success("状态已更新");
    await fetchCampaigns();
  });
}

async function handleCampaignDelete(row: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有活动券管理权限");
    return;
  }
  if (row.can_delete === false) {
    ElMessage.warning(String(row.lock_reason || "活动已生成过优惠券，不能删除"));
    return;
  }
  await ElMessageBox.confirm(`确认删除活动「${row.name || row.id}」？`, "删除活动券", {
    type: "warning",
    confirmButtonText: "删除",
    cancelButtonText: "取消",
  });
  await runCampaignAction(row, "delete", async () => {
    await couponCampaignsApi.delete(row.id);
    ElMessage.success("活动券已删除");
    await fetchCampaigns();
  });
}

onMounted(async () => {
  if (activeTab.value === "campaigns") {
    await fetchCampaigns();
    return;
  }
  await Promise.all([fetchCoupons(), loadFeatureFlag(), searchUsers()]);
});

// 两条路由复用同一组件实例：切 tab 必须自己补数据，否则会停在上一页的空白表格
watch(activeTab, async (tab) => {
  if (tab === "campaigns") {
    await fetchCampaigns();
  } else {
    await Promise.all([fetchCoupons(), loadFeatureFlag()]);
  }
});
</script>

<style lang="scss" scoped>
.coupons-alert {
  margin-bottom: 0;
}

.page-filter :deep(.el-form-item) {
  flex-shrink: 0;
  margin-right: 12px;
}

.page-filter :deep(.el-form-item.filter-right) {
  flex-shrink: 0;
  margin-right: 0;
  margin-left: auto;
}

.cell-nowrap {
  white-space: nowrap;
}

.drawer-alert {
  margin-bottom: 12px;
}

.form-section {
  padding-top: 12px;
  margin-bottom: 8px;
  border-top: 1px solid var(--el-border-color-lighter);

  &:first-child {
    padding-top: 0;
    border-top: none;
  }
}

.form-section__title {
  margin-bottom: 12px;
  font-weight: 600;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
}

.form-span-2 {
  grid-column: span 2;
}

.user-picker-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.user-picker {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.user-picker__title {
  margin: 8px 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.user-picker__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 220px;
  padding: 4px;
  overflow-y: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.user-picker__item {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 4px;

  &:hover {
    background: var(--el-fill-color-light);
  }

  em {
    align-self: flex-end;
    font-size: 12px;
    font-style: normal;
    color: var(--el-color-primary);
  }
}

.user-picker__item-title {
  font-size: 13px;
}

.user-picker__item-meta {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
