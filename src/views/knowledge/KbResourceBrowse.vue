<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getKbResourceList } from "@/api/knowledge";
import { getKbCategories } from "@/api/kb-categories";
defineOptions({ name: "KbResourceBrowse" });
import type { KbResourceType, KbResourceItem } from "@/api/knowledge";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";

const props = withDefaults(defineProps<{ type?: KbResourceType; typeName?: string; }>(), {
  type: undefined, typeName: undefined
});

const route = useRoute();
const router = useRouter();

const TYPE_MAP: Record<string, { type: KbResourceType; typeName: string }> = {
  books:      { type: 'books',      typeName: '书籍（PDF）' },
  courseware: { type: 'courseware', typeName: '课件' },
  videos:     { type: 'videos',     typeName: '视频' },
  audios:     { type: 'audios',     typeName: '音频' },
};

const cfg = computed(() => {
  if (props.type) return { type: props.type, typeName: props.typeName || props.type };
  const path = route.path || '';
  for (const k of Object.keys(TYPE_MAP)) {
    if (path.includes(k)) return TYPE_MAP[k];
  }
  return TYPE_MAP['books'];
});

const loading = ref(false);
const dataList = ref<KbResourceItem[]>([]);
const total = ref(0);
const searchTitle = ref('');
const activeCategory = ref('');
const categories = ref<string[]>([]);
const pagination = ref({ currentPage: 1, pageSize: 15 });

async function loadCategories() {
  const res = await getKbCategories(cfg.value.type);
  if (res.code === 0 && res.data) categories.value = res.data.map(c => c.name);
}

async function onSearch() {
  loading.value = true;
  const params: Record<string, any> = {
    page: pagination.value.currentPage,
    pageSize: pagination.value.pageSize,
    status: 1
  };
  if (searchTitle.value) params.title = searchTitle.value;
  if (activeCategory.value) params.category = activeCategory.value;
  const res = await getKbResourceList(cfg.value.type, params);
  if (res.code === 0 && res.data) {
    dataList.value = res.data.list ?? [];
    total.value = res.data.total ?? 0;
  }
  loading.value = false;
}

function selectCategory(cat: string) {
  activeCategory.value = activeCategory.value === cat ? '' : cat;
  pagination.value.currentPage = 1;
  onSearch();
}

onMounted(async () => {
  await loadCategories();
  onSearch();
});

function openFile(item: KbResourceItem) {
  router.push(`/knowledge/resource/${cfg.value.type}/${item.id}`);
}
</script>

<template>
  <div class="kb-browse">
    <!-- 顶部标题+搜索 -->
    <div class="kb-header">
      <h2 class="kb-title">{{ cfg.typeName }}</h2>
      <div class="flex gap-2">
        <el-input
          v-model="searchTitle"
          placeholder="搜索标题…"
          clearable
          style="width:220px"
          @keyup.enter="onSearch"
          @clear="onSearch"
        />
        <el-button type="primary" :icon="useRenderIcon(Search)" @click="onSearch">搜索</el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="() => { searchTitle = ''; activeCategory = ''; onSearch(); }">重置</el-button>
      </div>
    </div>

    <div class="kb-body" v-loading="loading">
      <!-- 左侧分类导航 -->
      <aside v-if="categories.length" class="kb-sidebar">
        <div
          class="kb-cat-item"
          :class="{ active: activeCategory === '' }"
          @click="selectCategory('')"
        >全部</div>
        <div
          v-for="cat in categories"
          :key="cat"
          class="kb-cat-item"
          :class="{ active: activeCategory === cat }"
          @click="selectCategory(cat)"
        >{{ cat }}</div>
      </aside>

      <!-- 右侧资源列表 -->
      <main class="kb-main">
        <div v-if="!loading && dataList.length === 0" class="kb-empty">
          <i class="i-ep:document" style="font-size:48px;color:var(--el-text-color-placeholder)" />
          <p>暂无{{ cfg.typeName }}资源</p>
        </div>
        <div v-else class="kb-list">
          <div
            v-for="item in dataList"
            :key="item.id"
            class="kb-card"
            @click="openFile(item)"
          >
            <div class="kb-card-header">
              <span class="kb-card-title">{{ item.title }}</span>
              <span v-if="item.category" class="kb-card-tag">{{ item.category }}</span>
            </div>
            <div class="kb-card-meta">
              <span v-if="item.author">作者：{{ item.author }}</span>
              <span v-if="item.fileName">文件：{{ item.fileName }}</span>
            </div>
            <div v-if="item.description" class="kb-card-summary">{{ item.description }}</div>
          </div>
        </div>
        <el-pagination
          v-if="total > pagination.pageSize"
          v-model:current-page="pagination.currentPage"
          v-model:page-size="pagination.pageSize"
          :total="total"
          :page-sizes="[15, 30]"
          layout="total, prev, pager, next"
          class="mt-4 justify-end"
          @size-change="val => { pagination.pageSize = val; pagination.currentPage = 1; onSearch(); }"
          @current-change="val => { pagination.currentPage = val; onSearch(); }"
        />
      </main>
    </div>
  </div>
</template>

<style scoped>
.kb-browse {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px;
  gap: 12px;
}
.kb-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.kb-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--el-text-color-primary);
  margin: 0;
}
.kb-body {
  display: flex;
  gap: 12px;
  flex: 1;
  min-height: 0;
}
.kb-sidebar {
  width: 140px;
  flex-shrink: 0;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 8px 0;
  overflow-y: auto;
}
.kb-cat-item {
  padding: 8px 14px;
  cursor: pointer;
  font-size: 13px;
  color: var(--el-text-color-regular);
  border-radius: 4px;
  margin: 2px 4px;
  transition: all 0.15s;
}
.kb-cat-item:hover { background: var(--el-fill-color); }
.kb-cat-item.active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}
.kb-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
.kb-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--el-text-color-placeholder);
  font-size: 14px;
}
.kb-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kb-card {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 14px 16px;
  cursor: pointer;
  transition: all 0.2s;
}
.kb-card:hover {
  border-color: var(--el-color-primary);
  box-shadow: 0 2px 12px rgba(0,0,0,0.08);
  transform: translateY(-1px);
}
.kb-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.kb-card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kb-card-tag {
  font-size: 11px;
  padding: 2px 8px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  border-radius: 4px;
  white-space: nowrap;
  flex-shrink: 0;
}
.kb-card-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-bottom: 4px;
  flex-wrap: wrap;
}
.kb-card-summary {
  font-size: 13px;
  color: var(--el-text-color-regular);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
