<script setup lang="ts">
import { ref, onMounted, computed, h } from "vue";
import { useRouter } from "vue-router";
import { message } from "@/utils/message";
import { getKbResourceList, deleteKbResource } from "@/api/knowledge";
import { getKbCategories } from "@/api/kb-categories";
import type { KbResourceItem } from "@/api/knowledge";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import Search from "~icons/ri/search-line";
import View from "~icons/ep/view";

defineOptions({ name: "KnowledgeAudiosManage" });

const router = useRouter();
const TYPE = "audios" as const;
const TYPE_NAME = "音频";

const tableRef = ref();
const formRef = ref();
const loading = ref(false);
const dataList = ref<KbResourceItem[]>([]);
const total = ref(0);
const selectedNum = ref(0);
const searchForm = ref({ title: "", category: "", status: "" as number | "" });
const pagination = ref({ currentPage: 1, pageSize: 15, total: 0 });
const categories = ref<string[]>([]);
const previewVisible = ref(false);
const previewRow = ref<KbResourceItem | null>(null);

const previewUrl = computed(() => {
  if (!previewRow.value?.fileUrl) return "";
  const url = previewRow.value.fileUrl;
  return url.startsWith("http") ? url : `http://localhost:5320${url}`;
});

function formatFileSize(size?: number) {
  if (!size) return "-";
  if (size < 1024) return size + " B";
  if (size < 1048576) return (size / 1024).toFixed(1) + " KB";
  return (size / 1048576).toFixed(1) + " MB";
}

const columns: TableColumnList = [
  { type: "selection", width: 48, reserveSelection: true, fixed: "left" },
  { type: "index", label: "序号", width: 60, align: "center" },
  {
    label: "标题", prop: "title", minWidth: 200, showOverflowTooltip: true,
    cellRenderer: ({ row }) =>
      h("span", { class: "text-(--el-color-primary) cursor-pointer hover:underline", onClick: () => openDetail(row) }, row.title)
  },
  { label: "作者", prop: "author", width: 100, showOverflowTooltip: true },
  { label: "分类", prop: "category", width: 100 },
  {
    label: "文件", minWidth: 180, showOverflowTooltip: true,
    cellRenderer: ({ row }) => row.fileUrl
      ? h("span", { class: "text-(--el-color-primary) cursor-pointer hover:underline truncate", title: row.fileName, onClick: () => openDetail(row) }, row.fileName || "点击预览")
      : h("el-tag", { type: "info", size: "small", effect: "plain" }, () => "未上传")
  },
  { label: "大小", width: 90, align: "center", cellRenderer: ({ row }) => formatFileSize(row.fileSize) },
  { label: "排序", prop: "sort", width: 70, align: "center" },
  {
    label: "状态", width: 80, align: "center",
    cellRenderer: ({ row }) => h("el-tag", { type: row.status === 1 ? "success" : "info", size: "small" }, () => row.status === 1 ? "已发布" : "已下架")
  },
  { label: "操作", fixed: "right", width: 200, slot: "operation" }
];

async function loadCategories() {
  const res = await getKbCategories(TYPE);
  if (res.code === 0 && res.data) categories.value = res.data.map((c: any) => c.name);
}
async function onSearch() {
  loading.value = true;
  const params: Record<string, any> = { page: pagination.value.currentPage, pageSize: pagination.value.pageSize };
  if (searchForm.value.title) params.title = searchForm.value.title;
  if (searchForm.value.category) params.category = searchForm.value.category;
  if (searchForm.value.status !== "") params.status = searchForm.value.status;
  const res = await getKbResourceList(TYPE, params);
  if (res.code === 0 && res.data) { dataList.value = res.data.list ?? []; total.value = res.data.total ?? 0; pagination.value.total = total.value; }
  loading.value = false;
}
function resetSearch() { searchForm.value = { title: "", category: "", status: "" }; pagination.value.currentPage = 1; onSearch(); }
function openAdd() { router.push(`/knowledge/resource/${TYPE}/new`); }
function openEdit(row: KbResourceItem) { if (row?.id) router.push(`/knowledge/resource/${TYPE}/edit/${row.id}`); }
function openDetail(row: KbResourceItem) { if (row?.id) router.push(`/knowledge/resource/${TYPE}/${row.id}`); }
function openPreview(row: KbResourceItem) {
  if (!row?.fileUrl) { message("该音频未上传文件", { type: "warning" }); return; }
  previewRow.value = row; previewVisible.value = true;
}
async function handleDelete(row: KbResourceItem) {
  const res = await deleteKbResource(TYPE, row.id!);
  if (res.code === 0) { message("删除成功", { type: "success" }); onSearch(); }
  else message(res.message ?? "删除失败", { type: "error" });
}
function handleSelectionChange(rows: KbResourceItem[]) { selectedNum.value = rows.length; }
function onSelectionCancel() { tableRef.value?.getTableRef()?.clearSelection(); selectedNum.value = 0; }
function handleSizeChange(val: number) { pagination.value.pageSize = val; pagination.value.currentPage = 1; onSearch(); }
function handleCurrentChange(val: number) { pagination.value.currentPage = val; onSearch(); }

