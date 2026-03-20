import { $t } from "@/plugins/i18n";
const Layout = () => import("@/layout/index.vue");

export default [
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/login/index.vue"),
    meta: {
      title: $t("menus.pureLogin"),
      showLink: false
    }
  },
  // 全屏403（无权访问）页面
  {
    path: "/access-denied",
    name: "AccessDenied",
    component: () => import("@/views/error/403.vue"),
    meta: {
      title: $t("menus.pureAccessDenied"),
      showLink: false
    }
  },
  // 全屏500（服务器出错）页面
  {
    path: "/server-error",
    name: "ServerError",
    component: () => import("@/views/error/500.vue"),
    meta: {
      title: $t("menus.pureServerError"),
      showLink: false
    }
  },
  {
    path: "/redirect",
    component: Layout,
    meta: {
      title: $t("status.pureLoad"),
      showLink: false
    },
    children: [
      {
        path: "/redirect/:path(.*)",
        name: "Redirect",
        component: () => import("@/layout/redirect.vue")
      }
    ]
  },
  {
    path: "/account-settings",
    name: "AccountSettings",
    component: () => import("@/views/account-settings/index.vue"),
    meta: {
      title: $t("buttons.pureAccountSettings"),
      showLink: false
    }
  },
  // 移动端法规页面（无侧边栏/导航栏，全屏显示）
  {
    path: "/mobile",
    redirect: "/mobile/home",
    meta: { showLink: false }
  },
  {
    path: "/mobile/login",
    name: "MobileLogin",
    component: () => import("@/views/mobile/login.vue"),
    meta: { title: "登录", showLink: false }
  },
  {
    path: "/mobile/regulations",
    name: "MobileRegulations",
    component: () => import("@/views/mobile/regulations/index.vue"),
    meta: { title: "法规列表", showLink: false }
  },
  {
    path: "/mobile/regulations/:id",
    name: "MobileRegulationDetail",
    component: () => import("@/views/mobile/regulations/detail.vue"),
    meta: { title: "法规详情", showLink: false }
  },
  {
    path: "/mobile/home",
    name: "MobileHome",
    component: () => import("@/views/mobile/home.vue"),
    meta: { title: "首页", showLink: false }
  },
  {
    path: "/mobile/list/:type",
    name: "MobileResourceList",
    component: () => import("@/views/mobile/resource-list.vue"),
    meta: { title: "资源列表", showLink: false }
  },
  {
    path: "/mobile/resource/:type/:id",
    name: "MobileResourceDetail",
    component: () => import("@/views/mobile/resource-detail.vue"),
    meta: { title: "资源详情", showLink: false }
  },
  {
    path: "/mobile/knowledge",
    name: "MobileKnowledge",
    component: () => import("@/views/mobile/knowledge/index.vue"),
    meta: { title: "知识库", showLink: false }
  },
  {
    path: "/mobile/profile",
    name: "MobileProfile",
    component: () => import("@/views/mobile/profile.vue"),
    meta: { title: "个人中心", showLink: false }
  },
  // 调试路由
  {
    path: "/debug-route",
    name: "DebugRoute",
    component: () => import("@/views/debug-route.vue"),
    meta: { title: "路由调试", showLink: false }
  },
  // 详情/编辑/预览页：需要在 Layout 框架内渲染，但不能再新增一个重复的 "/" 根路由
  {
    path: "/regulations/detail/:id",
    component: Layout,
    meta: { showLink: false },
    children: [
      {
        path: "",
        name: "RegulationDetail",
        component: () => import("@/views/regulations/detail-page.vue"),
        meta: { title: "法规详情", showLink: false, hiddenTag: true }
      }
    ]
  },
  {
    path: "/regulations/new",
    component: Layout,
    meta: { showLink: false },
    children: [
      {
        path: "",
        name: "RegulationNew",
        component: () => import("@/views/regulations/form-page.vue"),
        meta: { title: "新增法规", showLink: false, hiddenTag: true }
      }
    ]
  },
  {
    path: "/regulations/edit/:id",
    component: Layout,
    meta: { showLink: false },
    children: [
      {
        path: "",
        name: "RegulationEdit",
        component: () => import("@/views/regulations/form-page.vue"),
        meta: { title: "编辑法规", showLink: false, hiddenTag: true }
      }
    ]
  },
  {
    path: "/knowledge/resource/:type/:id",
    component: Layout,
    meta: { showLink: false },
    children: [
      {
        path: "",
        name: "KbResourceDetail",
        component: () => import("@/views/knowledge/kb-resource-detail-page.vue"),
        meta: { title: "资源预览", showLink: false, hiddenTag: true }
      }
    ]
  },
  {
    path: "/knowledge/resource/:type/new",
    component: Layout,
    meta: { showLink: false },
    children: [
      {
        path: "",
        name: "KbResourceNew",
        component: () => import("@/views/knowledge/kb-resource-form-page.vue"),
        meta: { title: "新增资源", showLink: false, hiddenTag: true }
      }
    ]
  },
  {
    path: "/knowledge/resource/:type/edit/:id",
    component: Layout,
    meta: { showLink: false },
    children: [
      {
        path: "",
        name: "KbResourceEdit",
        component: () => import("@/views/knowledge/kb-resource-form-page.vue"),
        meta: { title: "编辑资源", showLink: false, hiddenTag: true }
      }
    ]
  },
  // 下面是一个无layout菜单的例子（一个全屏空白页面），因为这种情况极少发生，所以只需要在前端配置即可（配置路径：src/router/modules/remaining.ts）
  {
    path: "/empty",
    name: "Empty",
    component: () => import("@/views/empty/index.vue"),
    meta: {
      title: $t("menus.pureEmpty"),
      showLink: false
    }
  }
] satisfies Array<RouteConfigsTable>;
