/**
 * 管理端静态路由表
 *
 * 图拉后端没有菜单表（权限存在 `roles.permissions` 的 JSON 数组里），
 * 因此路由由前端声明，`permission` 走图拉的 `user.list` 风格权限码，
 * `requiresFeature` 对应图拉插件门控（插件停用 → 整个分组消失）。
 *
 * 迁移完整性由 `pnpm check:coverage` 校验：v3 的每条路由都必须在这里有对应项（或是显式 redirect）。
 */
export interface AdminRouteMeta {
  /** 菜单标题 */
  title: string;
  /** 图标名（对应 src/assets/icons 下的 svg） */
  icon?: string;
  /** 访问所需权限码，缺省表示登录即可访问 */
  permission?: string;
  /** 依赖的插件标识，插件停用时整组隐藏 */
  requiresFeature?: string;
  /** 不在菜单中展示 */
  hidden?: boolean;
  /** 页面缓存 */
  keepAlive?: boolean;
  /** 固定在标签栏 */
  affix?: boolean;
  /** 菜单排序 */
  orderNo?: number;
}

export interface AdminRouteItem {
  path: string;
  name: string;
  /** 视图路径，相对 src/views，如 `orders/index` */
  component?: string;
  meta: AdminRouteMeta;
  redirect?: string;
  children?: AdminRouteItem[];
}

