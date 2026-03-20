<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { getKbResourceList } from '@/api/knowledge';
import type { KbResourceItem, KbResourceType } from '@/api/knowledge';

defineOptions({ name: 'MobileResourceList' });

const router = useRouter();
const route = useRoute();

const type = route.params.type as KbResourceType;

const META: Record<string, { label: string; icon: string; color: string; placeholder: string }> = {
  books:      { label: '书籍',  icon: '📖', color: '#2563eb', placeholder: '搜索书籍标题…' },
  courseware: { label: '课件',  icon: '📊', color: '#7c3aed', placeholder: '搜索课件标题…' },
  videos:     { label: '视频',  icon: '🎬', color: '#dc2626', placeholder: '搜索视频标题…' },
  audios:     { label: '音频',  icon: '🎵', color: '#059669', placeholder: '搜索音频标题…' },
};
const meta = computed(() => META[type] ?? { label: type, icon: '📁', color: '#666', placeholder: '搜索…' });

const searchText = ref('');
const loading = ref(false);
const finished = ref(false);
const list = ref<KbResourceItem[]>([]);
const page = reactive({ current: 1, size: 20, total: 0 });

async function loadList(reset = false) {
  if (loading.value) return;
  if (reset) { page.current = 1; list.value = []; finished.value = false; }
  loading.value = true;
  try {
    const params: Record<string, any> = { page: page.current, pageSize: page.size, status: 1 };
    if (searchText.value.trim()) params.title = searchText.value.trim();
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

function toDetail(row: KbResourceItem) {
  router.push(`/mobile/resource/${type}/${row.id}`);
}

function formatSize(size?: number) {
  if (!size) return '';
  if (size < 1024 * 1024) return (size / 1024).toFixed(0) + ' KB';
  return (size / 1024 / 1024).toFixed(1) + ' MB';
}

onMounted(() => loadList());
</script>

<template>
  <div class="ml-page">
    <!-- 顶部 -->
    <div class="ml-header" :style="{ background: `linear-gradient(135deg, ${meta.color}dd, ${meta.color})` }">
      <div class="ml-nav">
        <button class="ml-back" @click="router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
        </button>
        <span class="ml-title">{{ meta.icon }} {{ meta.label }}</span>
        <span class="ml-count" v-if="page.total > 0">共 {{ page.total }} 项</span>
      </div>
      <div class="ml-search">
        <input
          v-model="searchText"
          :placeholder="meta.placeholder"
          class="ml-search-input"
          @keyup.enter="loadList(true)"
        />
        <button class="ml-search-btn" @click="loadList(true)">搜索</button>
      </div>
    </div>

    <!-- 列表 -->
    <div class="ml-list">
      <div v-if="loading && list.length === 0" class="ml-skeleton">
        <div v-for="i in 6" :key="i" class="ml-skeleton-item" />
      </div>

      <div
        v-for="row in list"
        :key="row.id"
        class="ml-card"
        @click="toDetail(row)"
      >
        <div class="ml-card-icon" :style="{ background: meta.color + '18', color: meta.color }">
          {{ meta.icon }}
        </div>
        <div class="ml-card-body">
          <div class="ml-card-title">{{ row.title }}</div>
          <div class="ml-card-meta">
            <span v-if="row.author" class="ml-tag">{{ row.author }}</span>
            <span v-if="row.category" class="ml-tag">{{ row.category }}</span>
            <span v-if="row.fileSize" class="ml-size">{{ formatSize(row.fileSize) }}</span>
          </div>
          <div v-if="row.description" class="ml-card-desc">{{ row.description }}</div>
        </div>
        <div class="ml-card-arrow">›</div>
      </div>

      <div v-if="!finished && list.length > 0" class="ml-loadmore" @click="loadList()">
        <span v-if="loading">加载中…</span>
        <span v-else>加载更多（{{ list.length }}/{{ page.total }}）</span>
      </div>
      <div v-if="finished && list.length > 0" class="ml-done">— 已全部加载 {{ page.total }} 条 —</div>
      <div v-if="!loading && list.length === 0" class="ml-empty">暂无{{ meta.label }}数据</div>
    </div>
  </div>
</template>

<style scoped>
* { box-sizing: border-box; }
.ml-page { min-height: 100vh; background: #f0f2f5; font-family: -apple-system, 'PingFang SC', sans-serif; }
.ml-header { padding: 12px 16px 14px; }
.ml-nav {
  display: flex; align-items: center; gap: 10px; margin-bottom: 12px;
}
.ml-back {
  width: 32px; height: 32px; border-radius: 16px;
  border: none; background: rgba(255,255,255,.2); color: #fff;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
}
.ml-title { font-size: 17px; font-weight: 700; color: #fff; flex: 1; }
.ml-count { font-size: 12px; color: rgba(255,255,255,.7); }
.ml-search { display: flex; gap: 8px; }
.ml-search-input {
  flex: 1; height: 36px; border-radius: 18px;
  border: none; padding: 0 14px; font-size: 14px;
  background: rgba(255,255,255,.2); color: #fff; outline: none;
}
.ml-search-input::placeholder { color: rgba(255,255,255,.6); }
.ml-search-btn {
  height: 36px; padding: 0 16px; border-radius: 18px;
  border: none; background: rgba(255,255,255,.25); color: #fff;
  font-size: 13px; cursor: pointer;
}
.ml-list { padding: 12px 16px 24px; }
.ml-card {
  display: flex; align-items: center; gap: 12px;
  background: #fff; border-radius: 12px;
  padding: 14px; margin-bottom: 10px;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
  cursor: pointer;
}
.ml-card:active { opacity: .85; }
.ml-card-icon {
  width: 46px; height: 46px; border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; flex-shrink: 0;
}
.ml-card-body { flex: 1; min-width: 0; }
.ml-card-title {
  font-size: 15px; font-weight: 600; color: #1a1a2e;
  margin-bottom: 6px; line-height: 1.4;
  overflow: hidden; text-overflow: ellipsis;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
}
.ml-card-meta { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; margin-bottom: 4px; }
.ml-tag { font-size: 11px; padding: 2px 8px; background: #eef2ff; color: #3730a3; border-radius: 8px; }
.ml-size { font-size: 11px; color: #999; margin-left: auto; }
.ml-card-desc {
  font-size: 12px; color: #777; line-height: 1.5;
  overflow: hidden; text-overflow: ellipsis;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
}
.ml-card-arrow { font-size: 24px; color: #ccc; flex-shrink: 0; }
.ml-loadmore { text-align: center; padding: 16px; font-size: 13px; color: #4a90d9; cursor: pointer; }
.ml-done { text-align: center; padding: 16px; font-size: 12px; color: #999; }
.ml-empty { text-align: center; padding: 60px 0; color: #999; font-size: 14px; }
.ml-skeleton-item {
  height: 80px; border-radius: 12px; margin-bottom: 10px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%; animation: shimmer 1.5s infinite;
}
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
</style>
