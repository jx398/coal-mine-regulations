<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { getKbResourceList } from '@/api/knowledge';
import type { KbResourceItem, KbResourceType } from '@/api/knowledge';
import { getKbCategories } from '@/api/kb-categories';

defineOptions({ name: 'MobileResourceList' });

const router = useRouter();
const route = useRoute();

const type = route.params.type as KbResourceType;

const META: Record<string, { label: string; icon: string }> = {
  books:      { label: '书籍',  icon: '📖' },
  courseware: { label: '课件',  icon: '📊' },
  videos:     { label: '视频',  icon: '🎬' },
  audios:     { label: '音频',  icon: '🎵' },
};
const meta = computed(() => META[type] ?? { label: type, icon: '📁' });

const categories = ref<string[]>([]);

async function loadCategories() {
  const res = await getKbCategories(type);
  if (res.code === 0 && res.data) {
    categories.value = res.data.map(c => c.name);
  }
}

const searchText = ref('');
const committedSearch = ref('');
const activeCategory = ref('');
const loading = ref(false);
const finished = ref(false);
const list = ref<KbResourceItem[]>([]);
const page = reactive({ current: 1, size: 20, total: 0 });

function escapeReg(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlight(text: string, kw: string): string {
  if (!kw || !text) return text ?? '';
  const reg = new RegExp(`(${escapeReg(kw)})`, 'gi');
  return text.replace(reg, '<mark class="hl">$1</mark>');
}

const highlightedList = computed(() =>
  list.value.map(row => ({
    ...row,
    _title: highlight(row.title, committedSearch.value),
    _desc: highlight(row.description ?? '', committedSearch.value),
  }))
);

async function loadList(reset = false) {
  if (loading.value) return;
  if (reset) { page.current = 1; list.value = []; finished.value = false; }
  loading.value = true;
  try {
    const params: Record<string, any> = { page: page.current, pageSize: page.size, status: 1 };
    if (committedSearch.value.trim()) params.title = committedSearch.value.trim();
    if (activeCategory.value) params.category = activeCategory.value;
    const res = await getKbResourceList(type, params);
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

function onSearch() {
  committedSearch.value = searchText.value.trim();
  loadList(true);
}

function onCategoryChange(cat: string) {
  activeCategory.value = activeCategory.value === cat ? '' : cat;
  loadList(true);
}

function toDetail(row: KbResourceItem) {
  router.push(`/mobile/resource/${type}/${row.id}`);
}

function formatSize(size?: number) {
  if (!size) return '';
  if (size < 1024 * 1024) return (size / 1024).toFixed(0) + ' KB';
  return (size / 1024 / 1024).toFixed(1) + ' MB';
}

onMounted(() => {
  loadCategories();
  loadList();
});
</script>

<template>
  <div class="m-page">
    <!-- 顶部搜索栏 -->
    <div class="m-header">
      <div class="m-logo">
        <button class="m-back" @click="router.push('/mobile/home')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
        </button>
        <span>{{ meta.icon }} {{ meta.label }}</span>
        <span class="m-total" v-if="page.total > 0">共 {{ page.total }} 项</span>
      </div>
      <div class="m-search">
        <input
          v-model="searchText"
          :placeholder="`搜索${meta.label}标题…`"
          class="m-search-input"
          @keyup.enter="onSearch"
        />
        <button class="m-search-btn" @click="onSearch">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          搜索
        </button>
      </div>
      <div v-if="committedSearch" class="m-search-hint">
        搜索「<strong>{{ committedSearch }}</strong>」，共 {{ page.total }} 条结果
        <button class="m-clear-btn" @click="searchText = ''; committedSearch = ''; loadList(true)">✕ 清除</button>
      </div>
    </div>

    <!-- 分类筛选 -->
    <div class="m-cats" v-if="categories.length">
      <button
        v-for="cat in categories"
        :key="cat"
        class="m-cat-btn"
        :class="{ active: activeCategory === cat }"
        @click="onCategoryChange(cat)"
      >{{ cat }}</button>
    </div>

    <!-- 列表 -->
    <div class="m-list">
      <div v-if="loading && list.length === 0" class="m-skeleton">
        <div v-for="i in 6" :key="i" class="m-skeleton-item" />
      </div>

      <div
        v-for="row in highlightedList"
        :key="row.id"
        class="m-card"
        @click="toDetail(row)"
      >
        <div class="m-card-header">
          <!-- eslint-disable-next-line vue/no-v-html -->
          <span class="m-card-title" v-html="row._title" />
        </div>
        <div class="m-card-meta">
          <span v-if="row.author" class="m-tag">{{ row.author }}</span>
          <span v-if="row.category" class="m-tag">{{ row.category }}</span>
          <span v-if="row.fileSize" class="m-date">{{ formatSize(row.fileSize) }}</span>
        </div>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div v-if="row.description" class="m-card-summary" v-html="row._desc" />
      </div>

      <!-- 加载更多 -->
      <div v-if="!finished && list.length > 0" class="m-loadmore" @click="loadList()">
        <span v-if="loading">加载中…</span>
        <span v-else>加载更多（{{ list.length }}/{{ page.total }}）</span>
      </div>
      <div v-if="finished && list.length > 0" class="m-loadmore m-done">— 已全部加载 {{ page.total }} 条 —</div>
      <div v-if="!loading && list.length === 0" class="m-empty">暂无{{ meta.label }}数据</div>
    </div>

    <!-- 底部导航栏 -->
    <div class="m-tabbar">
      <button class="m-tab" @click="router.push('/mobile/home')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        <span>首页</span>
      </button>
      <button class="m-tab" @click="router.push('/mobile/regulations')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
        <span>法规</span>
      </button>
      <button class="m-tab active">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .65.73.45.75.45C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.65 0 .5-.6.5-.65V6c-.6-.45-1.25-.75-2-1zM21 18.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z"/></svg>
        <span>知识库</span>
      </button>
      <button class="m-tab" @click="router.push('/mobile/profile')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
        <span>我的</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
* { box-sizing: border-box; }
.m-page {
  min-height: 100vh;
  background: #f5f6fa;
  font-family: -apple-system, 'PingFang SC', 'Hiragino Sans GB', sans-serif;
}
.m-header {
  position: sticky; top: 0; z-index: 10;
  background: #1a3a5c;
  padding: 12px 16px 10px;
  box-shadow: 0 2px 8px rgba(0,0,0,.15);
}
.m-logo {
  color: #fff; font-size: 15px; font-weight: 700;
  display: flex; align-items: center; gap: 8px; margin-bottom: 10px;
}
.m-back {
  width: 30px; height: 30px; border-radius: 15px;
  border: none; background: rgba(255,255,255,.15); color: #fff;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
}
.m-back:active { opacity: .7; }
.m-total { font-size: 12px; color: rgba(255,255,255,.6); margin-left: auto; }
.m-search { display: flex; gap: 8px; }
.m-search-input {
  flex: 1; height: 36px; border-radius: 18px;
  border: none; padding: 0 14px; font-size: 14px;
  background: rgba(255,255,255,.15); color: #fff;
  outline: none;
}
.m-search-input::placeholder { color: rgba(255,255,255,.6); }
.m-search-btn {
  display: flex; align-items: center; gap: 4px;
  height: 36px; padding: 0 14px; border-radius: 18px;
  border: none; background: #4a90d9; color: #fff;
  font-size: 13px; cursor: pointer; white-space: nowrap;
}
.m-search-btn:active { opacity: .8; }
.m-search-hint {
  margin-top: 8px; font-size: 12px; color: rgba(255,255,255,.8);
  display: flex; align-items: center; gap: 8px;
}
.m-search-hint strong { color: #ffd54f; }
.m-clear-btn {
  border: none; background: rgba(255,255,255,.2); color: #fff;
  border-radius: 10px; padding: 2px 8px; font-size: 11px; cursor: pointer;
}
.m-cats {
  display: flex; gap: 8px; overflow-x: auto;
  padding: 10px 16px; background: #fff;
  border-bottom: 1px solid #eee; scrollbar-width: none;
}
.m-cats::-webkit-scrollbar { display: none; }
.m-cat-btn {
  flex-shrink: 0; height: 28px; padding: 0 12px;
  border-radius: 14px; border: 1px solid #ddd;
  background: #f5f6fa; color: #666; font-size: 12px; cursor: pointer;
  white-space: nowrap; transition: all .2s;
}
.m-cat-btn.active { background: #1a3a5c; color: #fff; border-color: #1a3a5c; }
.m-list { padding: 12px 16px 80px; }
.m-card {
  background: #fff; border-radius: 10px;
  padding: 14px; margin-bottom: 10px;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
  cursor: pointer; transition: box-shadow .2s;
}
.m-card:active { box-shadow: 0 2px 8px rgba(0,0,0,.12); }
.m-card-header {
  display: flex; justify-content: space-between;
  align-items: flex-start; gap: 8px; margin-bottom: 8px;
}
.m-card-title {
  font-size: 15px; font-weight: 600; color: #1a1a2e;
  line-height: 1.5; flex: 1;
}
.m-card-meta {
  display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin-bottom: 6px;
}
.m-tag {
  font-size: 11px; padding: 2px 8px;
  background: #eef2ff; color: #3730a3; border-radius: 8px;
}
.m-date { font-size: 11px; color: #999; margin-left: auto; }
.m-card-summary {
  font-size: 12px; color: #666; line-height: 1.7;
  display: -webkit-box; -webkit-line-clamp: 2;
  -webkit-box-orient: vertical; overflow: hidden;
}
:deep(.hl) {
  background: #fff59d; color: #b71c1c;
  padding: 0 1px; border-radius: 2px; font-style: normal;
}
.m-loadmore {
  text-align: center; padding: 16px;
  font-size: 13px; color: #4a90d9; cursor: pointer;
}
.m-done { color: #999; cursor: default; }
.m-empty { text-align: center; padding: 60px 0; color: #999; font-size: 14px; }
.m-skeleton-item {
  height: 80px; border-radius: 10px; margin-bottom: 10px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}
@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
/* 底部导航栏 */
.m-tabbar {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 20;
  display: flex; background: #fff;
  border-top: 1px solid #eee;
  box-shadow: 0 -2px 8px rgba(0,0,0,.06);
  padding-bottom: env(safe-area-inset-bottom);
}
.m-tab {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 3px; padding: 8px 0;
  border: none; background: none; color: #999; font-size: 11px; cursor: pointer;
}
.m-tab.active { color: #1a3a5c; }
.m-tab:active { opacity: .7; }
</style>