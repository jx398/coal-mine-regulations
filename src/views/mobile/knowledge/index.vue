<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { getKbResourceList } from '@/api/knowledge';
import type { KbResourceItem } from '@/api/knowledge';

defineOptions({ name: 'MobileKnowledge' });

const router = useRouter();

const TABS = [
  { key: 'books',      label: '书籍',  icon: '📖', color: '#2563eb' },
  { key: 'courseware', label: '课件',  icon: '📊', color: '#7c3aed' },
  { key: 'videos',     label: '视频',  icon: '🎬', color: '#dc2626' },
  { key: 'audios',     label: '音频',  icon: '🎵', color: '#059669' },
] as const;

type TabKey = typeof TABS[number]['key'];

const activeTab = ref<TabKey>('books');
const searchText = ref('');
const loading = ref(false);
const finished = ref(false);
const list = ref<KbResourceItem[]>([]);
const page = reactive({ current: 1, size: 20, total: 0 });

function currentTab() {
  return TABS.find(t => t.key === activeTab.value)!;
}

async function loadList(reset = false) {
  if (loading.value) return;
  if (reset) { page.current = 1; list.value = []; finished.value = false; }
  loading.value = true;
  try {
    const params: Record<string, any> = {
      page: page.current,
      pageSize: page.size,
      status: 1,
    };
    if (searchText.value.trim()) params.title = searchText.value.trim();
    const res = await getKbResourceList(activeTab.value, params);
    if (res.code === 0 && res.data) {
      const newList = res.data.list ?? [];
      list.value = reset ? newList : [...list.value, ...newList];
      page.total = res.data.total ?? 0;
      if (list.value.length >= page.total) finished.value = true;
      else page.current++;
    }
  } finally {
    loading.value = false;
  }
}

function switchTab(key: TabKey) {
  if (activeTab.value === key) return;
  activeTab.value = key;
  searchText.value = '';
  loadList(true);
}

function onSearch() {
  loadList(true);
}

function toDetail(row: KbResourceItem) {
  router.push(`/knowledge/resource/${activeTab.value}/${row.id}`);
}

function formatSize(size?: number) {
  if (!size) return '';
  if (size < 1024 * 1024) return (size / 1024).toFixed(0) + ' KB';
  return (size / 1024 / 1024).toFixed(1) + ' MB';
}

onMounted(() => loadList());
</script>

