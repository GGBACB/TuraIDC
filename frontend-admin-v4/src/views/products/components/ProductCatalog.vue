<template>
  <div class="page-container">
    <!-- 类型条坐在画布上：它是全页范围，不再单独占一张卡；没有类型时整条不渲染 -->
    <div v-if="productTypeOptions.length" class="catalog-scope">
      <el-button
        v-for="item in productTypeOptions"
        :key="item.value"
        :type="filters.product_type === item.value ? 'primary' : 'default'"
        :plain="filters.product_type !== item.value"
        @click="handleProductTypeChange(item.value)"
      >
        {{ item.label }}
        <span class="type-count">{{ item.usage_count || 0 }}</span>
      </el-button>
    </div>

    <div class="page-split">
      <aside class="page-aside catalog-aside">
        <div class="aside-inner">
          <div class="aside-inner__head">
            <el-input v-model="categoryKeyword" placeholder="搜索分类" clearable>
              <template #prefix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
            <el-button title="刷新分类" :loading="categoryLoading" @click="loadCategories">
              <el-icon><Refresh /></el-icon>
            </el-button>
          </div>
          <el-button
            v-if="canManage"
            type="primary"
            plain
            class="aside-inner__create"
            @click="openCategoryDialog()"
          >
            <el-icon><Plus /></el-icon>
            新增二级分类
          </el-button>

          <div v-loading="categoryLoading" class="aside-inner__scroll">
            <el-tree
              v-if="categoryTreeNodes.length"
              ref="categoryTreeRef"
              :data="categoryTreeNodes"
              node-key="key"
              :props="{ label: 'label', children: 'children' }"
              :current-node-key="selectedCategoryKey"
              :expand-on-click-node="false"
              highlight-current
              :default-expand-all="false"
              :filter-node-method="filterCategoryNode"
              @node-click="handleCategorySelect"
            >
              <template #default="{ data }">
                <div class="category-row">
                  <span class="category-level" :class="`is-level-${data.level}`">
                    L{{ data.level }}
                  </span>
                  <span class="category-name" :class="{ 'is-hidden': !data.visible }">
                    {{ data.label }}
                  </span>
                  <span
                    v-if="data.raw?.badge_text"
                    class="category-badge"
                    :class="`is-${data.raw.badge_tone || 'primary'}`"
                    :style="badgeInlineStyle(data.raw)"
                  >
                    {{ data.raw.badge_text }}
                  </span>
                  <el-tag v-if="!data.visible" size="small" type="warning" effect="light">
                    隐藏
                  </el-tag>
                  <span class="category-count">{{ data.productCount }}</span>
                  <el-dropdown
                    v-if="canManage"
                    trigger="click"
                    @command="(cmd) => handleCategoryCommand(cmd, data)"
                  >
                    <el-button link size="small" class="category-more">···</el-button>
                    <template #dropdown>
                      <el-dropdown-menu>
                        <el-dropdown-item command="up" :disabled="!data.canMoveUp">
                          上移
                        </el-dropdown-item>
                        <el-dropdown-item command="down" :disabled="!data.canMoveDown">
                          下移
                        </el-dropdown-item>
                        <el-dropdown-item v-if="data.level === 2" command="create-child" divided>
                          新增三级分类
                        </el-dropdown-item>
                        <el-dropdown-item command="batch-discount" divided>
                          设置折扣组
                        </el-dropdown-item>
                        <el-dropdown-item command="batch-console">设置控制台类型</el-dropdown-item>
                        <el-dropdown-item command="batch-cpu">设置 CPU 规格</el-dropdown-item>
                        <el-dropdown-item command="sync-description" divided>
                          同步上游描述
                        </el-dropdown-item>
                        <el-dropdown-item command="sync-settings">
                          描述自动同步设置
                        </el-dropdown-item>
                        <el-dropdown-item command="edit" divided>编辑</el-dropdown-item>
                        <el-dropdown-item command="delete">删除</el-dropdown-item>
                        <el-dropdown-item command="force-delete">彻底删除</el-dropdown-item>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                </div>
              </template>
            </el-tree>
            <el-empty
              v-else
              :description="categoryKeyword ? '没有匹配的分类' : '当前类型下还没有分类'"
              :image-size="70"
            />
          </div>
        </div>
      </aside>

      <div class="page-main">
        <el-card class="page-content catalog-card" shadow="never">
          <div class="page-filter">
            <el-form :inline="true" :model="filters" @submit.prevent="handleSearch">
              <el-form-item>
                <el-input
                  v-model="filters.keyword"
                  placeholder="商品名称 / 编码"
                  clearable
                  style="width: 180px"
                  @keyup.enter="handleSearch"
                  @clear="handleSearch"
                />
              </el-form-item>
              <el-form-item>
                <el-select
                  v-model="filters.status"
                  placeholder="上架状态"
                  clearable
                  style="width: 112px"
                  @change="handleSearch"
                >
                  <el-option label="已上架" :value="1" />
                  <el-option label="已下架" :value="0" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-select
                  v-model="filters.lifecycle_status"
                  style="width: 120px"
                  @change="handleSearch"
                >
                  <el-option label="正常商品" value="active" />
                  <el-option label="已删除" value="deleted" />
                  <el-option label="全部" value="all" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" @click="handleSearch">搜索</el-button>
                <el-button @click="handleReset">重置</el-button>
              </el-form-item>
              <el-form-item class="filter-right">
                <el-radio-group v-model="mode" size="small" class="view-mode">
                  <el-radio-button value="table">列表</el-radio-button>
                  <el-radio-button value="card">卡片</el-radio-button>
                </el-radio-group>
                <el-button plain @click="openTypeManager">
                  <el-icon><Setting /></el-icon>
                  管理类型
                </el-button>
                <el-button v-if="canManage" type="primary" @click="goCreate">
                  <el-icon><Plus /></el-icon>
                  新增商品
                </el-button>
              </el-form-item>
            </el-form>
          </div>

          <div v-if="selectedIds.length" class="batch-bar">
            <span>已选 {{ selectedIds.length }} 项</span>
            <div class="batch-bar__actions">
              <el-button size="small" plain @click="openBatchCategoryDialog">批量分类</el-button>
              <el-button
                size="small"
                plain
                @click="openBatchDialog('console-template', selectedRows())"
              >
                控制台类型
              </el-button>
              <el-button
                size="small"
                plain
                @click="openBatchDialog('discount-group', selectedRows())"
              >
                折扣组
              </el-button>
              <el-button size="small" plain @click="openBatchDialog('cpu-spec', selectedRows())">
                CPU 规格
              </el-button>
              <el-button size="small" plain :loading="splitPreviewLoading" @click="openSplitDialog">
                拆分为规格
              </el-button>
              <el-button size="small" plain @click="openHostnameDialog">主机名规则</el-button>
              <el-button
                size="small"
                plain
                :loading="descriptionSyncLoading"
                @click="syncProductDescription(selectedRows())"
              >
                同步上游描述
              </el-button>
              <el-button size="small" plain @click="openDescriptionSyncDialog('products')">
                描述自动同步
              </el-button>
              <el-button size="small" type="danger" plain @click="handleBatchDelete">
                删除
              </el-button>
              <el-button size="small" type="danger" plain @click="handleBatchForceDelete">
                彻底删除
              </el-button>
              <el-button size="small" text @click="clearSelection">清空选择</el-button>
            </div>
          </div>

          <div v-if="mode === 'table'" class="page-table-wrapper">
            <el-table
              ref="productTableRef"
              v-loading="productLoading"
              class="page-table"
              :data="products"
              row-key="id"
              height="100%"
              border
              @selection-change="handleSelectionChange"
            >
              <el-table-column type="selection" width="46" />
              <el-table-column label="ID" width="70">
                <template #default="scope">
                  <el-button link type="primary" @click="goEdit(scope.row)">
                    {{ scope.row.id }}
                  </el-button>
                </template>
              </el-table-column>
              <el-table-column label="商品" min-width="190">
                <template #default="scope">
                  <div class="cell-main">
                    <span class="cell-main__text">
                      <span class="cell-main__title" :class="{ 'is-off': !isVisible(scope.row) }">
                        {{ displayName(scope.row) }}
                      </span>
                      <span class="cell-main__sub">{{ subtitle(scope.row) }}</span>
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="分类" min-width="124" show-overflow-tooltip>
                <template #default="scope">
                  {{ scope.row.effective_product_group_full_name || "-" }}
                </template>
              </el-table-column>
              <el-table-column label="月价" min-width="96">
                <template #default="scope">{{ formatMonthlyPrice(scope.row) }}</template>
              </el-table-column>
              <el-table-column label="库存" min-width="78">
                <template #default="scope">{{ formatStock(scope.row.stock) }}</template>
              </el-table-column>
              <el-table-column label="已开通" min-width="82">
                <template #default="scope">
                  {{ Number(scope.row.active_services_count ?? scope.row.services_count ?? 0) }}
                </template>
              </el-table-column>
              <el-table-column label="CPU" min-width="112">
                <template #default="scope">
                  <div class="cell-main__text">
                    <span>{{ scope.row.cpu_model || "—" }}</span>
                    <span v-if="scope.row.cpu_turbo" class="cell-main__sub">
                      睿频 {{ scope.row.cpu_turbo }}
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="折扣组" min-width="102">
                <template #default="scope">
                  <el-tag v-if="scope.row.product_discount_group_id" size="small" effect="light">
                    {{
                      scope.row.product_discount_group_name ||
                      `折扣组 #${scope.row.product_discount_group_id}`
                    }}
                  </el-tag>
                  <span v-else class="cell-muted">未设置</span>
                </template>
              </el-table-column>
              <el-table-column label="排序" width="60" align="center">
                <template #default="scope">{{ scope.row.sort_order ?? 0 }}</template>
              </el-table-column>
              <el-table-column label="状态" width="86" align="center">
                <template #default="scope">
                  <el-tag :type="rowStatusTag(scope.row)" effect="light">
                    {{ rowStatusLabel(scope.row) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="84" fixed="right" align="center">
                <template #default="scope">
                  <el-dropdown trigger="click" @command="(cmd) => handleRowCommand(cmd, scope.row)">
                    <el-button link>更多</el-button>
                    <template #dropdown>
                      <el-dropdown-menu>
                        <template v-if="scope.row.is_deleted">
                          <el-dropdown-item command="restore">恢复</el-dropdown-item>
                          <el-dropdown-item command="force-delete">彻底删除</el-dropdown-item>
                        </template>
                        <template v-else>
                          <el-dropdown-item command="edit">编辑</el-dropdown-item>
                          <el-dropdown-item
                            command="move-up"
                            :disabled="!canMoveProduct(scope.row, 'up')"
                          >
                            上移
                          </el-dropdown-item>
                          <el-dropdown-item
                            command="move-down"
                            :disabled="!canMoveProduct(scope.row, 'down')"
                          >
                            下移
                          </el-dropdown-item>
                          <el-dropdown-item command="sync-description">
                            同步上游描述
                          </el-dropdown-item>
                          <el-dropdown-item command="spec-highlight">规格高亮</el-dropdown-item>
                          <el-dropdown-item command="console-template">控制台类型</el-dropdown-item>
                          <el-dropdown-item command="discount-group">代理折扣组</el-dropdown-item>
                          <el-dropdown-item command="toggle">
                            {{ Number(scope.row.status) === 1 ? "下架" : "上架" }}
                          </el-dropdown-item>
                          <el-dropdown-item command="delete">删除</el-dropdown-item>
                        </template>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                </template>
              </el-table-column>
              <template #empty>
                <el-empty
                  :description="
                    productLoading
                      ? '加载中'
                      : filters.keyword ||
                          filters.status !== '' ||
                          filters.lifecycle_status !== 'active'
                        ? '没有符合条件的商品'
                        : '该分类下还没有商品'
                  "
                  :image-size="90"
                />
              </template>
            </el-table>
          </div>

          <!-- 卡片视图：窄屏首选，手机上不用横向拖 11 列 -->
          <div v-else v-loading="productLoading" class="product-card-grid">
            <el-card
              v-for="row in products"
              :key="String(row.id)"
              shadow="never"
              class="product-card"
              @click="goEdit(row)"
            >
              <div class="product-card__head">
                <span class="product-card__name" :class="{ 'is-off': !isVisible(row) }">
                  {{ displayName(row) }}
                </span>
                <el-tag :type="rowStatusTag(row)" effect="light" size="small">
                  {{ rowStatusLabel(row) }}
                </el-tag>
              </div>
              <div class="product-card__sub">{{ subtitle(row) }}</div>
              <div class="product-card__cat">
                {{ row.effective_product_group_full_name || "-" }}
              </div>
              <div class="product-card__meta">
                <strong>{{ formatMonthlyPrice(row) }}</strong>
                <span>库存 {{ formatStock(row.stock) }}</span>
                <span>
                  已开通 {{ Number(row.active_services_count ?? row.services_count ?? 0) }}
                </span>
              </div>
              <div class="product-card__foot">
                <el-tag v-if="row.product_discount_group_id" size="small" effect="plain">
                  {{ row.product_discount_group_name || "未命名折扣组" }}
                </el-tag>
                <span v-else class="cell-muted">未设折扣组</span>
                <el-button link type="primary" @click.stop="goEdit(row)">编辑</el-button>
              </div>
            </el-card>
            <el-empty
              v-if="!productLoading && !products.length"
              description="没有符合条件的商品"
              :image-size="90"
            />
          </div>

          <Pagination
            v-model:page="pagination.pageNum"
            v-model:limit="pagination.pageSize"
            :total="total"
            :page-sizes="[20, 50, 100]"
            class="page-pagination"
            @pagination="fetchProducts"
          />
        </el-card>
      </div>
    </div>

    <!-- 分类编辑 -->
    <el-dialog
      v-model="categoryDialogVisible"
      :title="categoryDialogTitle"
      width="560px"
      destroy-on-close
    >
      <el-form
        ref="categoryFormRef"
        :model="categoryForm"
        :rules="categoryRules"
        label-width="110px"
      >
        <el-form-item label="分类名称" prop="name">
          <el-input v-model.trim="categoryForm.name" />
        </el-form-item>
        <el-form-item label="所属类型" prop="product_type">
          <el-select v-model="categoryForm.product_type" filterable style="width: 100%">
            <el-option
              v-for="item in productTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="categoryForm.level === 3" label="上级二级分类" prop="parent_id">
          <el-select v-model="categoryForm.parent_id" filterable style="width: 100%">
            <el-option
              v-for="item in secondLevelOptions"
              :key="item.key"
              :label="item.label"
              :value="Number(item.raw.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="副标题">
          <el-input v-model.trim="categoryForm.slogan" />
        </el-form-item>
        <!-- 角标只有二级分组有：卡片标题旁的小标签，一级/三级模型没有该列 -->
        <template v-if="categoryForm.level === 2">
          <el-form-item label="角标文字">
            <el-input
              v-model.trim="categoryForm.badge_text"
              maxlength="32"
              placeholder="如 热 / 新品，留空不显示"
            />
          </el-form-item>
          <el-form-item label="角标配色">
            <el-select v-model="categoryForm.badge_tone" style="width: 160px">
              <el-option
                v-for="tone in BADGE_TONES"
                :key="tone"
                :label="BADGE_TONE_LABELS[tone]"
                :value="tone"
              />
            </el-select>
            <el-color-picker
              v-if="categoryForm.badge_tone === 'custom'"
              v-model="categoryForm.badge_color"
              class="badge-color-picker"
            />
          </el-form-item>
          <el-form-item v-if="categoryForm.badge_text" label="预览">
            <span
              class="category-badge"
              :class="`is-${categoryForm.badge_tone || 'primary'}`"
              :style="badgeInlineStyle(categoryForm)"
            >
              {{ categoryForm.badge_text }}
            </span>
          </el-form-item>
        </template>
        <el-form-item label="排序">
          <el-input-number v-model="categoryForm.sort_order" :min="0" />
        </el-form-item>
        <el-form-item label="前台可见">
          <el-switch v-model="categoryForm.is_visible" :active-value="1" :inactive-value="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="categoryDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="categorySubmitting" @click="submitCategory">
          保存
        </el-button>
      </template>
    </el-dialog>

    <!-- 类型管理 -->
    <el-dialog v-model="typeManagerVisible" title="商品类型管理" width="880px" destroy-on-close>
      <div class="type-manager">
        <div class="type-manager__editor">
          <strong>{{ editingTypeValue ? "编辑类型" : "新增类型" }}</strong>
          <el-form :model="typeForm" label-position="top" class="type-form">
            <div class="type-grid">
              <el-form-item label="类型名称" required>
                <el-input v-model.trim="typeForm.label" maxlength="40" />
              </el-form-item>
              <el-form-item label="业务类型" required>
                <el-select v-model="typeForm.product_type" style="width: 100%">
                  <el-option
                    v-for="item in BUSINESS_PRODUCT_TYPES"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="前台路径 slug">
                <el-input
                  v-model.trim="typeForm.slug"
                  maxlength="60"
                  placeholder="留空按名称生成"
                />
              </el-form-item>
              <el-form-item label="图标（内置）">
                <el-select v-model="typeForm.icon" clearable style="width: 100%">
                  <el-option
                    v-for="item in ICON_OPTIONS"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
            </div>
            <div class="type-form__actions">
              <el-button type="primary" :loading="typeSubmitting" @click="submitType">
                {{ editingTypeValue ? "保存" : "新增" }}
              </el-button>
              <el-button @click="resetTypeForm">
                {{ editingTypeValue ? "取消编辑" : "重置" }}
              </el-button>
            </div>
          </el-form>
        </div>

        <div class="type-manager__list">
          <div class="type-manager__list-head">
            <span>
              {{ productTypes.length }} 个类型 · {{ typeManagerProductCount }} 个商品 ·
              {{ typeManagerHiddenCount }} 个隐藏
            </span>
            <el-button size="small" plain :loading="typeLoading" @click="loadProductTypes">
              刷新
            </el-button>
          </div>
          <div
            v-for="(item, index) in productTypes"
            :key="item.value"
            class="type-item"
            :class="{ 'is-hidden': item.is_hidden }"
          >
            <span class="type-item__order">{{ index + 1 }}</span>
            <div class="type-item__main">
              <strong>{{ item.label }}</strong>
              <span>{{ item.product_type }}{{ item.slug ? ` · /products/${item.slug}` : "" }}</span>
            </div>
            <span class="type-item__count">
              {{ item.usage_count || 0 }} 商品 / {{ item.group_count || 0 }} 分组
            </span>
            <div class="type-item__actions">
              <el-button
                link
                size="small"
                :disabled="index === 0"
                @click="moveType(item.value, -1)"
              >
                上移
              </el-button>
              <el-button
                link
                size="small"
                :disabled="index === productTypes.length - 1"
                @click="moveType(item.value, 1)"
              >
                下移
              </el-button>
              <el-button link size="small" type="primary" @click="editType(item)">编辑</el-button>
              <el-button link size="small" @click="toggleTypeHidden(item)">
                {{ item.is_hidden ? "显示" : "隐藏" }}
              </el-button>
              <el-button link size="small" type="danger" @click="deleteTypeItem(item)">
                删除
              </el-button>
            </div>
          </div>
          <el-empty v-if="!productTypes.length" description="还没有商品类型" :image-size="70" />
        </div>
      </div>
      <template #footer>
        <el-button @click="typeManagerVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 批量分类 -->
    <el-dialog v-model="batchCategoryVisible" title="批量分类" width="520px">
      <p class="dialog-summary">将 {{ selectedIds.length }} 个商品移动到目标分类</p>
      <el-form label-width="110px">
        <el-form-item label="目标分类">
          <el-tree-select
            v-model="batchCategoryKey"
            :data="categoryTreeNodes"
            :props="{ label: 'label', children: 'children' }"
            node-key="key"
            check-strictly
            filterable
            clearable
            placeholder="只能选择三级分类"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="batchCategoryVisible = false">取消</el-button>
        <el-button type="primary" :loading="batchCategorySubmitting" @click="submitBatchCategory">
          确认移动
        </el-button>
      </template>
    </el-dialog>

    <!-- 批量改属性 -->
    <el-dialog v-model="batchDialogVisible" :title="batchDialogTitle" width="520px">
      <p class="dialog-summary">
        {{
          batchTargetGroup
            ? `作用于分组「${batchTargetGroup.name}」下全部商品`
            : `作用于已选的 ${batchTargetIds.length} 个商品`
        }}
      </p>
      <el-form label-width="110px">
        <el-form-item v-if="batchKind === 'console-template'" label="控制台类型">
          <el-radio-group v-model="consoleTemplateValue">
            <el-radio-button value="compute">通用计算</el-radio-button>
            <el-radio-button value="port_mapping">端口映射</el-radio-button>
            <el-radio-button value="cdn">CDN</el-radio-button>
            <el-radio-button value="virtualhost">虚拟主机</el-radio-button>
          </el-radio-group>
          <p class="dialog-tip">不选则不提交：避免「打开看一眼就确定」把已有类型重置。</p>
        </el-form-item>
        <el-form-item v-else-if="batchKind === 'discount-group'" label="折扣组">
          <el-select
            v-model="discountGroupValue"
            clearable
            :loading="discountGroupLoading"
            style="width: 100%"
          >
            <el-option
              v-for="item in discountGroupOptions"
              :key="item.id"
              :label="item.name || item.code || item.id"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <template v-else>
          <el-form-item label="CPU 型号">
            <el-input
              v-model.trim="cpuModelValue"
              maxlength="120"
              placeholder="如 Xeon E5-2680 v4"
            />
          </el-form-item>
          <el-form-item label="睿频">
            <el-input v-model.trim="cpuTurboValue" maxlength="40" placeholder="如 3.3GHz" />
          </el-form-item>
          <p class="dialog-tip">留空表示清空该字段。</p>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="batchDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="batchSubmitting" @click="submitBatch">
          确认修改
        </el-button>
      </template>
    </el-dialog>

    <!-- 拆分为规格 -->
    <el-dialog v-model="splitDialogVisible" title="拆分为规格商品" width="680px">
      <p class="dialog-summary">
        已选 {{ splitTargetIds.length }} 个商品
        <template v-if="splitPreviewCount">· 预计拆分出 {{ splitPreviewCount }} 个规格</template>
        <template v-if="splitSkippedCount">· 跳过 {{ splitSkippedCount }} 个</template>
      </p>
      <div v-loading="splitPreviewLoading" class="split-preview">
        <div v-for="row in splitRows" :key="row.key" class="split-row">
          <div class="split-row__main">
            <strong>{{ row.display_name || "-" }}</strong>
            <span>{{ row.source_display_name || "-" }}</span>
          </div>
          <el-tag
            :type="row.action === 'update' ? 'warning' : 'success'"
            size="small"
            effect="light"
          >
            {{ row.action === "update" ? "更新已有" : row.action === "skip" ? "跳过" : "新增" }}
          </el-tag>
        </div>
        <el-empty
          v-if="!splitRows.length && !splitPreviewLoading"
          description="没有可拆分的规格"
          :image-size="70"
        />
      </div>
      <el-alert
        type="warning"
        :closable="false"
        title="拆分后会按规格生成新的商品记录，原商品保留；请确认预览无误。"
      />
      <template #footer>
        <el-button @click="splitDialogVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="splitSubmitting"
          :disabled="splitPreviewLoading || !splitRows.length"
          @click="submitSplit"
        >
          确认拆分
        </el-button>
      </template>
    </el-dialog>

    <!-- 主机名规则 -->
    <el-dialog v-model="hostnameDialogVisible" title="批量设置主机名规则" width="620px">
      <p class="dialog-summary">已选 {{ hostnameTargetIds.length }} 个商品</p>
      <el-alert
        v-if="hostnameMixed"
        type="warning"
        :closable="false"
        title="所选商品当前规则不一致，保存后会统一为新规则。"
        class="dialog-alert"
      />
      <el-form label-width="120px">
        <el-form-item label="生成策略">
          <el-radio-group v-model="hostnameForm.mode">
            <el-radio-button value="system">跟随上游</el-radio-button>
            <el-radio-button value="fixed">固定主机名</el-radio-button>
            <el-radio-button value="prefix">自定义前缀</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="hostnameForm.mode === 'fixed'" label="固定主机名">
          <el-input v-model.trim="hostnameForm.value" maxlength="200" />
        </el-form-item>
        <template v-if="hostnameForm.mode === 'prefix'">
          <el-form-item label="主机名前缀">
            <el-input v-model.trim="hostnameForm.value" maxlength="20" />
          </el-form-item>
          <el-form-item label="总长度">
            <el-input-number v-model="hostnameForm.length" :min="4" :max="63" />
          </el-form-item>
        </template>
      </el-form>
      <el-alert type="info" :closable="false" :title="hostnamePreview" />
      <template #footer>
        <el-button @click="hostnameDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="hostnameSubmitting" @click="submitHostname">
          保存规则
        </el-button>
      </template>
    </el-dialog>

    <!-- 规格高亮 -->
    <el-dialog v-model="specHighlightVisible" title="规格高亮" width="560px">
      <p class="dialog-summary">当前摘要：{{ specHighlightSummary || "—" }}</p>
      <p class="dialog-tip">留空的维度会按商品规格自动提取。</p>
      <div class="spec-highlight-form">
        <el-form label-position="top">
          <el-form-item
            v-for="dimension in specHighlightDimensions"
            :key="dimension.key"
            :label="dimension.label"
          >
            <el-input v-model="specHighlightForm[dimension.key]" clearable placeholder="自动提取" />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="specHighlightVisible = false">取消</el-button>
        <el-button type="primary" :loading="specHighlightSubmitting" @click="submitSpecHighlight">
          保存
        </el-button>
      </template>
    </el-dialog>

    <DescriptionSyncSettingsDialog
      v-model:visible="descriptionSyncVisible"
      :scope="descriptionSyncScope"
      :product-ids="descriptionSyncProductIds"
      :group-id="descriptionSyncGroupId"
      :group-level="descriptionSyncGroupLevel"
      :target-count="descriptionSyncTargetCount"
      @success="fetchProducts"
    />
  </div>
</template>

<script setup lang="ts">
import { Plus, Refresh, Search, Setting } from "@element-plus/icons-vue";
import type { FormInstance, FormRules } from "element-plus";
import { useRouter } from "vue-router";
import {
  ProductPermissions,
  productApi,
  type ProductCategoryRecord,
  type ProductDiscountGroupRecord,
  type ProductRecord,
  type ProductTypeRecord,
  type SpecHighlightDimension,
} from "@/api/products";
import { hasPerm } from "@/utils/permission";
import { useViewMode } from "@/composables/useViewMode";
import { notifyDescriptionSyncResult } from "./descriptionSync";

type RowData = Record<string, any>;

defineOptions({ name: "AdminProductCatalog" });

const router = useRouter();

/** 列表 / 卡片视图：手机默认卡片，桌面沿用上次选择 */
const { mode } = useViewMode();

const canManage = computed(() => hasPerm(ProductPermissions.PRODUCT_MANAGE));

/** 内置图标取值沿用库里既有的图标名（后端 ProductGroupIcon::ICON_ALIASES 归一后只认这 13 个） */
const ICON_OPTIONS = [
  { value: "server", label: "服务器" },
  { value: "cloud", label: "云" },
  { value: "control-platform", label: "控制台/游戏" },
  { value: "building", label: "机房/物理机" },
  { value: "desktop", label: "主机/桌面" },
  { value: "internet", label: "网络" },
  { value: "hard-disk-storage", label: "存储" },
  { value: "data-base", label: "数据库" },
  { value: "link", label: "域名/链接" },
  { value: "lock-on", label: "安全" },
  { value: "component-grid", label: "应用" },
  { value: "tools", label: "工具/其他" },
  { value: "shop", label: "商品" },
];

const BUSINESS_PRODUCT_TYPES = [
  { value: "cloud_server", label: "云服务器" },
  { value: "game_cloud", label: "游戏云" },
  { value: "cloud_desktop", label: "云桌面" },
  { value: "bare_metal", label: "裸金属" },
  { value: "physical_machine", label: "物理机" },
  { value: "web_hosting", label: "虚拟主机" },
  { value: "cdn", label: "CDN" },
  { value: "other", label: "其他" },
];

/* ===== 类型 ===== */
const productTypes = ref<ProductTypeRecord[]>([]);
const typeLoading = ref(false);
const typeSubmitting = ref(false);
const typeManagerVisible = ref(false);
const editingTypeValue = ref("");
const typeForm = reactive({ label: "", product_type: "cloud_server", slug: "", icon: "server" });

const productTypeOptions = computed(() =>
  productTypes.value.map((item) => ({ ...item, label: item.label || item.value })),
);
const typeManagerProductCount = computed(() =>
  productTypes.value.reduce((total, item) => total + Number(item.usage_count || 0), 0),
);
const typeManagerHiddenCount = computed(
  () => productTypes.value.filter((item) => item.is_hidden).length,
);

function normalizeBusinessProductType(value?: string) {
  const text = String(value || "").trim();
  return BUSINESS_PRODUCT_TYPES.some((item) => item.value === text) ? text : text || "other";
}

async function loadProductTypes() {
  typeLoading.value = true;
  try {
    productTypes.value = await productApi.types();
  } catch {
    productTypes.value = [];
  } finally {
    typeLoading.value = false;
  }
}

function openTypeManager() {
  typeManagerVisible.value = true;
  resetTypeForm();
  void loadProductTypes();
}

function resetTypeForm() {
  editingTypeValue.value = "";
  Object.assign(typeForm, { label: "", product_type: "cloud_server", slug: "", icon: "server" });
}

function editType(item: ProductTypeRecord) {
  editingTypeValue.value = item.value;
  Object.assign(typeForm, {
    label: item.label || "",
    product_type: normalizeBusinessProductType(item.product_type),
    slug: item.slug || "",
    icon: item.icon || "server",
  });
}

async function submitType() {
  if (!typeForm.label.trim()) {
    ElMessage.warning("请输入类型名称");
    return;
  }
  typeSubmitting.value = true;
  try {
    const payload = {
      label: typeForm.label.trim(),
      product_type: typeForm.product_type,
      slug: typeForm.slug.trim() || undefined,
      icon: typeForm.icon || undefined,
    };
    if (editingTypeValue.value) {
      await productApi.updateType(editingTypeValue.value, payload);
      ElMessage.success("类型已更新");
    } else {
      await productApi.createType(payload);
      ElMessage.success("类型已新增");
    }
    resetTypeForm();
    await loadProductTypes();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    typeSubmitting.value = false;
  }
}

async function moveType(value: string, direction: number) {
  const current = productTypes.value;
  const index = current.findIndex((item) => item.value === value);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= current.length) return;
  const next = [...current];
  [next[index], next[target]] = [next[target], next[index]];
  productTypes.value = next;
  try {
    await productApi.reorderTypes({ values: next.map((item) => item.value) });
  } catch {
    await loadProductTypes();
  }
}

async function toggleTypeHidden(item: ProductTypeRecord) {
  try {
    await productApi.updateType(item.value, { is_hidden: !item.is_hidden });
    ElMessage.success(item.is_hidden ? "已设为显示" : "已设为隐藏");
    await loadProductTypes();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function deleteTypeItem(item: ProductTypeRecord) {
  await ElMessageBox.confirm(
    `确认删除类型「${item.label}」？该类型下还有 ${item.usage_count || 0} 个商品、${item.group_count || 0} 个分组。`,
    "删除商品类型",
    { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" },
  );
  try {
    await productApi.deleteType(item.value);
    ElMessage.success("类型已删除");
    await loadProductTypes();
  } catch {
    // 失败提示由请求层统一给出
  }
}

/* ===== 分类 ===== */
interface CategoryNode {
  key: string;
  label: string;
  level: number;
  visible: boolean;
  productCount: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  raw: ProductCategoryRecord;
  children: CategoryNode[];
}

const categoryTree = ref<ProductCategoryRecord[]>([]);
const categoryLoading = ref(false);
const categoryKeyword = ref("");
const categoryTreeRef = ref();
const selectedCategoryKey = ref("");

const filters = reactive({
  keyword: "",
  product_type: "",
  status: "" as string | number,
  lifecycle_status: "active",
});

const pagination = reactive({ pageNum: 1, pageSize: 20 });
const products = ref<ProductRecord[]>([]);
const total = ref(0);
const productLoading = ref(false);
const productTableRef = ref();
const selectedIds = ref<Array<number | string>>([]);

function groupLevel(node: ProductCategoryRecord): number {
  const explicit = Number(node.effective_product_group_level || 0);
  if ([1, 2, 3].includes(explicit)) return explicit;
  if (Number(node.third_product_group_id || 0) > 0) return 3;
  if (Number(node.second_product_group_id || 0) > 0) return 2;
  return 1;
}

function groupEffectiveId(node: ProductCategoryRecord): number {
  const explicit = Number(node.effective_product_group_id || 0);
  if (explicit > 0) return explicit;
  const level = groupLevel(node);
  if (level === 3) return Number(node.third_product_group_id || node.id || 0);
  if (level === 2) return Number(node.second_product_group_id || node.id || 0);
  return Number(node.first_product_group_id || node.id || 0);
}

function categoryKey(node: ProductCategoryRecord) {
  return `${groupLevel(node)}:${groupEffectiveId(node)}`;
}

/**
 * 分类树按层级重排：v3 的商品挂在三级分组，二级分组只做分组容器。
 * 二级没有三级子级时仍展示，但选择后按二级自身筛选（后端接受二级 ID）。
 */
function buildCategoryNodes(nodes: ProductCategoryRecord[]): CategoryNode[] {
  return nodes.map((node) => {
    const children = Array.isArray(node.children) ? buildCategoryNodes(node.children) : [];
    const isVisible = Number(node.is_visible ?? 1) === 1;
    const productCount = Number(node.product_count ?? node.products_count ?? 0);
    return {
      key: categoryKey(node),
      label: String(node.name || node.label || `分类 #${node.id}`),
      level: groupLevel(node),
      visible: isVisible,
      productCount,
      canMoveUp: false,
      canMoveDown: false,
      raw: node,
      children,
    };
  });
}

const categoryTreeNodes = computed<CategoryNode[]>(() => {
  const nodes = buildCategoryNodes(categoryTree.value);
  // 同级排序按钮的可用性按扁平的「同父」顺序判断
  const mark = (list: CategoryNode[]) => {
    list.forEach((node, index) => {
      node.canMoveUp = index > 0;
      node.canMoveDown = index < list.length - 1;
      mark(node.children);
    });
  };
  mark(nodes);
  return nodes;
});

const selectedCategoryNode = computed(() => {
  const walk = (nodes: CategoryNode[]): CategoryNode | null => {
    for (const node of nodes) {
      if (node.key === selectedCategoryKey.value) return node;
      const matched = walk(node.children);
      if (matched) return matched;
    }
    return null;
  };
  return walk(categoryTreeNodes.value);
});

function filterCategoryNode(value: string, data: Record<string, unknown>) {
  if (!value) return true;
  return String(data.label || "").includes(value);
}

/** 收起是一级一级点开的；搜索时把命中项所在分支展开，避免「搜到了却看不见」 */
function expandMatchedNodes(keyword: string) {
  const tree = categoryTreeRef.value as
    | { store?: { _getAllNodes?: () => Array<{ data?: { label?: string }; expanded?: boolean }> } }
    | undefined;
  const nodes = tree?.store?._getAllNodes?.() || [];
  const key = keyword.trim().toLowerCase();
  for (const node of nodes) {
    if (!key) continue;
    if (
      String(node.data?.label || "")
        .toLowerCase()
        .includes(key)
    )
      node.expanded = true;
  }
}

watch(categoryKeyword, (value) => {
  categoryTreeRef.value?.filter(value);
  expandMatchedNodes(String(value || ""));
});

async function loadCategories() {
  categoryLoading.value = true;
  try {
    const response = await productApi.categories({
      first_product_group_code: filters.product_type,
    });
    categoryTree.value = response.tree || [];
    if (!categoryTree.value.some((node) => categoryKey(node) === selectedCategoryKey.value)) {
      const first = categoryTreeNodes.value[0];
      selectedCategoryKey.value = first ? first.key : "";
    }
  } catch {
    categoryTree.value = [];
  } finally {
    categoryLoading.value = false;
  }
}

function handleCategorySelect(data: CategoryNode) {
  selectedCategoryKey.value = data.key;
  pagination.pageNum = 1;
  void fetchProducts();
}

function groupPayloadFor(node: ProductCategoryRecord | null): Record<string, number | null> {
  if (!node) return {};
  const level = groupLevel(node);
  return {
    first_product_group_id: Number(node.first_product_group_id || 0) || null,
    second_product_group_id:
      Number(node.second_product_group_id || (level === 2 ? node.id : 0) || 0) || null,
    third_product_group_id:
      Number(node.third_product_group_id || (level === 3 ? node.id : 0) || 0) || null,
  };
}

/* ===== 商品列表 ===== */
function handleProductTypeChange(value: string) {
  filters.product_type = value;
  selectedCategoryKey.value = "";
  products.value = [];
  total.value = 0;
  pagination.pageNum = 1;
  void reloadScoped();
}

async function reloadScoped() {
  await loadCategories();
  await fetchProducts();
}

let productRequestSeq = 0;

async function fetchProducts() {
  // 分类/筛选切换很快，旧响应后到会把新列表盖回旧数据（v3 用 productRequestVersion 防这个）
  const seq = ++productRequestSeq;
  productLoading.value = true;
  try {
    const node = selectedCategoryNode.value;
    const response = await productApi.list({
      page: pagination.pageNum,
      page_size: pagination.pageSize,
      ...(filters.keyword ? { keyword: filters.keyword.trim() } : {}),
      first_product_group_code: filters.product_type || undefined,
      ...(filters.status !== "" ? { status: filters.status } : {}),
      lifecycle_status: filters.lifecycle_status || undefined,
      ...groupPayloadFor(node ? node.raw : null),
    });
    if (seq !== productRequestSeq) return;
    products.value = (response?.list || []) as ProductRecord[];
    total.value = Number(response?.total || 0);
    selectedIds.value = [];
    productTableRef.value?.clearSelection?.();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    if (seq === productRequestSeq) productLoading.value = false;
  }
}

// ── 商品排序（v3 的拖拽/键盘上移下移；这里用行菜单里的上移/下移，键盘可达） ──
function canMoveProduct(row: RowData, direction: "up" | "down"): boolean {
  const index = products.value.findIndex((item) => Number(item.id) === Number(row.id));
  if (index < 0) return false;
  const target = direction === "up" ? index - 1 : index + 1;
  return target >= 0 && target < products.value.length;
}

async function moveProduct(row: RowData, direction: "up" | "down"): Promise<void> {
  if (!canMoveProduct(row, direction)) return;
  const list = [...products.value];
  const fromIndex = list.findIndex((item) => Number(item.id) === Number(row.id));
  const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  const nextIds = list.map((item) => Number(item.id));
  const currentIds = products.value.map((item) => Number(item.id));
  if (nextIds.join(",") === currentIds.join(",")) return;
  await commitProductSort(nextIds);
}

async function commitProductSort(orderedIds: number[]): Promise<void> {
  productLoading.value = true;
  try {
    const node = selectedCategoryNode.value;
    // 筛选条件必须与列表请求一致：后端按「筛选后的全量列表」定位本页
    await productApi.sortOrder({
      product_ids: orderedIds,
      page: pagination.pageNum,
      page_size: pagination.pageSize,
      filters: {
        keyword: filters.keyword,
        first_product_group_code: filters.product_type || "",
        status: filters.status,
        lifecycle_status: filters.lifecycle_status,
        ...groupPayloadFor(node ? node.raw : null),
      },
    });
    ElMessage.success("商品排序已更新");
    await fetchProducts();
  } catch {
    await fetchProducts();
  } finally {
    productLoading.value = false;
  }
}

function handleSearch() {
  pagination.pageNum = 1;
  void fetchProducts();
}

function handleReset() {
  filters.keyword = "";
  filters.status = "";
  filters.lifecycle_status = "active";
  pagination.pageNum = 1;
  void fetchProducts();
}

function handleSelectionChange(rows: ProductRecord[]) {
  selectedIds.value = rows.map((row) => row.id);
}

function clearSelection() {
  productTableRef.value?.clearSelection?.();
  selectedIds.value = [];
}

function selectedRows() {
  const map = new Map(products.value.map((row) => [String(row.id), row]));
  return selectedIds.value
    .map((id) => map.get(String(id)))
    .filter((row): row is ProductRecord => !!row);
}

function isVisible(row: RowData) {
  return Number(row.status) === 1;
}

function rowStatusTag(row: RowData) {
  if (row.is_deleted) return "info";
  return Number(row.status) === 1 ? "success" : "warning";
}

function rowStatusLabel(row: RowData) {
  if (row.is_deleted) return "已删除";
  return Number(row.status) === 1 ? "已上架" : "已下架";
}

function displayName(row: RowData) {
  const candidates = [
    row.product_display_name,
    row.display_name,
    row.name,
    row.combined_display_name,
    row.custom_display_name,
    row.product_spec_display,
    row.cpu_memory_display,
  ];
  return String(candidates.map((item) => String(item ?? "").trim()).find(Boolean) || "-");
}

function subtitle(row: RowData) {
  const name = displayName(row);
  const candidates = [
    row.name,
    row.product_type_label,
    row.product_type,
    row.effective_product_group_full_name,
  ];
  return String(
    candidates.map((item) => String(item ?? "").trim()).find((item) => item && item !== name) ||
      "-",
  );
}

function formatMonthlyPrice(row: RowData) {
  const amount =
    row.monthly_price ??
    (row.primary_price?.cycle === "monthly" ? row.primary_price?.amount : null);
  if (amount === null || amount === undefined || amount === "") return "-";
  const numeric = Number(amount);
  return Number.isFinite(numeric) ? `¥ ${numeric.toFixed(2)}` : `¥ ${amount}`;
}

function formatStock(value: unknown) {
  const stock = Number(value);
  if (!Number.isFinite(stock)) return "-";
  return stock < 0 ? "不限" : String(stock);
}

function goCreate() {
  router.push({ name: "AdminProductCreate" });
}

function goEdit(row: RowData) {
  if (row.id) router.push(`/admin/products/list/${row.id}/edit`);
}

/* ===== 行操作 ===== */
async function handleRowCommand(command: string, row: RowData) {
  switch (command) {
    case "edit":
      goEdit(row);
      break;
    case "move-up":
      await moveProduct(row, "up");
      break;
    case "move-down":
      await moveProduct(row, "down");
      break;
    case "sync-description":
      await syncProductDescription([row as ProductRecord]);
      break;
    case "spec-highlight":
      await openSpecHighlightDialog(row);
      break;
    case "console-template":
      openBatchDialog("console-template", [row as ProductRecord]);
      break;
    case "discount-group":
      openBatchDialog("discount-group", [row as ProductRecord]);
      break;
    case "toggle":
      await toggleProduct(row);
      break;
    case "delete":
      await deleteProduct(row);
      break;
    case "restore":
      await restoreProduct(row);
      break;
    case "force-delete":
      await forceDeleteProduct(row);
      break;
    default:
      break;
  }
}

async function toggleProduct(row: RowData) {
  if (!canManage.value) {
    ElMessage.warning("没有商品管理权限");
    return;
  }
  try {
    await productApi.toggleStatus(row.id, Number(row.status) !== 1);
    ElMessage.success(Number(row.status) === 1 ? "商品已下架" : "商品已上架");
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function deleteProduct(row: RowData) {
  if (!canManage.value) return;
  await ElMessageBox.confirm(
    `确认删除商品「${displayName(row)}」？删除后可在「已删除」里恢复。`,
    "删除商品",
    {
      type: "warning",
      confirmButtonText: "删除",
      cancelButtonText: "取消",
    },
  );
  try {
    await productApi.delete(row.id);
    ElMessage.success("商品已删除");
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function restoreProduct(row: RowData) {
  try {
    await productApi.restore(row.id);
    ElMessage.success("商品已恢复");
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function forceDeleteProduct(row: RowData) {
  await ElMessageBox.confirm(
    `彻底删除会连同该商品的服务记录一起物理删除，无法恢复。确认删除「${displayName(row)}」？`,
    "彻底删除商品",
    { type: "error", confirmButtonText: "彻底删除", cancelButtonText: "取消" },
  );
  try {
    await productApi.forceDelete(row.id);
    ElMessage.success("商品已彻底删除");
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  }
}

/* ===== 批量删除 ===== */
async function handleBatchDelete() {
  if (!selectedIds.value.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  await ElMessageBox.confirm(`确认删除已选的 ${selectedIds.value.length} 个商品？`, "批量删除", {
    type: "warning",
    confirmButtonText: "删除",
    cancelButtonText: "取消",
  });
  try {
    const response = await productApi.batchDeleteProducts({
      product_ids: selectedIds.value.map(Number),
    });
    const deleted = Number(response?.deleted_count ?? 0);
    const failed = Array.isArray(response?.failed) ? response.failed.length : 0;
    ElMessage.success(
      deleted > 0
        ? `已删除 ${deleted} 个${failed ? `，跳过 ${failed} 个` : ""}`
        : `没有可删除的商品${failed ? `（${failed} 个被跳过）` : ""}`,
    );
    clearSelection();
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function handleBatchForceDelete() {
  if (!selectedIds.value.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  await ElMessageBox.confirm(
    `彻底删除已选的 ${selectedIds.value.length} 个商品及其服务记录，无法恢复。确认继续？`,
    "批量彻底删除",
    { type: "error", confirmButtonText: "彻底删除", cancelButtonText: "取消" },
  );
  try {
    const response = await productApi.batchForceDeleteProducts({
      product_ids: selectedIds.value.map(Number),
    });
    const deleted = Number(response?.deleted_count ?? 0);
    const services = Number(response?.deleted_services ?? 0);
    ElMessage.success(
      deleted > 0
        ? `已彻底删除 ${deleted} 个商品${services ? `、${services} 条服务` : ""}`
        : "没有可删除的商品",
    );
    clearSelection();
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  }
}

/* ===== 描述同步 ===== */
const descriptionSyncLoading = ref(false);
const descriptionSyncVisible = ref(false);
const descriptionSyncScope = ref<"products" | "group">("products");
const descriptionSyncProductIds = ref<number[]>([]);
const descriptionSyncGroupId = ref(0);
const descriptionSyncGroupLevel = ref(2);
const descriptionSyncTargetCount = ref(0);

async function syncProductDescription(rows: ProductRecord[]) {
  const ids = rows.map((row) => Number(row.id)).filter((id) => id > 0);
  if (!ids.length) {
    ElMessage.warning("请先选择商品");
    return;
  }
  descriptionSyncLoading.value = true;
  try {
    const response = await productApi.syncDescriptionBatch({ product_ids: ids });
    notifyDescriptionSyncResult(response);
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    descriptionSyncLoading.value = false;
  }
}

async function syncGroupDescription(node: CategoryNode) {
  descriptionSyncLoading.value = true;
  try {
    const response = await productApi.syncGroupDescription(groupEffectiveId(node.raw), {
      level: node.level,
    });
    notifyDescriptionSyncResult(response);
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    descriptionSyncLoading.value = false;
  }
}

function openDescriptionSyncDialog(scope: "products" | "group", node?: CategoryNode) {
  descriptionSyncScope.value = scope;
  descriptionSyncProductIds.value = scope === "products" ? selectedIds.value.map(Number) : [];
  descriptionSyncGroupId.value = node ? groupEffectiveId(node.raw) : 0;
  descriptionSyncGroupLevel.value = node ? node.level : 2;
  descriptionSyncTargetCount.value = node ? node.productCount : selectedIds.value.length;
  if (scope === "products" && !descriptionSyncProductIds.value.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  descriptionSyncVisible.value = true;
}

/* ===== 分类操作 ===== */
/** 角标预设配色：与导航角标同一套，custom 才走取色器 */
const BADGE_TONES = ["primary", "hot", "new", "success", "warning", "custom"] as const;

/** 角标配色中文名：落库仍是英文值，界面上给中文 */
const BADGE_TONE_LABELS: Record<(typeof BADGE_TONES)[number], string> = {
  primary: "品牌蓝",
  hot: "热红",
  new: "新绿",
  success: "浅绿",
  warning: "浅橙",
  custom: "自定义色",
};

function badgeInlineStyle(source: { badge_tone?: string; badge_color?: string }) {
  if (source.badge_tone !== "custom") return {};
  const color = String(source.badge_color || "");
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)
    ? { background: color, color: "#fff" }
    : {};
}

const categoryDialogVisible = ref(false);
const categorySubmitting = ref(false);
const categoryFormRef = ref<FormInstance>();
const categoryForm = reactive({
  key: "",
  level: 2,
  name: "",
  product_type: "",
  parent_id: 0 as number | string,
  slogan: "",
  badge_text: "",
  badge_tone: "primary",
  badge_color: "",
  sort_order: 0,
  is_visible: 1,
});

const categoryRules: FormRules = {
  name: [{ required: true, message: "请输入分类名称", trigger: "blur" }],
  product_type: [{ required: true, message: "请选择所属类型", trigger: "change" }],
  parent_id: [
    {
      validator: (_rule, value, callback) => {
        if (categoryForm.level === 3 && !Number(value || 0))
          callback(new Error("请选择上级二级分类"));
        else callback();
      },
      trigger: "change",
    },
  ],
};

const categoryDialogTitle = computed(() => {
  if (categoryForm.key) return "编辑分类";
  return categoryForm.level === 3 ? "新增三级分类" : "新增二级分类";
});

const secondLevelOptions = computed(() => {
  const result: CategoryNode[] = [];
  const walk = (nodes: CategoryNode[]) => {
    nodes.forEach((node) => {
      if (node.level === 2) result.push(node);
      walk(node.children);
    });
  };
  walk(categoryTreeNodes.value);
  return result;
});

function openCategoryDialog(parent?: CategoryNode) {
  Object.assign(categoryForm, {
    key: "",
    level: parent ? 3 : 2,
    name: "",
    product_type: filters.product_type || productTypeOptions.value[0]?.value || "",
    parent_id: parent ? Number(parent.raw.id) : 0,
    slogan: "",
    badge_text: "",
    badge_tone: "primary",
    badge_color: "",
    sort_order: 0,
    is_visible: 1,
  });
  categoryDialogVisible.value = true;
}

function openThirdCategoryDialog(parent: CategoryNode) {
  openCategoryDialog(parent);
}

function openEditCategoryDialog(node: CategoryNode) {
  Object.assign(categoryForm, {
    key: node.key,
    level: node.level,
    name: node.label,
    product_type: String(node.raw.first_product_group_code || filters.product_type || ""),
    parent_id: Number(node.raw.second_product_group_id || 0),
    slogan: String(node.raw.slogan || ""),
    badge_text: String(node.raw.badge_text || ""),
    badge_tone: String(node.raw.badge_tone || "primary"),
    badge_color: String(node.raw.badge_color || ""),
    sort_order: Number(node.raw.sort_order || 0),
    is_visible: Number(node.raw.is_visible ?? 1),
  });
  categoryDialogVisible.value = true;
}

async function submitCategory() {
  const valid = await categoryFormRef.value?.validate().catch(() => false);
  if (!valid) return;

  categorySubmitting.value = true;
  try {
    const typeRecord = productTypeOptions.value.find(
      (item) => item.value === categoryForm.product_type,
    );
    const payload: Record<string, unknown> = {
      name: categoryForm.name.trim(),
      effective_product_group_level: categoryForm.level,
      slogan: categoryForm.slogan,
      sort_order: Number(categoryForm.sort_order || 0),
      is_visible: Number(categoryForm.is_visible ?? 1),
    };
    if (categoryForm.level === 2) {
      payload.first_product_group_id = typeRecord?.first_product_group_id || undefined;
      payload.product_type = categoryForm.product_type;
      // 角标只属于二级分组：一级/三级表没有这三列
      payload.badge_text = categoryForm.badge_text.trim();
      payload.badge_tone = categoryForm.badge_tone || "primary";
      payload.badge_color = categoryForm.badge_tone === "custom" ? categoryForm.badge_color : "";
    } else {
      payload.second_product_group_id = Number(categoryForm.parent_id) || undefined;
    }

    if (categoryForm.key) {
      await productApi.updateCategory(categoryForm.key.split(":")[1], payload);
      ElMessage.success("分类已更新");
    } else {
      await productApi.createCategory(payload);
      ElMessage.success("分类已创建");
    }
    categoryDialogVisible.value = false;
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    categorySubmitting.value = false;
  }
}

async function handleCategoryCommand(command: string, node: CategoryNode) {
  switch (command) {
    case "up":
    case "down":
      await moveCategory(node, command === "up" ? -1 : 1);
      break;
    case "create-child":
      openThirdCategoryDialog(node);
      break;
    case "edit":
      openEditCategoryDialog(node);
      break;
    case "delete":
      await deleteCategory(node);
      break;
    case "force-delete":
      await forceDeleteCategory(node);
      break;
    case "sync-description":
      await syncGroupDescription(node);
      break;
    case "sync-settings":
      openDescriptionSyncDialog("group", node);
      break;
    case "batch-discount":
      openBatchDialog("discount-group", [], node);
      break;
    case "batch-console":
      openBatchDialog("console-template", [], node);
      break;
    case "batch-cpu":
      openBatchDialog("cpu-spec", [], node);
      break;
    default:
      break;
  }
}

/** 同级重排：把整组兄弟的新顺序一次提交，后端按顺序写 sort_order */
async function moveCategory(node: CategoryNode, offset: number) {
  const siblings = collectSiblings(node);
  const index = siblings.findIndex((item) => item.key === node.key);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= siblings.length) return;
  const ordered = [...siblings];
  const [moved] = ordered.splice(index, 1);
  ordered.splice(target, 0, moved);
  try {
    await productApi.reorderCategory({
      level: node.level,
      ordered_ids: ordered.map((item) => groupEffectiveId(item.raw)),
      parent_id: Number(node.raw.second_product_group_id || node.raw.parent_id || 0) || null,
    });
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  }
}

function collectSiblings(node: CategoryNode): CategoryNode[] {
  if (node.level === 2) return categoryTreeNodes.value;
  const walk = (nodes: CategoryNode[]): CategoryNode[] | null => {
    for (const item of nodes) {
      if (item.children.some((child) => child.key === node.key)) return item.children;
      const found = walk(item.children);
      if (found) return found;
    }
    return null;
  };
  return walk(categoryTreeNodes.value) || [];
}

async function deleteCategory(node: CategoryNode) {
  await ElMessageBox.confirm(
    `确认删除分类「${node.label}」？分类下还有商品时需先移走。`,
    "删除分类",
    {
      type: "warning",
      confirmButtonText: "删除",
      cancelButtonText: "取消",
    },
  );
  try {
    await productApi.deleteCategory(groupEffectiveId(node.raw), {
      effective_product_group_level: node.level,
    });
    ElMessage.success("分类已删除");
    if (selectedCategoryKey.value === node.key) selectedCategoryKey.value = "";
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function forceDeleteCategory(node: CategoryNode) {
  await ElMessageBox.confirm(
    `彻底删除分类「${node.label}」会连同其下商品一起物理删除，无法恢复。确认继续？`,
    "彻底删除分类",
    { type: "error", confirmButtonText: "彻底删除", cancelButtonText: "取消" },
  );
  try {
    const response = await productApi.forceDeleteCategory(groupEffectiveId(node.raw), {
      effective_product_group_level: node.level,
    });
    const deletedProducts = Number((response as Record<string, unknown>)?.deleted_products ?? 0);
    ElMessage.success(`分类已彻底删除${deletedProducts ? `，连同 ${deletedProducts} 个商品` : ""}`);
    if (selectedCategoryKey.value === node.key) selectedCategoryKey.value = "";
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  }
}

/* ===== 批量改属性 ===== */
const batchDialogVisible = ref(false);
const batchKind = ref<"console-template" | "discount-group" | "cpu-spec">("console-template");
const batchSubmitting = ref(false);
const batchTargetIds = ref<number[]>([]);
const batchTargetGroup = ref<{ id: number; level: number; name: string } | null>(null);
const consoleTemplateValue = ref("");
const discountGroupValue = ref<number | string>("");
const discountGroupOptions = ref<ProductDiscountGroupRecord[]>([]);
const discountGroupLoading = ref(false);
const cpuModelValue = ref("");
const cpuTurboValue = ref("");

const batchDialogTitle = computed(() =>
  batchKind.value === "console-template"
    ? "批量设置控制台类型"
    : batchKind.value === "discount-group"
      ? "批量设置代理折扣组"
      : "批量设置 CPU 规格",
);

async function loadDiscountGroups() {
  if (discountGroupOptions.value.length || discountGroupLoading.value) return;
  discountGroupLoading.value = true;
  try {
    discountGroupOptions.value = await productApi.discountGroups();
  } catch {
    discountGroupOptions.value = [];
  } finally {
    discountGroupLoading.value = false;
  }
}

function openBatchDialog(
  kind: "console-template" | "discount-group" | "cpu-spec",
  rows: ProductRecord[],
  node?: CategoryNode,
) {
  const ids = rows.map((row) => Number(row.id)).filter((id) => id > 0);
  if (!node && !ids.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  batchKind.value = kind;
  batchTargetIds.value = ids;
  batchTargetGroup.value = node
    ? { id: groupEffectiveId(node.raw), level: node.level, name: node.label }
    : null;
  // 控制台类型不预选：没选就不提交，避免把已设好的类型重置
  consoleTemplateValue.value = "";
  discountGroupValue.value = "";
  cpuModelValue.value = "";
  cpuTurboValue.value = "";
  if (kind === "discount-group") void loadDiscountGroups();
  batchDialogVisible.value = true;
}

async function submitBatch() {
  const payload: Record<string, unknown> = { product_ids: batchTargetIds.value };
  if (batchKind.value === "console-template") {
    if (!consoleTemplateValue.value) {
      ElMessage.warning("请选择控制台类型");
      return;
    }
    payload.console_template = consoleTemplateValue.value;
  } else if (batchKind.value === "discount-group") {
    payload.product_discount_group_id =
      discountGroupValue.value === "" || discountGroupValue.value === null
        ? null
        : Number(discountGroupValue.value);
  } else {
    payload.cpu_model = cpuModelValue.value.trim() === "" ? null : cpuModelValue.value.trim();
    if (cpuTurboValue.value.trim() !== "") payload.cpu_turbo = cpuTurboValue.value.trim();
  }

  batchSubmitting.value = true;
  try {
    const response = batchTargetGroup.value
      ? await productApi.batchUpdateGroupProducts(batchTargetGroup.value.id, {
          effective_product_group_level: batchTargetGroup.value.level,
          ...payload,
        })
      : await productApi.batchUpdateProducts(payload);
    const updated = Number(response?.updated_count ?? 0);
    const target = batchTargetGroup.value
      ? `分组「${batchTargetGroup.value.name}」`
      : `${batchTargetIds.value.length} 个商品`;
    ElMessage.success(
      updated > 0 ? `已更新 ${updated} 项（${target}）` : `没有需要更新的项（${target}）`,
    );
    batchDialogVisible.value = false;
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    batchSubmitting.value = false;
  }
}

/* ===== 批量分类 ===== */
const batchCategoryVisible = ref(false);
const batchCategorySubmitting = ref(false);
const batchCategoryKey = ref("");

function openBatchCategoryDialog() {
  if (!selectedIds.value.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  batchCategoryKey.value = "";
  batchCategoryVisible.value = true;
}

async function submitBatchCategory() {
  const target = (() => {
    const walk = (nodes: CategoryNode[]): CategoryNode | null => {
      for (const node of nodes) {
        if (node.key === batchCategoryKey.value) return node;
        const found = walk(node.children);
        if (found) return found;
      }
      return null;
    };
    return walk(categoryTreeNodes.value);
  })();

  if (!selectedIds.value.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  if (!target) {
    ElMessage.warning("请选择目标分类");
    return;
  }
  if (target.level !== 3) {
    ElMessage.warning("商品只能挂在三级分类下");
    return;
  }

  batchCategorySubmitting.value = true;
  try {
    const groupPayload = groupPayloadFor(target.raw);
    const response = await productApi.batchUpdateCategory({
      product_ids: selectedIds.value.map(Number),
      target_first_product_group_id: groupPayload.first_product_group_id,
      target_second_product_group_id: groupPayload.second_product_group_id,
      target_third_product_group_id: groupPayload.third_product_group_id,
    });
    const updated = Number(response?.updated_count ?? selectedIds.value.length);
    ElMessage.success(
      updated > 0 ? `已移动 ${updated} 个商品到「${target.label}」` : `商品已在「${target.label}」`,
    );
    batchCategoryVisible.value = false;
    clearSelection();
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    batchCategorySubmitting.value = false;
  }
}

/* ===== 拆分规格 ===== */
const splitDialogVisible = ref(false);
const splitPreviewLoading = ref(false);
const splitSubmitting = ref(false);
const splitTargetIds = ref<number[]>([]);
const splitPreview = ref<Record<string, unknown> | null>(null);

const splitRows = computed<Array<Record<string, string>>>(() => {
  const raw = splitPreview.value;
  const items = Array.isArray(raw?.items) ? (raw.items as Array<Record<string, string>>) : [];
  return items.map((item, index) => ({ key: String(item.key || index), ...item }));
});
const splitPreviewCount = computed(() => Number(splitPreview.value?.preview_count ?? 0));
const splitSkippedCount = computed(() => Number(splitPreview.value?.skipped_count ?? 0));

async function openSplitDialog() {
  if (!selectedIds.value.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  splitTargetIds.value = selectedIds.value.map(Number);
  splitPreview.value = null;
  splitDialogVisible.value = true;
  splitPreviewLoading.value = true;
  try {
    splitPreview.value = await productApi.splitPreview({ product_ids: splitTargetIds.value });
  } catch {
    splitPreview.value = null;
  } finally {
    splitPreviewLoading.value = false;
  }
}

async function submitSplit() {
  splitSubmitting.value = true;
  try {
    const response = await productApi.splitProducts({ product_ids: splitTargetIds.value });
    const created = Number(response?.created_count || 0);
    const updated = Number(response?.updated_count || 0);
    const skipped = Number(response?.skipped_count || 0);
    if (created + updated > 0) {
      ElMessage.success(`已新增 ${created} 个、更新 ${updated} 个规格，跳过 ${skipped} 个`);
    } else {
      ElMessage.warning(skipped > 0 ? `全部跳过（${skipped} 个）` : "没有可拆分的规格");
    }
    splitDialogVisible.value = false;
    clearSelection();
    await reloadScoped();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    splitSubmitting.value = false;
  }
}

/* ===== 主机名规则 ===== */
const hostnameDialogVisible = ref(false);
const hostnameSubmitting = ref(false);
const hostnameTargetIds = ref<number[]>([]);
const hostnameMixed = ref(false);
const hostnameForm = reactive({
  mode: "system" as "system" | "fixed" | "prefix",
  value: "",
  length: 12,
});

const hostnamePreview = computed(() => {
  if (hostnameForm.mode === "system") return "跟随上游：主机名由上游接口决定。";
  if (hostnameForm.mode === "fixed") return `固定主机名：${hostnameForm.value || "（待填写）"}`;
  return `前缀 + 随机串：${hostnameForm.value || "（待填写）"}xxxx，总长 ${hostnameForm.length} 位。`;
});

function normalizeHostnameRule(rule: unknown): { mode: string; value: string; length: number } {
  const record = (rule && typeof rule === "object" ? rule : {}) as Record<string, unknown>;
  const mode = String(record.mode || "system");
  return {
    mode: mode === "fixed" || mode === "prefix" ? mode : "system",
    value: String(record.value || ""),
    length: Number(record.length || 12),
  };
}

function openHostnameDialog() {
  if (!selectedIds.value.length) {
    ElMessage.warning("请先勾选商品");
    return;
  }
  hostnameTargetIds.value = selectedIds.value.map(Number);
  const rules = selectedRows().map((row) =>
    normalizeHostnameRule(row.purchase_requires?.provision_hostname),
  );
  hostnameMixed.value =
    new Set(rules.map((rule) => `${rule.mode}:${rule.value}:${rule.length}`)).size > 1;
  const first = rules[0] || { mode: "system", value: "", length: 12 };
  Object.assign(hostnameForm, { mode: first.mode, value: first.value, length: first.length });
  hostnameDialogVisible.value = true;
}

async function submitHostname() {
  if (hostnameForm.mode !== "system" && !hostnameForm.value.trim()) {
    ElMessage.warning(hostnameForm.mode === "fixed" ? "请填写固定主机名" : "请填写主机名前缀");
    return;
  }
  hostnameSubmitting.value = true;
  try {
    await productApi.batchUpdateProvisionHostname({
      product_ids: hostnameTargetIds.value,
      provision_hostname: {
        mode: hostnameForm.mode,
        value: hostnameForm.value.trim(),
        length: Number(hostnameForm.length || 12),
      },
    });
    ElMessage.success("主机名规则已更新");
    hostnameDialogVisible.value = false;
    clearSelection();
    await fetchProducts();
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    hostnameSubmitting.value = false;
  }
}

/* ===== 规格高亮 ===== */
const specHighlightVisible = ref(false);
const specHighlightSubmitting = ref(false);
const specHighlightTarget = ref<ProductRecord | null>(null);
const specHighlightSummary = ref("");
const specHighlightDimensions = ref<SpecHighlightDimension[]>([]);
const specHighlightForm = reactive<Record<string, string>>({});

async function openSpecHighlightDialog(row: RowData) {
  specHighlightTarget.value = row as ProductRecord;
  specHighlightSummary.value = "";
  specHighlightDimensions.value = [];
  Object.keys(specHighlightForm).forEach((key) => delete specHighlightForm[key]);
  specHighlightVisible.value = true;
  try {
    const response = await productApi.specHighlight(row.id);
    specHighlightSummary.value = String(response?.spec_highlight_text || "");
    specHighlightDimensions.value = Array.isArray(response?.dimensions) ? response.dimensions : [];
    const overrides = response?.overrides || {};
    specHighlightDimensions.value.forEach((dimension) => {
      specHighlightForm[dimension.key] = overrides[dimension.key] || "";
    });
  } catch {
    // 失败提示由请求层统一给出
  }
}

async function submitSpecHighlight() {
  const target = specHighlightTarget.value;
  if (!target) return;
  specHighlightSubmitting.value = true;
  try {
    const items: Record<string, string> = {};
    specHighlightDimensions.value.forEach((dimension) => {
      const value = String(specHighlightForm[dimension.key] || "").trim();
      if (value) items[dimension.key] = value;
    });
    await productApi.saveSpecHighlight(target.id, items);
    ElMessage.success("规格高亮已保存");
    specHighlightVisible.value = false;
  } catch {
    // 失败提示由请求层统一给出
  } finally {
    specHighlightSubmitting.value = false;
  }
}

onMounted(async () => {
  await loadProductTypes();
  filters.product_type = productTypes.value[0]?.value || "";
  await reloadScoped();
});
</script>

<style lang="scss" scoped>
/* 类型条：直接坐在画布上，不套卡片 */
.catalog-scope {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.type-count {
  margin-left: 6px;
  font-variant-numeric: tabular-nums;
  opacity: 0.7;
}

/* 分类侧栏宽度 */
.catalog-aside {
  --page-aside-width: 240px;
}

/* 批量操作条插入后卡片主体多一行，否则分页会被挤上去 */
.catalog-card {
  :deep(.el-card__body:has(> .batch-bar)) {
    grid-template-rows: auto auto minmax(0, 1fr) auto;
  }
}

.category-row {
  display: flex;
  gap: 6px;
  align-items: center;
  width: 100%;
  min-width: 0;
}

.category-level {
  flex-shrink: 0;
  padding: 0 4px;
  font-size: 11px;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color);
  border-radius: 3px;

  &.is-level-3 {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

.category-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.is-hidden {
    color: var(--el-text-color-placeholder);
    text-decoration: line-through;
  }
}

.category-count {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

/* 二级分组角标：行内会算成 block，靠行高居中而不是基线 */
.category-badge {
  flex-shrink: 0;
  display: inline-block;
  padding: 0 5px;
  font-size: 11px;
  line-height: 16px;
  color: #fff;
  text-align: center;
  white-space: nowrap;
  background: var(--el-color-primary);
  border-radius: 4px;

  &.is-hot {
    background: var(--el-color-danger);
  }

  &.is-new {
    background: var(--el-color-success);
  }

  &.is-success {
    color: var(--el-color-success-dark-2);
    background: var(--el-color-success-light-9);
  }

  &.is-warning {
    color: var(--el-color-warning-dark-2);
    background: var(--el-color-warning-light-9);
  }
}

.badge-color-picker {
  margin-left: 10px;
}

.category-more {
  flex-shrink: 0;
}

.page-filter :deep(.el-form-item) {
  margin-right: 12px;
}

.page-filter :deep(.el-form-item.filter-right) {
  flex-shrink: 0;
  margin-right: 0;
  margin-left: auto;
}

.batch-bar {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 8px 10px;
  margin-bottom: 8px;
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 6px;
}

.batch-bar__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.cell-muted {
  color: var(--el-text-color-placeholder);
}

.cell-main__title.is-off {
  color: var(--el-text-color-secondary);
}

.dialog-summary {
  margin: 0 0 12px;
  color: var(--el-text-color-regular);
}

.dialog-tip {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.dialog-alert {
  margin-bottom: 12px;
}

.split-preview {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 320px;
  margin-bottom: 12px;
  overflow-y: auto;
}

.split-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.split-row__main {
  display: flex;
  flex-direction: column;
}

.split-row__main span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.spec-highlight-form {
  max-height: 320px;
  overflow-y: auto;
}

.type-manager {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 16px;
}

.type-grid {
  display: grid;
  grid-template-columns: 1fr;
}

.type-form__actions {
  display: flex;
  gap: 8px;
}

.type-manager__list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.type-manager__list {
  max-height: 420px;
  overflow-y: auto;
}

.type-item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);

  &.is-hidden {
    opacity: 0.6;
  }
}

.type-item__order {
  width: 20px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.type-item__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.type-item__main span {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.type-item__count {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.type-item__actions {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
}
/* 商品卡片：与上游提供商卡同一套节奏——首行名称+状态、次级信息、指标行、底部操作 */
.product-card-grid {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  align-content: start;
  min-height: 0;
  overflow-y: auto;
}

.product-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px 12px;
  cursor: pointer;
  border-radius: 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;

  &:hover {
    border-color: var(--el-color-primary-light-7);
    box-shadow: 0 4px 14px rgb(15 23 42 / 6%);
  }

  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 0;
  }
}

.product-card__head {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
  min-width: 0;
}

.product-card__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--el-text-color-primary);
  white-space: nowrap;

  &.is-off {
    color: var(--el-text-color-secondary);
  }
}

/* 规格副标题：一行省略，悬停看全文 */
.product-card__sub {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.product-card__cat {
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 4px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
  background: var(--el-fill-color-lighter);
  border-radius: 6px;
}

.product-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: baseline;
  font-size: 12px;
  color: var(--el-text-color-secondary);

  strong {
    font-size: 16px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--el-text-color-primary);
  }

  span {
    padding: 1px 6px;
    background: var(--el-fill-color-lighter);
    border-radius: 4px;
  }
}

.product-card__foot {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  margin-top: auto;
  border-top: 1px solid var(--el-border-color-extra-light);
}
</style>
