<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { getCategoryTree } from "@/api/regulations";
import { getRegulationList } from "@/api/regulations";
import type { CategoryItem, RegulationItem } from "@/api/regulations";

defineOptions({ name: "KnowledgeRegulationsBrowse" });

const router = useRouter();
const loading = ref(false);
const categories = ref<CategoryItem[]>([]);
const activeCategory = ref<number | null>(null);
const regulations = ref<RegulationItem[]>([]);
const total = ref(0);
const currentPage = ref(1);
const pageSize = ref(15);
const listLoading = ref(false);
const keyword = ref("");

async function loadCategories() {
  loading.value = true;
  const res = await getCategoryTree();
  if (res.code === 0) categories.value = res.data ?? [];
  loading.value = false;
}

async function loadRegulations() {
  listLoading.value = true;
  const cat = activeCategory.value
    ? categories.value
        .flatMap(c => [c, ...(c.children ?? [])])
        .find(c => c.id === activeCategory.value)?.name
    : undefined;
  const res = await getRegulationList({
    page: currentPage.value,
    pageSize: pageSize.value,
    category: cat,
    keyword: keyword.value || undefined,
    status: 1
  });
  if (res.code === 0 && res.data) {
    regulations.value = res.data.list ?? [];
    total.value = res.data.total ?? 0;
  }
  listLoading.value = false;
}

function selectCategory(id: number | null) {
  activeCategory.value = id;
  currentPage.value = 1;
  loadRegulations();
}

function handleSearch() {
  currentPage.value = 1;
  loadRegulations();
}

function goDetail(row: RegulationItem) {
  router.push(`/regulations/detail/${row.id}`);
}

onMounted(async () => {
  await loadCategories();
  loadRegulations();
});
</script>

<template>
  <div class="knowledge-browse">
    <div class="kb-header">
      <h2 class="kb-title">煤矿法律法规</h2>
      <div class="kb-search">
        <el-input
          v-model="keyword"
          placeholder="搜索法规标题或内容…"
          clearable
          style="width: 320px"
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        >
          <template #prefix><i class="i-ep:search" /></template>
        </el-input>
        <el-button type="primary" @click="handleSearch">搜索</el-button>
      </div>
    </div>

    <div v-loading="loading" class="kb-body">
      <!-- 左侧分类导航 -->
      <aside class="kb-sidebar">
        <div
          class="kb-cat-item"
          :class="{ active: activeCategory === null }"
          @click="selectCategory(null)"
        >
          全部法规
        </div>
        <template v-for="cat in categories" :key="cat.id">
          <div
            class="kb-cat-item kb-cat-level1"
            :class="{ active: activeCategory === cat.id }"
            @click="selectCategory(cat.id!)"
          >
            {{ cat.name }}
          </div>
          <div
            v-for="sub in cat.children"
            :key="sub.id"
            class="kb-cat-item kb-cat-level2"
            :class="{ active: activeCategory === sub.id }"
            @click="selectCategory(sub.id!)"
          >
            {{ sub.name }}
          </div>
        </template>
      </aside>

      <!-- 右侧法规列表 -->
      <main v-loading="listLoading" class="kb-main">
        <div v-if="regulations.length === 0 && !listLoading" class="kb-empty">
          <i
            class="i-ep:document"
            style="font-size: 48px; color: var(--el-text-color-placeholder)"
          />
          <p>暂无法规数据</p>
        </div>
        <div v-else class="kb-list">
          <div
            v-for="item in regulations"
            :key="item.id"
            class="kb-card"
            @click="goDetail(item)"
          >
            <div class="kb-card-header">
              <span class="kb-card-title">{{ item.title }}</span>
              <span class="kb-card-level">{{ item.level }}</span>
            </div>
            <div class="kb-card-meta">
              <span><i class="i-ep:collection-tag" /> {{ item.category }}</span>
              <span v-if="item.issueOrg"
                ><i class="i-ep:office-building" /> {{ item.issueOrg }}</span
              >
              <span v-if="item.effectDate"
                ><i class="i-ep:calendar" /> 施行：{{ item.effectDate }}</span
              >
            </div>
            <div v-if="item.summary" class="kb-card-summary">
              {{ item.summary }}
            </div>
          </div>
        </div>
        <el-pagination
          v-if="total > pageSize"
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[15, 30, 50]"
          layout="total, sizes, prev, pager, next"
          class="mt-4 justify-end"
          @change="loadRegulations"
        />
      </main>
    </div>
  </div>
</template>

<style scoped>
.knowledge-browse {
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
.kb-search {
  display: flex;
  gap: 8px;
  align-items: center;
}
.kb-body {
  display: flex;
  gap: 12px;
  flex: 1;
  min-height: 0;
}
.kb-sidebar {
  width: 160px;
  flex-shrink: 0;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 8px 0;
  overflow-y: auto;
}
.kb-cat-item {
  padding: 8px 16px;
  cursor: pointer;
  font-size: 13px;
  color: var(--el-text-color-regular);
  border-radius: 4px;
  margin: 2px 4px;
  transition: all 0.15s;
}
.kb-cat-item:hover {
  background: var(--el-fill-color);
}
.kb-cat-item.active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}
.kb-cat-level1 {
  font-weight: 500;
}
.kb-cat-level2 {
  padding-left: 28px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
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
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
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
.kb-card-level {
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
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.kb-card-meta span {
  display: flex;
  align-items: center;
  gap: 3px;
}
.kb-card-summary {
  font-size: 13px;
  color: var(--el-text-color-regular);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