<template>
  <div class="mk-page">
    <!-- 顶部 -->
    <div class="mk-header">
      <div class="mk-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
        知识库
      </div>
      <!-- Tab 切换 -->
      <div class="mk-tabs">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          class="mk-tab-btn"
          :class="{ active: activeTab === tab.key }"
          :style="activeTab === tab.key ? { background: tab.color, borderColor: tab.color } : {}"
          @click="switchTab(tab.key)"
        >
          {{ tab.icon }} {{ tab.label }}
        </button>
      </div>
      <!-- 搜索 -->
      <div class="mk-search">
        <input
          v-model="searchText"
          :placeholder="`搜索${currentTab().label}…`"
          class="mk-search-input"
          @keyup.enter="onSearch"
        />
        <button class="mk-search-btn" @click="onSearch">搜索</button>
      </div>
    </div>

    <!-- 列表 -->
    <div class="mk-list">
      <!-- 骨架屏 -->
      <div v-if="loading && list.length === 0" class="mk-skeleton">
        <div v-for="i in 6" :key="i" class="mk-skeleton-item" />
      </div>

      <!-- 书籍/课件卡片 -->
      <template v-if="activeTab === 'books' || activeTab === 'courseware'">
        <div
          v-for="row in list"
          :key="row.id"
          class="mk-card"
          @click="toDetail(row)"
        >
          <div class="mk-card-icon" :style="{ background: currentTab().color + '18', color: currentTab().color }">
            {{ currentTab().icon }}
          </div>
          <div class="mk-card-body">
            <div class="mk-card-title">{{ row.title }}</div>
            <div class="mk-card-meta">
              <span v-if="row.author" class="mk-tag">{{ row.author }}</span>
              <span v-if="row.category" class="mk-tag">{{ row.category }}</span>
              <span v-if="row.fileSize" class="mk-size">{{ formatSize(row.fileSize) }}</span>
            </div>
            <div v-if="row.description" class="mk-card-desc">{{ row.description }}</div>
          </div>
        </div>
      </template>

      <!-- 视频卡片 -->
      <template v-else-if="activeTab === 'videos'">
        <div
          v-for="row in list"
          :key="row.id"
          class="mk-video-card"
          @click="toDetail(row)"
        >
          <div class="mk-video-thumb">
            <img v-if="row.coverUrl" :src="'http://127.0.0.1:5320' + row.coverUrl" class="mk-thumb-img" />
            <div v-else class="mk-thumb-placeholder">🎬</div>
            <div class="mk-play-btn">▶</div>
          </div>
          <div class="mk-video-info">
            <div class="mk-card-title">{{ row.title }}</div>
            <div class="mk-card-meta">
              <span v-if="row.category" class="mk-tag">{{ row.category }}</span>
              <span v-if="row.fileSize" class="mk-size">{{ formatSize(row.fileSize) }}</span>
            </div>
          </div>
        </div>
      </template>

      <!-- 音频卡片 -->
      <template v-else-if="activeTab === 'audios'">
        <div
          v-for="row in list"
          :key="row.id"
          class="mk-audio-card"
          @click="toDetail(row)"
        >
          <div class="mk-audio-icon">🎵</div>
          <div class="mk-audio-info">
            <div class="mk-card-title">{{ row.title }}</div>
            <div class="mk-card-meta">
              <span v-if="row.author" class="mk-tag">{{ row.author }}</span>
              <span v-if="row.category" class="mk-tag">{{ row.category }}</span>
              <span v-if="row.fileSize" class="mk-size">{{ formatSize(row.fileSize) }}</span>
            </div>
          </div>
          <div class="mk-audio-play">▶</div>
        </div>
      </template>

      <!-- 加载更多 -->
      <div v-if="!finished && list.length > 0" class="mk-loadmore" @click="loadList()">
        <span v-if="loading">加载中…</span>
        <span v-else>加载更多（{{ list.length }}/{{ page.total }}）</span>
      </div>
      <div v-if="finished && list.length > 0" class="mk-done">— 已全部加载 {{ page.total }} 条 —</div>
      <div v-if="!loading && list.length === 0" class="mk-empty">暂无{{ currentTab().label }}数据</div>
    </div>

    <!-- 底部导航 -->
    <div class="mk-tabbar">
      <button class="mk-nav-btn" @click="router.push('/mobile/home')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        <span>首页</span>
      </button>
      <button class="mk-nav-btn" @click="router.push('/mobile/regulations')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
        <span>法规</span>
      </button>
      <button class="mk-nav-btn active">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .65.73.45.75.45C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.65 0 .5-.6.5-.65V6c-.6-.45-1.25-.75-2-1zM21 18.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z"/></svg>
        <span>知识库</span>
      </button>
      <button class="mk-nav-btn" @click="router.push('/mobile/profile')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
        <span>我的</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
