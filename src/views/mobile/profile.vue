<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useUserStoreHook } from '@/store/modules/user';
import { removeToken } from '@/utils/auth';
import { resetRouter } from '@/router';
import { getFavorites, removeFavorite } from '@/api/favorites';
import { useDark } from '@vueuse/core';
import { STATUS_MAP } from '@/views/regulations/utils/types';

defineOptions({ name: 'MobileProfile' });

const router = useRouter();
const userStore = useUserStoreHook();
const isDark = useDark();

const username = computed(() => userStore.username || '-');
const nickname = computed(() => userStore.nickname || username.value);
const avatar = computed(() => userStore.avatar || '');
const roles = computed(() => userStore.roles || []);
const deptName = computed(() => userStore.deptName || '-');

const favorites = ref<any[]>([]);
const favLoading = ref(false);

async function loadFavorites() {
  favLoading.value = true;
  try {
    const res = await getFavorites();
    if (res.code === 0) favorites.value = res.data;
  } finally {
    favLoading.value = false;
  }
}

async function onUnfavorite(id: number) {
  await removeFavorite(id);
  favorites.value = favorites.value.filter(f => f.id !== id);
}

function onLogout() {
  removeToken();
  resetRouter();
  router.replace('/mobile/login');
}

function toDetail(id: number) {
  router.push(`/mobile/regulations/${id}`);
}

onMounted(loadFavorites);
</script>

<template>
  <div class="mp-page" :class="{ dark: isDark }">
    <!-- 顶部 -->
    <div class="mp-header">
      <button class="mp-back" @click="router.back()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <span>个人中心</span>
      <button class="mp-dark-btn" @click="isDark = !isDark" :title="isDark ? '切换亮色' : '切换暗色'">
        <svg v-if="isDark" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>
        <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
      </button>
    </div>

    <!-- 用户信息卡片 -->
    <div class="mp-user-card">
      <div class="mp-avatar">
        <img v-if="avatar" :src="avatar" alt="avatar" />
        <span v-else class="mp-avatar-placeholder">{{ nickname.charAt(0).toUpperCase() }}</span>
      </div>
      <div class="mp-user-info">
        <div class="mp-nickname">{{ nickname }}</div>
        <div class="mp-username">@{{ username }}</div>
        <div class="mp-meta">
          <span class="mp-role" v-for="r in roles" :key="r">{{ r === 'admin' ? '管理员' : '普通用户' }}</span>
          <span class="mp-dept">{{ deptName }}</span>
        </div>
      </div>
    </div>

    <!-- 操作区 -->
    <div class="mp-actions">
      <button class="mp-action-btn" @click="isDark = !isDark">
        <span>{{ isDark ? '🌙 暗色模式' : '☀️ 亮色模式' }}</span>
        <span class="mp-action-arrow">›</span>
      </button>
      <button class="mp-action-btn mp-logout" @click="onLogout">
        <span>🚪 退出登录</span>
        <span class="mp-action-arrow">›</span>
      </button>
    </div>

    <!-- 收藏列表 -->
    <div class="mp-section">
      <div class="mp-section-title">⭐ 我的收藏（{{ favorites.length }}）</div>
      <div v-if="favLoading" class="mp-loading">加载中…</div>
      <div v-else-if="favorites.length === 0" class="mp-empty">暂无收藏</div>
      <div v-else class="mp-fav-list">
        <div v-for="fav in favorites" :key="fav.id" class="mp-fav-card">
          <div class="mp-fav-main" @click="toDetail(fav.id)">
            <div class="mp-fav-title">{{ fav.title }}</div>
            <div class="mp-fav-meta">
              <span class="mp-fav-tag">{{ fav.category }}</span>
              <span class="mp-fav-status" :class="'fs-'+(STATUS_MAP[fav.status]?.type??'info')">{{ STATUS_MAP[fav.status]?.label??'-' }}</span>
              <span class="mp-fav-date">{{ fav.issueDate }}</span>
            </div>
          </div>
          <button class="mp-unfav" @click.stop="onUnfavorite(fav.id)" title="取消收藏">★</button>
        </div>
      </div>
    </div>
    <!-- 底部导航 -->
    <div class="mp-tabbar">
      <button class="mp-nav-btn" @click="router.push('/mobile/home')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        <span>首页</span>
      </button>
      <button class="mp-nav-btn" @click="router.push('/mobile/regulations')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
        <span>法规</span>
      </button>
      <button class="mp-nav-btn" @click="router.push('/mobile/knowledge')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .65.73.45.75.45C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.65 0 .5-.6.5-.65V6c-.6-.45-1.25-.75-2-1zM21 18.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z"/></svg>
        <span>知识库</span>
      </button>
      <button class="mp-nav-btn active">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
        <span>我的</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