export const adminRoutes: AdminRouteItem[] = [
  {
    path: "/dashboard",
    name: "Dashboard",
    component: "dashboard/index",
    meta: {
      title: "数据看板",
      icon: "el-icon-Odometer",
      permission: "dashboard.view",
      affix: true,
      orderNo: 10,
    },
  },
  {
    // 个人中心：从右上角用户菜单进入，不进侧栏
    path: "/profile",
    name: "AdminProfileCenter",
    component: "profile/index",
    meta: { title: "个人中心", icon: "el-icon-User", hidden: true },
  },
  {
    path: "/admin/users",
    name: "AdminUsersGroup",
    redirect: "/admin/users/list",
    meta: {
      title: "客户管理",
      icon: "el-icon-User",
      orderNo: 30,
    },
    children: [
      {
        path: "list",
        name: "AdminUsers",
        component: "users/index",
        meta: {
          title: "用户列表",
          icon: "el-icon-UserFilled",
          permission: "user.list",
          keepAlive: true,
          orderNo: 10,
        },
      },
      {
        path: "verification",
        name: "AdminUserVerification",
        component: "users/verification/index",
        meta: {
          title: "实名审核",
          icon: "el-icon-Postcard",
          permission: "verification.list",
          orderNo: 20,
        },
      },
      {
        path: "verification/manage",
        name: "AdminUserVerificationManage",
        component: "users/verification/index",
        meta: { title: "实名管理", permission: "verification.list", hidden: true },
      },
      {
        path: "list/:id(\\d+)",
        name: "AdminUserDetail",
        component: "users/detail",
        meta: { title: "用户详情", permission: "user.detail", hidden: true },
      },
    ],
  },
  {
    path: "/admin/finance",
    name: "AdminFinance",
    // 分组只作容器，必须给可导航的落地路径（模板 mix 布局的分组路径本身不可导航）
    redirect: "/admin/finance/orders",
    meta: {
      title: "财务信息",
      icon: "el-icon-Money",
      orderNo: 20,
    },
    children: [
      {
        path: "orders",
        name: "AdminOrders",
        component: "orders/index",
        meta: {
          title: "订单列表",
          icon: "el-icon-Document",
          permission: "order.list",
          keepAlive: true,
          orderNo: 10,
        },
      },
      {
        // v3 的续费 / 附加配置 / 普通订单是同一页的三个页签，旧书签不能直接掉到首页
        path: "orders/:tab(renewals|upgrades|normal)",
        name: "AdminOrdersLegacyTab",
        redirect: "/admin/finance/orders",
        meta: { title: "订单列表", hidden: true, permission: "order.list" },
      },
      {
        path: "renewals",
        name: "AdminFinanceRenewalsLegacy",
        redirect: "/admin/finance/orders",
        meta: { title: "续费订单", hidden: true },
      },
      {
        path: "upgrades",
        name: "AdminFinanceUpgradesLegacy",
        redirect: "/admin/finance/orders",
        meta: { title: "附加配置订单", hidden: true },
      },
      {
        path: "orders/:id(\\d+)",
        name: "AdminOrderDetail",
        component: "orders/detail",
        meta: { title: "订单详情", permission: "order.detail", hidden: true },
      },
      {
        path: "invoices",
        name: "AdminInvoices",
        component: "invoices/index",
        meta: {
          title: "账单管理",
          icon: "el-icon-Tickets",
          permission: "invoice.list",
          keepAlive: true,
          orderNo: 20,
        },
      },
      {
        path: "recharges",
        name: "AdminRecharges",
        component: "finance/recharges/index",
        meta: {
          title: "充值管理",
          icon: "el-icon-Wallet",
          permission: "invoice.list",
          orderNo: 30,
        },
      },
      {
        // 退款是插件能力：插件停用时这两项随 requiresFeature 从菜单一起消失
        path: "refunds",
        name: "AdminRefundApplications",
        component: "auto-refund/applications/index",
        meta: {
          title: "退款申请",
          icon: "el-icon-DocumentChecked",
          permission: "invoice.list",
          orderNo: 40,
          requiresFeature: "auto_refund",
        },
      },
      {
        path: "refund-rules",
        name: "AdminRefundProductRules",
        component: "auto-refund/product-rules/index",
        meta: {
          title: "退款规则",
          icon: "el-icon-SetUp",
          permission: "invoice.list",
          orderNo: 45,
          requiresFeature: "auto_refund",
        },
      },
      {
        path: "new-customers",
        name: "AdminNewCustomers",
        component: "finance/new-customers/index",
        meta: { title: "新客户", icon: "el-icon-Star", permission: "finance.report", orderNo: 50 },
      },
    ],
  },
  {
    path: "/admin/tickets",
    name: "AdminTicketsGroup",
    redirect: "/admin/tickets/list",
    meta: { title: "工单管理", icon: "el-icon-ChatDotRound", orderNo: 50 },
    children: [
      {
        path: "list",
        name: "AdminTickets",
        component: "tickets/index",
        meta: {
          title: "工单列表",
          icon: "el-icon-ChatLineRound",
          permission: "ticket.list",
          keepAlive: true,
          orderNo: 10,
        },
      },
      {
        path: "conversations/:id(\\d+)",
        name: "AdminTicketConversation",
        component: "tickets/detail/index",
        meta: { title: "工单交流", permission: "ticket.list", hidden: true },
      },
      {
        path: "delivery-rules",
        name: "AdminTicketDeliveryRules",
        component: "tickets/delivery-settings/index",
        meta: {
          title: "工单传递设置",
          icon: "el-icon-Share",
          permission: "ticket.delivery_manage",
          orderNo: 20,
        },
      },
      {
        path: "pre-reply-settings",
        name: "AdminTicketPreReplySettings",
        component: "tickets/pre-reply-settings/index",
        meta: {
          title: "工单预回复设置",
          icon: "el-icon-ChatSquare",
          permission: "ticket.pre_reply_manage",
          orderNo: 30,
        },
      },
    ],
  },
  {
    path: "/admin/products",
    name: "AdminProductsGroup",
    redirect: "/admin/products/list",
    meta: { title: "产品服务", icon: "el-icon-Goods", orderNo: 60 },
    children: [
      {
        path: "list",
        name: "AdminProductCatalog",
        component: "products/index",
        meta: { title: "商品目录", icon: "el-icon-Menu", permission: "product.list", orderNo: 10 },
      },
      {
        path: "traffic-packages",
        name: "AdminTrafficPackages",
        component: "products/index",
        meta: {
          title: "流量包管理",
          icon: "el-icon-Tickets",
          permission: "product.list",
          orderNo: 15,
        },
      },
      {
        path: "suppliers",
        name: "AdminSuppliers",
        component: "products/index",
        meta: {
          title: "上游提供商",
          icon: "el-icon-Van",
          permission: "supplier.list",
          orderNo: 20,
        },
      },
      {
        path: "create",
        name: "AdminProductCreate",
        component: "products/edit",
        meta: { title: "新增商品", permission: "product.list", hidden: true },
      },
      {
        path: "list/:id(\\d+)/edit",
        name: "AdminProductEdit",
        component: "products/edit",
        meta: { title: "编辑商品", permission: "product.list", hidden: true },
      },
      {
        path: "specs",
        name: "AdminSpecs",
        component: "products/specs/index",
        meta: {
          title: "规格管理",
          icon: "el-icon-Operation",
          permission: "product.list",
          orderNo: 30,
        },
      },
      {
        path: "cpu-models",
        name: "AdminCpuModels",
        component: "products/cpu-models/index",
        meta: {
          title: "CPU型号管理",
          icon: "el-icon-Cpu",
          permission: "product.list",
          orderNo: 40,
        },
      },
    ],
  },
  {
    path: "/admin/content",
    name: "AdminContentGroup",
    redirect: "/admin/content/notices",
    meta: { title: "站点内容", icon: "el-icon-Notebook", orderNo: 80 },
    children: [
      {
        path: "notices",
        name: "AdminNotices",
        component: "content/index",
        meta: { title: "公告管理", icon: "el-icon-Bell", permission: "content.list", orderNo: 10 },
      },
      {
        path: "notices/create",
        name: "AdminNoticeCreate",
        component: "content/edit",
        meta: { title: "新建公告", permission: "content.manage", hidden: true },
      },
      {
        path: "notices/:id(\\d+)",
        name: "AdminNoticeEdit",
        component: "content/edit",
        meta: { title: "编辑公告", permission: "content.manage", hidden: true },
      },
      {
        path: "help",
        name: "AdminHelpArticles",
        component: "content/index",
        meta: {
          title: "帮助中心",
          icon: "el-icon-QuestionFilled",
          permission: "content.list",
          orderNo: 20,
        },
      },
      {
        path: "help/create",
        name: "AdminHelpCreate",
        component: "content/edit",
        meta: { title: "新建帮助", permission: "content.manage", hidden: true },
      },
      {
        path: "help/:id(\\d+)",
        name: "AdminHelpEdit",
        component: "content/edit",
        meta: { title: "编辑帮助", permission: "content.manage", hidden: true },
      },
      {
        path: "media-library",
        name: "AdminMediaLibrary",
        component: "content/media-library",
        meta: { title: "媒体库", icon: "el-icon-Picture", permission: "content.list", orderNo: 30 },
      },
      {
        // 站点设置不再拆二级菜单：一个入口 + 页内左侧分组（与字典管理同构）
        path: "site",
        name: "AdminSiteSettings",
        component: "settings/index",
        meta: { title: "站点设置", icon: "el-icon-Tools", permission: "settings.view", orderNo: 40 },
      },
      {
        // v3 旧地址：仍能打开品牌页
        path: "site-info",
        name: "AdminSiteInfoLegacy",
        component: "settings/index",
        meta: { title: "站点信息", permission: "settings.view", hidden: true },
      },
      {
        path: "site-hero",
        name: "AdminSiteHeroLegacy",
        component: "settings/index",
        meta: { title: "首页轮播", permission: "content.list", hidden: true },
      },
      {
        path: "product-display",
        name: "AdminProductDisplay",
        component: "product-display/index",
        meta: { title: "商品展示", icon: "el-icon-View", permission: "settings.view", orderNo: 50 },
      },
      {
        // 导航项 + 面板 + 角标是一组连续编辑，单独成页；塞回站点设置表单会被联系信息淹没
        path: "nav-config",
        name: "AdminNavConfig",
        component: "content/nav-config/index",
        meta: { title: "导航栏配置", icon: "el-icon-Compass", permission: "settings.view", orderNo: 45 },
      },
      {
        // 页脚列 / 链接 / 三槽二维码同理，与导航栏配置对称
        path: "footer-config",
        name: "AdminFooterConfig",
        component: "content/footer-config/index",
        meta: { title: "页脚菜单", icon: "el-icon-Document", permission: "settings.view", orderNo: 46 },
      },
    ],
  },
  {
    path: "/admin/marketing",
    name: "AdminMarketingGroup",
    redirect: "/admin/marketing/member-levels",
    meta: { title: "营销工具", icon: "el-icon-Promotion", orderNo: 70 },
    children: [
      {
        path: "coupons",
        name: "AdminCoupons",
        component: "products/coupons/index",
        meta: {
          title: "优惠券列表",
          icon: "el-icon-Ticket",
          permission: "coupon.list",
          orderNo: 10,
        },
      },
      {
        path: "coupon-campaigns",
        name: "AdminCouponCampaigns",
        component: "products/coupons/index",
        meta: {
          title: "活动券管理",
          icon: "el-icon-Calendar",
          permission: "coupon.list",
          orderNo: 15,
        },
      },
      {
        path: "member-levels",
        name: "AdminMemberLevels",
        component: "member-levels/index",
        meta: {
          title: "会员等级",
          icon: "el-icon-Medal",
          permission: "member_level.list",
          orderNo: 20,
        },
      },
      {
        path: "agent-discounts",
        name: "AdminAgentDiscounts",
        component: "agent-discounts/index",
        meta: {
          title: "代理折扣",
          icon: "el-icon-Discount",
          permission: "agent_discount.list",
          orderNo: 30,
        },
      },
      {
        path: "referral",
        name: "AdminReferral",
        component: "referral/index",
        meta: {
          title: "推广概览",
          icon: "el-icon-Share",
          permission: "referral.list",
          orderNo: 40,
        },
      },
      {
        path: "referral-settings",
        name: "AdminReferralSettings",
        component: "settings/index",
        meta: {
          title: "推荐与充值",
          icon: "el-icon-Coin",
          permission: "settings.view",
          orderNo: 50,
        },
      },
      {
        path: "referral/rewards",
        name: "AdminReferralRewards",
        component: "referral/index",
        meta: { title: "奖励记录", permission: "referral.list", hidden: true },
      },
      {
        path: "referral/withdrawals",
        name: "AdminReferralWithdrawals",
        component: "referral/index",
        meta: { title: "提现审核", permission: "referral_withdrawal.list", hidden: true },
      },
    ],
  },
  {
    path: "/admin/logs",
    name: "AdminLogsGroup",
    redirect: "/admin/logs/system",
    meta: { title: "运行日志", icon: "el-icon-List", orderNo: 90 },
    children: [
      {
        path: "system",
        name: "AdminSystemLogs",
        component: "logs/index",
        meta: { title: "日志中心", icon: "el-icon-DataLine", permission: "log.list", orderNo: 10 },
      },
      {
        path: "archive",
        name: "AdminLogArchive",
        component: "settings/index",
        meta: { title: "日志归档", icon: "el-icon-Box", permission: "settings.view", orderNo: 45 },
      },
      {
        path: "runtime",
        name: "AdminRuntimeLogs",
        component: "logs/index",
        meta: { title: "运行日志", permission: "log.list", hidden: true },
      },
      {
        path: "admin-logins",
        name: "AdminLoginLogs",
        component: "logs/index",
        meta: { title: "管理员登录", permission: "log.list", hidden: true },
      },
      {
        path: "api",
        name: "AdminApiLogs",
        component: "logs/index",
        meta: { title: "API 日志", permission: "log.list", hidden: true },
      },
      {
        path: "sms",
        name: "AdminSmsLogs",
        component: "logs/index",
        meta: { title: "短信日志", permission: "log.list", hidden: true },
      },
      {
        path: "email",
        name: "AdminEmailLogs",
        component: "logs/index",
        meta: { title: "邮件日志", permission: "log.list", hidden: true },
      },
      {
        path: "tasks",
        name: "AdminTaskLogs",
        component: "logs/index",
        meta: { title: "自动任务日志", permission: "log.list", hidden: true },
      },
      {
        path: "gateway",
        name: "AdminGatewayLogs",
        component: "logs/index",
        meta: { title: "网关日志", permission: "log.list", hidden: true },
      },
      {
        path: "upstream",
        name: "AdminUpstreamDeliveryLogs",
        component: "logs/index",
        meta: { title: "工单推送日志", permission: "log.list", hidden: true },
      },
      {
        path: "upstream-uploads",
        name: "AdminUpstreamUploadLogs",
        component: "logs/index",
        meta: { title: "上传/清理日志", permission: "log.list", hidden: true },
      },
      {
        path: "schedules",
        name: "AdminScheduleTasks",
        component: "logs/index",
        meta: { title: "定时任务", permission: "schedule.view", hidden: true },
      },
      {
        path: "cleanup",
        name: "AdminLogCleanup",
        component: "logs/index",
        meta: { title: "日志清理", permission: "log.list", hidden: true },
      },
    ],
  },
  {
    path: "/admin/system",
    name: "AdminSystemGroup",
    redirect: "/admin/system/staff",
    meta: { title: "系统设置", icon: "el-icon-Setting", orderNo: 100 },
    children: [
      {
        path: "staff",
        name: "AdminStaff",
        component: "system/staff/index",
        meta: {
          title: "员工管理",
          icon: "el-icon-UserFilled",
          permission: "staff.list",
          orderNo: 10,
        },
      },
      {
        path: "roles",
        name: "AdminRoles",
        component: "system/roles/index",
        meta: { title: "角色权限", icon: "el-icon-Lock", permission: "role.list", orderNo: 20 },
      },
      {
        path: "notifications",
        name: "AdminNotifications",
        component: "notifications/index",
        meta: { title: "通知设置", icon: "el-icon-Bell", permission: "settings.view", orderNo: 30 },
      },
      {
        path: "notifications/sms-templates",
        name: "AdminSmsTemplates",
        component: "notifications/index",
        meta: { title: "短信模板", permission: "settings.view", hidden: true },
      },
      {
        path: "notifications/api-directory",
        name: "AdminNotifyApiDirectory",
        component: "notifications/index",
        meta: { title: "通知接口目录", permission: "settings.view", hidden: true },
      },
      {
        path: "notifications/email-templates/:code",
        name: "AdminEmailTemplateDetail",
        component: "notifications/email-template-detail/index",
        meta: { title: "邮件模板详情", permission: "settings.view", hidden: true },
      },
      {
        path: "notifications/sms-templates/:code",
        name: "AdminSmsTemplateDetail",
        component: "notifications/email-template-detail/index",
        meta: { title: "短信模板详情", permission: "settings.view", hidden: true },
      },
      {
        path: "automation",
        name: "AdminAutomation",
        component: "settings/index",
        meta: {
          title: "自动化策略",
          icon: "el-icon-Timer",
          permission: "schedule.view",
          orderNo: 40,
        },
      },
      {
        path: "open-api",
        name: "AdminOpenApi",
        component: "open-api/index",
        meta: { title: "开放接口", icon: "el-icon-Key", permission: "open_api.view", orderNo: 50 },
      },
      {
        path: "database",
        name: "AdminDatabaseStatus",
        component: "system/database/index",
        meta: {
          title: "数据库状态",
          icon: "el-icon-Coin",
          permission: "database.view",
          orderNo: 60,
        },
      },
      {
        path: "redis",
        name: "AdminRedisStatus",
        component: "system/redis/index",
        meta: {
          title: "缓存状态",
          icon: "el-icon-Files",
          permission: "database.view",
          orderNo: 70,
        },
      },
    ],
  },
  {
    // 插件七个域原来挂在「系统」下、且全被 hidden，菜单里只剩一个跳转壳；单独成组后一个域一个条目
    path: "/admin/integration-plugins",
    name: "AdminPluginsGroup",
    redirect: "/admin/integration-plugins/captcha",
    meta: { title: "插件管理", icon: "el-icon-Connection", orderNo: 110 },
    children: [
      {
        path: "captcha",
        name: "AdminCaptchaPlugins",
        component: "integration-plugins/index",
        meta: {
          title: "人机验证",
          icon: "el-icon-MagicStick",
          permission: "integration_plugin.view",
          orderNo: 10,
        },
      },
      {
        path: "verification",
        name: "AdminVerificationPlugins",
        component: "integration-plugins/index",
        meta: {
          title: "实名认证",
          icon: "el-icon-Postcard",
          permission: "integration_plugin.view",
          orderNo: 20,
        },
      },
      {
        path: "payment",
        name: "AdminPaymentPlugins",
        component: "integration-plugins/index",
        meta: {
          title: "支付渠道",
          icon: "el-icon-Wallet",
          permission: "integration_plugin.view",
          orderNo: 30,
        },
      },
      {
        path: "mail",
        name: "AdminMailPlugins",
        component: "integration-plugins/index",
        meta: {
          title: "邮件发送",
          icon: "el-icon-Message",
          permission: "integration_plugin.view",
          orderNo: 40,
        },
      },
      {
        path: "sms",
        name: "AdminSmsPlugins",
        component: "integration-plugins/index",
        meta: {
          title: "短信发送",
          icon: "el-icon-ChatLineRound",
          permission: "integration_plugin.view",
          orderNo: 50,
        },
      },
      {
        path: "upstream",
        name: "AdminUpstreamPlugins",
        component: "integration-plugins/index",
        meta: {
          title: "上游开通",
          icon: "el-icon-Upload",
          permission: "integration_plugin.view",
          orderNo: 60,
        },
      },
      {
        path: "addons",
        name: "AdminAddonPlugins",
        component: "integration-plugins/index",
        meta: {
          title: "功能扩展",
          icon: "el-icon-Grid",
          permission: "integration_plugin.view",
          orderNo: 70,
        },
      },
    ],
  },
  {
    path: "/admin/services",
    name: "AdminServicesGroup",
    redirect: "/admin/services/list",
    meta: { title: "实例管理", icon: "el-icon-Monitor", orderNo: 40 },
    children: [
      {
        path: "list",
        name: "AdminServices",
        component: "services/index",
        meta: {
          title: "实例列表",
          icon: "el-icon-Monitor",
          permission: "product.list",
          orderNo: 10,
        },
      },
      {
        path: "list/:id(\\d+)",
        name: "AdminServiceDetail",
        component: "services/detail/index",
        meta: { title: "实例详情", permission: "product.list", hidden: true },
      },
    ],
  },
  // ── v3 旧路径兼容 ──
  // v4 把菜单重整成了「模块 / 列表」两层，v3 的地址（旧书签、邮件链接、工单里贴的链接）
  // 大部分对不上。这里只做别名：能 redirect 的 redirect，带参数的直接指向同一个页面组件。
  {
    path: "/admin",
    name: "AdminLegacyGroup",
    redirect: "/dashboard",
    meta: { title: "v3 旧路径", hidden: true },
    children: [
      {
        path: "ticket-conversations/:id(\\d+)",
        name: "LegacyTicketConversation",
        component: "tickets/detail/index",
        meta: { title: "工单交流", permission: "ticket.list", hidden: true },
      },
      {
        path: "ticket-delivery-rules",
        name: "LegacyTicketDelivery",
        component: "tickets/delivery-settings/index",
        meta: { title: "工单传递设置", permission: "ticket.delivery_manage", hidden: true },
      },
      {
        path: "ticket-pre-reply-settings",
        name: "LegacyTicketPreReply",
        component: "tickets/pre-reply-settings/index",
        meta: { title: "工单预回复设置", permission: "ticket.pre_reply_manage", hidden: true },
      },
      {
        path: "notifications",
        name: "LegacyNotifications",
        component: "notifications/index",
        meta: { title: "通知设置", permission: "settings.view", hidden: true },
      },
      {
        path: "notifications/sms-templates",
        name: "LegacySmsTemplates",
        component: "notifications/index",
        meta: { title: "短信模板", permission: "settings.view", hidden: true },
      },
      {
        path: "notifications/api-directory",
        name: "LegacyNotifyApiDirectory",
        component: "notifications/index",
        meta: { title: "通知接口目录", permission: "settings.view", hidden: true },
      },
      {
        path: "notifications/email-templates/:code",
        name: "LegacyEmailTemplate",
        component: "notifications/email-template-detail/index",
        meta: { title: "邮件模板详情", permission: "settings.view", hidden: true },
      },
      {
        path: "notifications/sms-templates/:code",
        name: "LegacySmsTemplate",
        component: "notifications/email-template-detail/index",
        meta: { title: "短信模板详情", permission: "settings.view", hidden: true },
      },
      {
        path: "site-info",
        name: "LegacySiteInfo",
        component: "settings/index",
        meta: { title: "站点信息", permission: "settings.view", hidden: true },
      },
      {
        path: "site-hero",
        name: "LegacySiteHero",
        component: "settings/index",
        meta: { title: "首页轮播", permission: "content.list", hidden: true },
      },
      {
        path: "product-display",
        name: "LegacyProductDisplay",
        component: "product-display/index",
        meta: { title: "商品展示", permission: "settings.view", hidden: true },
      },
      {
        path: "automation",
        name: "LegacyAutomation",
        component: "settings/index",
        meta: { title: "自动化策略", permission: "schedule.view", hidden: true },
      },
      {
        path: "log-archive",
        name: "LegacyLogArchive",
        component: "settings/index",
        meta: { title: "日志归档", permission: "settings.view", hidden: true },
      },
      {
        path: "referral-settings",
        name: "LegacyReferralSettings",
        component: "settings/index",
        meta: { title: "推荐与充值", permission: "settings.view", hidden: true },
      },
      {
        path: "coupons",
        name: "LegacyCoupons",
        component: "products/coupons/index",
        meta: { title: "优惠券列表", permission: "coupon.list", hidden: true },
      },
      {
        path: "coupon-campaigns",
        name: "LegacyCouponCampaigns",
        component: "products/coupons/index",
        meta: { title: "活动券管理", permission: "coupon.list", hidden: true },
      },
      {
        path: "member-levels",
        name: "LegacyMemberLevels",
        component: "member-levels/index",
        meta: { title: "会员等级", permission: "member_level.list", hidden: true },
      },
      {
        path: "agent-discounts",
        name: "LegacyAgentDiscounts",
        component: "agent-discounts/index",
        meta: { title: "代理折扣", permission: "agent_discount.list", hidden: true },
      },
      {
        path: "referral",
        name: "LegacyReferral",
        component: "referral/index",
        meta: { title: "推广概览", permission: "referral.list", hidden: true },
      },
      {
        path: "referral/rewards",
        name: "LegacyReferralRewards",
        component: "referral/index",
        meta: { title: "奖励记录", permission: "referral.list", hidden: true },
      },
      {
        path: "referral/withdrawals",
        name: "LegacyReferralWithdrawals",
        component: "referral/index",
        meta: { title: "提现审核", permission: "referral_withdrawal.list", hidden: true },
      },
      {
        path: "specs",
        name: "LegacySpecs",
        component: "products/specs/index",
        meta: { title: "规格管理", permission: "product.list", hidden: true },
      },
      {
        path: "cpu-models",
        name: "LegacyCpuModels",
        component: "products/cpu-models/index",
        meta: { title: "CPU型号管理", permission: "product.list", hidden: true },
      },
      {
        path: "products/:id(\\d+)/edit",
        name: "LegacyProductEdit",
        component: "products/edit",
        meta: { title: "编辑商品", permission: "product.list", hidden: true },
      },
      {
        path: "services/:id(\\d+)",
        name: "LegacyServiceDetail",
        component: "services/detail/index",
        meta: { title: "实例详情", permission: "product.list", hidden: true },
      },
      {
        path: "users/:id(\\d+)",
        name: "LegacyUserDetail",
        component: "users/detail",
        meta: { title: "用户详情", permission: "user.detail", hidden: true },
      },
      {
        path: "auto-refund/applications",
        name: "LegacyAutoRefundApplications",
        component: "auto-refund/applications/index",
        meta: { title: "退款申请", permission: "invoice.list", hidden: true },
      },
      {
        path: "auto-refund/product-rules",
        name: "LegacyAutoRefundProductRules",
        component: "auto-refund/product-rules/index",
        meta: { title: "退款规则", permission: "invoice.list", hidden: true },
      },
      {
        path: "products/coupons",
        name: "LegacyProductCoupons",
        component: "products/coupons/index",
        meta: { title: "优惠券列表", permission: "coupon.list", hidden: true },
      },
      {
        path: "products/coupon-campaigns",
        name: "LegacyProductCouponCampaigns",
        component: "products/coupons/index",
        meta: { title: "活动券管理", permission: "coupon.list", hidden: true },
      },
      {
        path: "system/log-archive",
        name: "LegacySystemLogArchive",
        component: "settings/index",
        meta: { title: "日志归档", permission: "settings.view", hidden: true },
      },
      {
        path: "open-api",
        name: "LegacyOpenApi",
        component: "open-api/index",
        meta: { title: "开放接口", permission: "open_api.view", hidden: true },
      },
    ],
  },
];
