<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { http } from "@/utils/http";
import { message } from "@/utils/message";
import { transformI18n } from "@/plugins/i18n";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";

// 静态路由模块
import chatai from "@/router/modules/chatai";
import vueflow from "@/router/modules/vueflow";
import ganttastic from "@/router/modules/ganttastic";
import components from "@/router/modules/components";
import able from "@/router/modules/able";
import table from "@/router/modules/table";
import form from "@/router/modules/form";
import list from "@/router/modules/list";
import result from "@/router/modules/result";
import error from "@/router/modules/error";
import nested from "@/router/modules/nested";
import codemirror from "@/router/modules/codemirror";
import markdown from "@/router/modules/markdown";
import editor from "@/router/modules/editor";
import flowchart from "@/router/modules/flowchart";
import formdesign from "@/router/modules/formdesign";
import board from "@/router/modules/board";
import ppt from "@/router/modules/ppt";
import mind from "@/router/modules/mind";
import guide from "@/router/modules/guide";
import menuoverflow from "@/router/modules/menuoverflow";
import about from "@/router/modules/about";

defineOptions({ name: "AsyncRoutesMenu" });

const STATIC_MODULES = [
  chatai, vueflow, ganttastic, components, able, table, form, list,
  result, error, nested, codemirror, markdown, editor, flowchart,
  formdesign, board, ppt, mind, guide, menuoverflow, about
];

// 从静态路由模块提取扁平菜单列表
function flattenStaticRoutes(routes: any[], parentPath = ''): any[] {
  const result: any[] = [];
  for (const r of routes) {
    if (!r.path) continue;
    const fullPath = r.path.startsWith('/') ? r.path : parentPath + '/' + r.path;
    if (r.meta?.title || r.name) {
      result.push({
        id: 'static_' + fullPath,
        path: fullPath,
        name: String(r.name || ''),
        title: r.meta?.title || r.name || fullPath,
        icon: r.meta?.icon || '',
        rank: r.meta?.rank,
        component: '(静态路由)',
        showLink: r.meta?.showLink !== false,
        _source: 'static'
      });
    }
    if (r.children?.length) {
      result.push(...flattenStaticRoutes(r.children, fullPath));
    }
  }
  return result;
}

const ALL_STATIC = STATIC_MODULES.flatMap(m => flattenStaticRoutes([m]));
console.log('[menu] static routes:', ALL_STATIC.length, ALL_STATIC.map(r => r.path).slice(0, 5));

const loading = ref(true);
const dynamicList = ref<any[]>([]);
const searchText = ref("");
const tableRef = ref();

const mergedList = computed(() => {
  const dynamicPaths = new Set(dynamicList.value.map((r: any) => r.path));
  const statics = ALL_STATIC.filter(r => !dynamicPaths.has(r.path));
  const dynamic = dynamicList.value.map((r: any) => ({ ...r, _source: 'dynamic' }));
  const all = [...dynamic, ...statics].sort((a, b) => (Number(a.rank) || 9999) - (Number(b.rank) || 9999));
  if (!searchText.value) return all;
  const kw = searchText.value.toLowerCase();
  return all.filter(r =>
    transformI18n(r.title)?.toLowerCase().includes(kw) ||
    r.path?.toLowerCase().includes(kw) ||
    String(r.name).toLowerCase().includes(kw)
  );
});

async function loadData() {
  loading.value = true;
  try {
    const { code, data } = await http.request("post", "/async-routes/list");
    if (code === 0) dynamicList.value = data || [];
  } catch {
    message("加载失败", { type: "error" });
  } finally {
    setTimeout(() => { loading.value = false; }, 300);
  }
}

async function handleToggleVisibility(row: any) {
  const prev = row.showLink;
  try {
    const { code, message: msg } = await http.request("post", "/async-routes/update-visibility", {
      data: { path: row.path, showLink: row.showLink }
    });
    if (code === 0) {
      message(`已${row.showLink ? '显示' : '隐藏'}菜单「${transformI18n(row.title)}」`, { type: "success" });
      setTimeout(() => window.location.reload(), 1000);
    } else {
      message(msg || "操作失败", { type: "error" });
      row.showLink = prev;
    }
  } catch {
    message("操作失败", { type: "error" });
    row.showLink = prev;
  }
}

function onFullscreen() { tableRef.value?.setAdaptive(); }
onMounted(() => loadData());
</script>

<template>
  <div class="main">
    <PureTableBar
      title="菜单管理（动态+静态）"
      :columns="[]"
      :tableRef="tableRef?.getTableRef()"
      @refresh="loadData"
      @fullscreen="onFullscreen"
    >
      <template #buttons>
        <div class="flex items-center gap-3 mb-2">
          <el-input v-model="searchText" placeholder="搜索菜单名称/路径…" clearable style="width:260px" />
          <span class="text-sm text-(--el-text-color-secondary)">
            <el-tag type="success" size="small">动态</el-tag> 可切换显示/隐藏 ｜
            <el-tag type="info" size="small">静态</el-tag> 只读
          </span>
        </div>
      </template>
      <template v-slot="{ size }">
        <el-table
          ref="tableRef"
          v-loading="loading"
          :data="mergedList"
          :size="size"
          border
          stripe
          style="width:100%"
          :header-cell-style="{ background: 'var(--el-fill-color-light)', color: 'var(--el-text-color-primary)' }"
          :row-style="({ row }: any) => row._source === 'static' ? { background: 'var(--el-fill-color-lighter)' } : {}"
        >
          <el-table-column label="菜单名称" prop="title" min-width="200" align="left">
            <template #default="{ row }">
              <div class="flex items-center gap-1">
                <i v-if="row.icon" :class="useRenderIcon(row.icon)" class="text-base" />
                <span>{{ transformI18n(row.title) }}</span>
                <el-tag v-if="row._source === 'dynamic'" type="success" size="small">动态</el-tag>
                <el-tag v-else type="info" size="small">静态</el-tag>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="路由路径" prop="path" min-width="220" show-overflow-tooltip />
          <el-table-column label="组件路径" prop="component" min-width="180" show-overflow-tooltip />
          <el-table-column label="路由名称" prop="name" min-width="160" show-overflow-tooltip />
          <el-table-column label="排序" prop="rank" width="70" align="center" />
          <el-table-column label="显示状态" width="140" align="center">
            <template #default="{ row }">
              <el-switch
                v-model="row.showLink"
                active-text="显示"
                inactive-text="隐藏"
                inline-prompt
                :disabled="row._source === 'static'"
                @change="row._source === 'dynamic' && handleToggleVisibility(row)"
              />
            </template>
          </el-table-column>
        </el-table>
        <div class="mt-3 text-sm text-(--el-text-color-secondary) text-right">
          共 {{ mergedList.length }} 条（动态: {{ dynamicList.length }}，静态: {{ mergedList.length - dynamicList.length }}）
        </div>
      </template>
    </PureTableBar>
  </div>
</template>

<style lang="scss" scoped>
.main { padding: 20px; }
</style>