* { box-sizing: border-box; }
.mk-page {
  min-height: 100vh;
  background: #f5f6fa;
  font-family: -apple-system, 'PingFang SC', 'Hiragino Sans GB', sans-serif;
  padding-bottom: 70px;
}
.mk-header {
  position: sticky; top: 0; z-index: 10;
  background: #1a3a5c;
  padding: 12px 16px 10px;
  box-shadow: 0 2px 8px rgba(0,0,0,.15);
}
.mk-title {
  color: #fff; font-size: 15px; font-weight: 700;
  display: flex; align-items: center; gap: 6px; margin-bottom: 10px;
}
.mk-tabs {
  display: flex; gap: 8px; overflow-x: auto;
  margin-bottom: 10px; scrollbar-width: none;
}
.mk-tabs::-webkit-scrollbar { display: none; }
.mk-tab-btn {
  flex-shrink: 0; height: 30px; padding: 0 14px;
  border-radius: 15px; border: 1px solid rgba(255,255,255,.4);
  background: rgba(255,255,255,.1); color: rgba(255,255,255,.8);
  font-size: 13px; cursor: pointer; white-space: nowrap;
  transition: all .2s;
}
.mk-tab-btn.active { color: #fff; font-weight: 600; }
.mk-search { display: flex; gap: 8px; }
.mk-search-input {
  flex: 1; height: 36px; border-radius: 18px;
  border: none; padding: 0 14px; font-size: 14px;
  background: rgba(255,255,255,.15); color: #fff; outline: none;
}
.mk-search-input::placeholder { color: rgba(255,255,255,.6); }
.mk-search-btn {
  height: 36px; padding: 0 16px; border-radius: 18px;
  border: none; background: #4a90d9; color: #fff;
  font-size: 13px; cursor: pointer;
}
.mk-list { padding: 12px 16px; }

/* 书籍/课件卡片 */
.mk-card {
  display: flex; gap: 12px; align-items: flex-start;
  background: #fff; border-radius: 12px;
  padding: 14px; margin-bottom: 10px;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
  cursor: pointer;
}
.mk-card:active { opacity: .85; }
.mk-card-icon {
  width: 44px; height: 44px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; flex-shrink: 0;
}
.mk-card-body { flex: 1; min-width: 0; }
.mk-card-title {
  font-size: 15px; font-weight: 600; color: #1a1a2e;
  line-height: 1.5; margin-bottom: 6px;
  overflow: hidden; text-overflow: ellipsis;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
}
.mk-card-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 4px; }
.mk-tag {
  font-size: 11px; padding: 2px 8px;
  background: #eef2ff; color: #3730a3; border-radius: 8px;
}
.mk-size { font-size: 11px; color: #999; margin-left: auto; }
.mk-card-desc {
  font-size: 12px; color: #777; line-height: 1.6;
  overflow: hidden; text-overflow: ellipsis;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
}

/* 视频卡片 */
.mk-video-card {
  background: #fff; border-radius: 12px; overflow: hidden;
  margin-bottom: 10px; cursor: pointer;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
}
.mk-video-card:active { opacity: .85; }
.mk-video-thumb {
  position: relative; width: 100%; height: 180px;
  background: #1a1a2e; display: flex; align-items: center; justify-content: center;
}
.mk-thumb-img { width: 100%; height: 100%; object-fit: cover; }
.mk-thumb-placeholder { font-size: 48px; }
.mk-play-btn {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  color: rgba(255,255,255,.9); font-size: 36px;
  background: rgba(0,0,0,.2);
}
.mk-video-info { padding: 12px 14px; }

/* 音频卡片 */
.mk-audio-card {
  display: flex; align-items: center; gap: 12px;
  background: #fff; border-radius: 12px;
  padding: 14px; margin-bottom: 10px;
  cursor: pointer; box-shadow: 0 1px 4px rgba(0,0,0,.06);
}
.mk-audio-card:active { opacity: .85; }
.mk-audio-icon {
  width: 48px; height: 48px; border-radius: 24px;
  background: #059669; display: flex; align-items: center;
  justify-content: center; font-size: 22px; flex-shrink: 0;
}
.mk-audio-info { flex: 1; min-width: 0; }
.mk-audio-play {
  width: 36px; height: 36px; border-radius: 18px;
  background: #059669; color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; flex-shrink: 0;
}

/* 加载/空状态 */
.mk-loadmore {
  text-align: center; padding: 16px;
  font-size: 13px; color: #4a90d9; cursor: pointer;
}
.mk-done { text-align: center; padding: 16px; font-size: 12px; color: #999; }
.mk-empty { text-align: center; padding: 60px 0; color: #999; font-size: 14px; }
.mk-skeleton-item {
  height: 80px; border-radius: 12px; margin-bottom: 10px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}
@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* 底部导航 */
.mk-tabbar {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 20;
  display: flex; background: #fff;
  border-top: 1px solid #eee;
  box-shadow: 0 -2px 8px rgba(0,0,0,.06);
  padding-bottom: env(safe-area-inset-bottom);
}
.mk-nav-btn {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 3px; padding: 8px 0;
  border: none; background: none; color: #999; font-size: 11px; cursor: pointer;
}
.mk-nav-btn.active { color: #1a3a5c; }
.mk-nav-btn:active { opacity: .7; }
</style>