*{box-sizing:border-box}
.mp-page{min-height:100vh;background:#f5f6fa;font-family:-apple-system,'PingFang SC',sans-serif;transition:background .3s,color .3s;padding-bottom:70px}
.mp-page.dark{background:#1a1a2e;color:#e0e0e0}
.mp-header{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:8px;padding:0 12px;height:52px;background:#1a3a5c;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.mp-header span{flex:1;font-size:16px;font-weight:600;color:#fff;text-align:center}
.mp-back,.mp-dark-btn{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;border-radius:8px;background:rgba(255,255,255,.15);color:#fff;cursor:pointer;flex-shrink:0}
.mp-user-card{display:flex;align-items:center;gap:16px;background:#fff;margin:12px;border-radius:14px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,.06)}
.mp-page.dark .mp-user-card{background:#2a2a3e;box-shadow:none}
.mp-avatar{width:64px;height:64px;border-radius:50%;overflow:hidden;flex-shrink:0;background:#1a3a5c;display:flex;align-items:center;justify-content:center}
.mp-avatar img{width:100%;height:100%;object-fit:cover}
.mp-avatar-placeholder{font-size:24px;font-weight:700;color:#fff}
.mp-user-info{flex:1;min-width:0}
.mp-nickname{font-size:17px;font-weight:700;color:#1a1a2e;margin-bottom:2px}
.mp-page.dark .mp-nickname{color:#e0e0e0}
.mp-username{font-size:12px;color:#999;margin-bottom:6px}
.mp-meta{display:flex;gap:6px;flex-wrap:wrap}
.mp-role{font-size:11px;padding:2px 8px;background:#e3f2fd;color:#1565c0;border-radius:8px}
.mp-dept{font-size:11px;padding:2px 8px;background:#f3e5f5;color:#6a1b9a;border-radius:8px}
.mp-actions{margin:0 12px 12px;display:flex;flex-direction:column;gap:8px}
.mp-action-btn{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;background:#fff;border:none;border-radius:12px;font-size:14px;color:#333;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.06)}
.mp-page.dark .mp-action-btn{background:#2a2a3e;color:#e0e0e0}
.mp-action-btn:active{opacity:.8}
.mp-action-arrow{font-size:20px;color:#bbb}
.mp-logout{color:#e53935!important}
.mp-section{margin:0 12px}
.mp-section-title{font-size:14px;font-weight:600;color:#555;margin-bottom:10px;padding-left:4px}
.mp-page.dark .mp-section-title{color:#aaa}
.mp-loading,.mp-empty{text-align:center;color:#999;padding:24px;font-size:13px}
.mp-fav-list{display:flex;flex-direction:column;gap:8px}
.mp-fav-card{display:flex;align-items:stretch;background:#fff;border-radius:10px;box-shadow:0 1px 4px rgba(0,0,0,.06);overflow:hidden}
.mp-page.dark .mp-fav-card{background:#2a2a3e}
.mp-fav-main{flex:1;padding:12px 14px;cursor:pointer;min-width:0}
.mp-fav-title{font-size:14px;font-weight:600;color:#1a1a2e;line-height:1.4;margin-bottom:6px}
.mp-page.dark .mp-fav-title{color:#e0e0e0}
.mp-fav-meta{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.mp-fav-tag{font-size:11px;padding:1px 6px;background:#eef2ff;color:#3730a3;border-radius:6px}
.mp-fav-status{font-size:11px;padding:1px 6px;border-radius:6px}
.fs-success{background:#e8f5e9;color:#2e7d32}.fs-danger{background:#fce4ec;color:#c62828}.fs-warning{background:#fff8e1;color:#f57f17}.fs-info{background:#e3f2fd;color:#1565c0}
.mp-fav-date{font-size:11px;color:#999;margin-left:auto}
.mp-unfav{width:44px;border:none;background:#fff8e1;color:#f57f17;font-size:18px;cursor:pointer;flex-shrink:0}
.mp-page.dark .mp-unfav{background:#3a3a2e}
.mp-unfav:active{background:#fce4ec;color:#e53935}
.mp-tabbar{position:fixed;bottom:0;left:0;right:0;z-index:20;display:flex;background:#fff;border-top:1px solid #eee;box-shadow:0 -2px 8px rgba(0,0,0,.06);padding-bottom:env(safe-area-inset-bottom)}
.mp-nav-btn{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:8px 0;border:none;background:none;color:#999;font-size:11px;cursor:pointer}
.mp-nav-btn.active{color:#1a3a5c}
.mp-nav-btn:active{opacity:.7}
</style>