onMounted(() => { loadCategories(); onSearch(); });
</script>

<template>
  <div class="main">
    <el-form ref="formRef" :inline="true" :model="searchForm" class="search-form bg-bg_color w-full pl-8 pt-3 overflow-auto">
      <el-form-item label="标题">
        <el-input v-model="searchForm.title" placeholder="请输入标题" clearable class="w-52!" @keyup.enter="onSearch" />
      </el-form-item>
      <el-form-item label="分类">
        <el-select v-model="searchForm.category" placeholder="请选择分类" clearable class="w-36!">
          <el-option v-for="cat in categories" :key="cat" :label="cat" :value="cat" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="searchForm.status" placeholder="请选择" clearable class="w-28!">
          <el-option :value="1" label="已发布" /><el-option :value="0" label="已下架" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="useRenderIcon(Search)" :loading="loading" @click="onSearch">搜索</el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="resetSearch">重置</el-button>
      </el-form-item>
    </el-form>

    <PureTableBar :title="`${TYPE_NAME}管理`" :columns="columns" @refresh="onSearch">
      <template #buttons>
        <el-button type="primary" :icon="useRenderIcon(AddFill)" @click="openAdd">新增{{ TYPE_NAME }}</el-button>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <div v-if="selectedNum > 0" v-motion-fade class="bg-(--el-fill-color-light) w-full h-11.5 mb-2 pl-4 flex items-center">
          <div class="flex-auto">
            <span class="text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]">已选 {{ selectedNum }} 项</span>
            <el-button type="primary" text @click="onSelectionCancel">取消选择</el-button>
          </div>
        </div>
        <pure-table
          ref="tableRef" row-key="id" adaptive :adaptiveConfig="{ offsetBottom: 108 }"
          align-whole="center" table-layout="auto" :loading="loading" :size="size"
          :data="dataList" :columns="dynamicColumns" :pagination="{ ...pagination, size }"
          :header-cell-style="{ background: 'var(--el-fill-color-light)', color: 'var(--el-text-color-primary)' }"
          @selection-change="handleSelectionChange"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #operation="{ row }">
            <el-button class="reset-margin" link type="primary" :size="size" :icon="useRenderIcon(View)" @click="openPreview(row)">预览</el-button>
            <el-button class="reset-margin" link type="primary" :size="size" @click="openDetail(row)">详情</el-button>
            <el-button class="reset-margin" link type="primary" :size="size" :icon="useRenderIcon(EditPen)" @click="openEdit(row)">修改</el-button>
            <el-popconfirm :title="`确认删除「${row.title}」？`" @confirm="handleDelete(row)">
              <template #reference><el-button class="reset-margin" link type="danger" :size="size" :icon="useRenderIcon(Delete)">删除</el-button></template>
            </el-popconfirm>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <el-dialog v-model="previewVisible" :title="previewRow?.title || '音频预览'" width="480px" top="15vh" draggable :close-on-click-modal="false">
      <div v-if="previewUrl" class="flex flex-col items-center gap-4 py-6">
        <i class="i-ri:music-line text-5xl text-(--el-color-primary-light-3)" />
        <audio :src="previewUrl" controls style="width:100%" />
      </div>
      <div v-else class="py-10 text-center text-(--el-text-color-secondary)">该记录暂无可预览的音频文件</div>
      <template #footer><el-button @click="previewVisible = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.search-form { :deep(.el-form-item) { margin-bottom: 12px; } }
</style>
