<template>
  <div style="padding: 20px; font-family: monospace;">
    <h1>🔍 路由调试信息</h1>

    <div style="background: #f5f5f5; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h3>当前路由信息</h3>
      <pre>{{ currentRouteInfo }}</pre>
    </div>

    <div style="background: #f5f5f5; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h3>设备信息</h3>
      <pre>{{ deviceInfo }}</pre>
    </div>

    <div style="background: #f5f5f5; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h3>/regulations/list 路由配置</h3>
      <pre>{{ regulationsListRoute }}</pre>
    </div>

    <div style="background: #f5f5f5; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h3>所有 regulations 相关路由</h3>
      <pre>{{ allRegulationsRoutes }}</pre>
    </div>

    <div style="margin: 20px 0;">
      <button @click="clearCache" style="padding: 10px 20px; margin: 5px; cursor: pointer;">
        清除缓存
      </button>
      <button @click="goToList" style="padding: 10px 20px; margin: 5px; cursor: pointer;">
        跳转到 /regulations/list
      </button>
      <button @click="reload" style="padding: 10px 20px; margin: 5px; cursor: pointer;">
        重新加载
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";

const router = useRouter();
const route = useRoute();

const currentRouteInfo = ref("");
const deviceInfo = ref("");
const regulationsListRoute = ref("");
const allRegulationsRoutes = ref("");

onMounted(() => {
  // 当前路由
  currentRouteInfo.value = JSON.stringify({
    path: route.path,
    name: route.name,
    fullPath: route.fullPath,
    matched: route.matched.map(r => ({
      path: r.path,
      name: r.name,
      components: Object.keys(r.components || {})
    }))
  }, null, 2);

  // 设备信息
  deviceInfo.value = JSON.stringify({
    userAgent: navigator.userAgent,
    isMobile: /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent),
    screenWidth: window.innerWidth,
    screenHeight: window.innerHeight
  }, null, 2);

  // regulations/list 路由
  const listRoute = router.getRoutes().find(r => r.path === "/regulations/list");
  regulationsListRoute.value = JSON.stringify({
    path: listRoute?.path,
    name: listRoute?.name,
    component: listRoute?.components?.default?.name || '(未命名)',
    meta: listRoute?.meta
  }, null, 2);

  // 所有 regulations 路由
  const allRoutes = router.getRoutes()
    .filter(r => r.path.includes("regulations"))
    .map(r => ({
      path: r.path,
      name: r.name,
      component: r.components?.default?.name || '(未命名)'
    }));
  allRegulationsRoutes.value = JSON.stringify(allRoutes, null, 2);
});

function clearCache() {
  localStorage.clear();
  sessionStorage.clear();
  alert("缓存已清除！");
}

function goToList() {
  router.push("/regulations/list");
}

function reload() {
  location.reload();
}
</script>
