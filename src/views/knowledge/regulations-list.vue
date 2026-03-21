<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { getRegulationList } from "@/api/regulations";
import { getKbCategories } from "@/api/kb-categories";
import type { RegulationItem } from "@/api/regulations";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";

defineOptions({ name: "KnowledgeRegulationsList" });

const router = useRouter();

const loading = ref(false);
const dataList = ref<RegulationItem[]>([]);
const total = ref(0);
const searchTitle = ref('');
const activeCategory = ref('');
const categories = ref<string[]>([]);
const pagination = ref({ currentPage: 1, pageSize: 15 });

async function loadCategories() {
  const res = await getKbCategories('regulations');
  if (res.code === 0 && res.data) categories.value = res.data.map(c => c.name);
}

async function onSearch() {
  loading.value = true;
  const params: Record<string, any> = {
    page: pagination.value.currentPage,
    pageSize: pagination.value.pageSize,
    status: 1
  };
  if (searchTitle.value) params.keyword = searchTitle.value;
  if (activeCategory.value) params.category = activeCategory.value;
  const res = await getRegulationList(params);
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

function resetSearch() {
  searchTitle.value = '';
  activeCategory.value = '';
  pagination.value.currentPage = 1;
  onSearch();
}

function goDetail(item: RegulationItem) {
  router.push(`/regulations/detail/${item.id}`);
}

onMounted(async () => {
  await loadCategories();
  onSearch();
});
</script>

<template>
  <div class="p-4">
    <div class="flex-bc mb-4">
      <h2 class="text-lg font-bold m-0">法律法规</h2>
      <div class="flex gap-2">
        <el-input
          v-model="searchTitle"
          placeholder="搜索法规标题…"
          clearable
          style="width:220px"
          @keyup.enter="onSearch"
          @clear="onSearch"
        />
        <el-button type="primary" :icon="useRenderIcon(Search)" @click="onSearch">搜索</el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="resetSearch">重置</el-button>
      </div>
    </div>

    <!-- 分类筛选 -->
    <div v-if="categories.length" class="flex flex-wrap gap-2 mb-4">
      <el-tag
        v-for="cat in categories"
        :key="cat"
        :type="activeCategory === cat ? 'primary' : 'info'"
        :effect="activeCategory === cat ? 'dark' : 'plain'"
        class="cursor-pointer"
        @click="selectCategory(cat)"
      >{{ cat }}</el-tag>
    </div>

    <div v-loading="loading">
      <div v-if="!loading && dataList.length === 0" class="flex flex-col items-center justify-center py-16 text-(--el-text-color-placeholder)">
        <i class="i-ep:document" style="font-size:48px" />
        <p class="mt-2">暂无法律法规数据</p>
      </div>
      <div v-else class="grid grid-cols-1 gap-3">
        <div
          v-for="item in dataList"
          :key="item.id"
          class="flex items-start gap-4 p-4 bg-(--el-bg-color) border border-(--el-border-color-lighter) rounded-lg hover:border-(--el-color-primary) hover:shadow-sm transition-all cursor-pointer"
          @click="goDetail(item)"
        >
          <div class="flex-1 min-w-0">
            <div class="font-semibold text-(--el-text-color-primary) truncate">{{ item.title }}</div>
            <div class="text-sm text-(--el-text-color-secondary) mt-1 flex flex-wrap gap-4">
              <span v-if="item.category">分类：{{ item.category }}</span>
              <span v-if="item.level">级别：{{ item.level }}</span>
              <span v-if="item.issueOrg">发布：{{ item.issueOrg }}</span>
              <span v-if="item.effectDate">施行：{{ item.effectDate }}</span>
            </div>
            <div v-if="item.summary" class="text-sm text-(--el-text-color-regular) mt-1 truncate">{{ item.summary }}</div>
          </div>
          <el-button type="primary" plain size="small">查看详情</el-button>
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
    </div>
  </div>
</template>
