<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getKbResourceList } from "@/api/knowledge";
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
const pagination = ref({ currentPage: 1, pageSize: 15 });

async function onSearch() {
  loading.value = true;
  const params: Record<string, any> = { page: pagination.value.currentPage, pageSize: pagination.value.pageSize, status: 1 };
  if (searchTitle.value) params.title = searchTitle.value;
  const res = await getKbResourceList(cfg.value.type, params);
  if (res.code === 0 && res.data) { dataList.value = res.data.list ?? []; total.value = res.data.total ?? 0; }
  loading.value = false;
}

onMounted(() => onSearch());

function openFile(item: KbResourceItem) {
  router.push(`/knowledge/resource/${cfg.value.type}/${item.id}`);
}
</script>

<template>
  <div class="p-4">
    <div class="flex-bc mb-4">
      <h2 class="text-lg font-bold m-0">{{ cfg.typeName }}</h2>
      <div class="flex gap-2">
        <el-input v-model="searchTitle" placeholder="搜索标题…" clearable style="width:220px" @keyup.enter="onSearch" @clear="onSearch" />
        <el-button type="primary" :icon="useRenderIcon(Search)" @click="onSearch">搜索</el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="searchTitle=''; onSearch()">重置</el-button>
      </div>
    </div>
    <div v-loading="loading">
      <div v-if="!loading && dataList.length === 0" class="flex flex-col items-center justify-center py-16 text-(--el-text-color-placeholder)">
        <i class="i-ep:document" style="font-size:48px" />
        <p class="mt-2">暂无{{ cfg.typeName }}资源</p>
      </div>
      <div v-else class="grid grid-cols-1 gap-3">
        <div
          v-for="item in dataList" :key="item.id"
          class="flex items-center gap-4 p-4 bg-(--el-bg-color) border border-(--el-border-color-lighter) rounded-lg hover:border-(--el-color-primary) hover:shadow-sm transition-all cursor-pointer"
          @click="openFile(item)"
        >
          <div class="flex-1 min-w-0">
            <div class="font-semibold text-(--el-text-color-primary) truncate">{{ item.title }}</div>
            <div class="text-sm text-(--el-text-color-secondary) mt-1 flex gap-4">
              <span v-if="item.author">作者：{{ item.author }}</span>
              <span v-if="item.category">分类：{{ item.category }}</span>
              <span v-if="item.fileName">文件：{{ item.fileName }}</span>
            </div>
            <div v-if="item.description" class="text-sm text-(--el-text-color-regular) mt-1 truncate">{{ item.description }}</div>
          </div>
          <el-button v-if="item.fileUrl" type="primary" plain size="small">查看/下载</el-button>
          <span v-else class="text-sm text-(--el-text-color-placeholder)">暂无文件</span>
        </div>
      </div>
      <el-pagination v-if="total > pagination.pageSize" v-model:current-page="pagination.currentPage"
        v-model:page-size="pagination.pageSize" :total="total" :page-sizes="[15,30]" layout="total, prev, pager, next"
        class="mt-4 justify-end"
        @size-change="val => { pagination.pageSize = val; pagination.currentPage = 1; onSearch(); }"
        @current-change="val => { pagination.currentPage = val; onSearch(); }" />
    </div>
  </div>
</template>
