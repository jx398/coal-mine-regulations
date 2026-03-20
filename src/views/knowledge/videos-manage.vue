<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { message } from "@/utils/message";
import { getKbResourceList, deleteKbResource } from "@/api/knowledge";
import type { KbResourceItem } from "@/api/knowledge";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import Search from "~icons/ri/search-line";
import View from "~icons/ep/view";

defineOptions({ name: "KnowledgeVideosManage" });

const router = useRouter();

const TYPE = "videos" as const;
const TYPE_NAME = "视频";

const loading = ref(false);
const dataList = ref<KbResourceItem[]>([]);
const total = ref(0);
const selectedRows = ref<KbResourceItem[]>([]);
const searchForm = ref({ title: "", category: "", status: "" as number | "" });
const pagination = ref({ currentPage: 1, pageSize: 15, total: 0 });

const previewVisible = ref(false);
const previewRow = ref<KbResourceItem | null>(null);

const previewUrl = computed(() => {
  if (!previewRow.value?.fileUrl) return "";
  const url = previewRow.value.fileUrl;
  return url.startsWith("http") ? url : `http://localhost:5320${url}`;
});

async function onSearch() {
  loading.value = true;
  const params: Record<string, any> = {
    page: pagination.value.currentPage,
    pageSize: pagination.value.pageSize
  };
  if (searchForm.value.title) params.title = searchForm.value.title;
  if (searchForm.value.category) params.category = searchForm.value.category;
  if (searchForm.value.status !== "") params.status = searchForm.value.status;
  const res = await getKbResourceList(TYPE, params);
  if (res.code === 0 && res.data) {
    dataList.value = res.data.list ?? [];
    total.value = res.data.total ?? 0;
    pagination.value.total = total.value;
  }
  loading.value = false;
}
function resetSearch() {
  searchForm.value = { title: "", category: "", status: "" };
  pagination.value.currentPage = 1;
  onSearch();
}
function openAdd() {
  router.push(`/knowledge/resource/${TYPE}/new`);
}
function openEdit(row: KbResourceItem) {
  if (!row?.id) return;
  router.push(`/knowledge/resource/${TYPE}/edit/${row.id}`);
}
function openDetail(row: KbResourceItem) {
  if (!row?.id) return;
  router.push(`/knowledge/resource/${TYPE}/${row.id}`);
}
function openPreview(row: KbResourceItem) {
  if (!row?.fileUrl) {
    message("该视频未上传文件", { type: "warning" });
    return;
  }
  previewRow.value = row;
  previewVisible.value = true;
}
async function handleDelete(row: KbResourceItem) {
  const res = await deleteKbResource(TYPE, row.id!);
  if (res.code === 0) {
    message("删除成功", { type: "success" });
    onSearch();
  } else message(res.message ?? "删除失败", { type: "error" });
}
async function handleBatchDelete() {
  if (!selectedRows.value.length) return;
  for (const row of selectedRows.value) await deleteKbResource(TYPE, row.id!);
  message(`已删除 ${selectedRows.value.length} 条`, { type: "success" });
  selectedRows.value = [];
  onSearch();
}
function handleSelectionChange(rows: KbResourceItem[]) {
  selectedRows.value = rows;
}
function formatFileSize(size?: number) {
  if (!size) return "-";
  if (size < 1024) return size + " B";
  if (size < 1048576) return (size / 1024).toFixed(1) + " KB";
  return (size / 1048576).toFixed(1) + " MB";
}
onMounted(() => onSearch());
</script>

<template>
  <div class="main">
    <el-form
      :inline="true"
      :model="searchForm"
      class="search-form bg-bg_color w-full pl-8 pt-3 overflow-auto"
    >
      <el-form-item label="标题"
        ><el-input
          v-model="searchForm.title"
          placeholder="请输入标题"
          clearable
          class="w-52!"
          @keyup.enter="onSearch"
      /></el-form-item>
      <el-form-item label="分类"
        ><el-input
          v-model="searchForm.category"
          placeholder="请输入分类"
          clearable
          class="w-36!"
      /></el-form-item>
      <el-form-item label="状态">
        <el-select
          v-model="searchForm.status"
          placeholder="请选择"
          clearable
          class="w-28!"
        >
          <el-option :value="1" label="已发布" /><el-option
            :value="0"
            label="已下架"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          :loading="loading"
          @click="onSearch"
          >搜索</el-button
        >
        <el-button :icon="useRenderIcon(Refresh)" @click="resetSearch"
          >重置</el-button
        >
      </el-form-item>
    </el-form>
    <div class="mx-4 mt-3">
      <div class="flex-bc mb-3">
        <div class="flex items-center gap-2">
          <span class="text-base font-semibold">{{ TYPE_NAME }}管理</span
          ><el-tag v-if="total > 0" type="info" size="small"
            >共 {{ total }} 条</el-tag
          >
        </div>
        <div class="flex gap-2">
          <el-button
            v-if="selectedRows.length > 0"
            type="danger"
            plain
            :icon="useRenderIcon(Delete)"
            @click="handleBatchDelete"
            >批量删除({{ selectedRows.length }})</el-button
          >
          <el-button
            type="primary"
            :icon="useRenderIcon(AddFill)"
            @click="openAdd"
            >新增{{ TYPE_NAME }}</el-button
          >
        </div>
      </div>
      <el-table
        v-loading="loading"
        :data="dataList"
        border
        stripe
        row-key="id"
        style="width: 100%"
        @selection-change="handleSelectionChange"
      >
        <template #empty
          ><el-empty :description="`暂无${TYPE_NAME}数据`"
        /></template>
        <el-table-column type="selection" width="48" align="center" />
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column
          prop="title"
          label="标题"
          min-width="200"
          show-overflow-tooltip
        >
          <template #default="{ row }"
            ><span
              class="text-(--el-color-primary) cursor-pointer hover:underline"
              @click="openDetail(row)"
              >{{ row.title }}</span
            ></template
          >
        </el-table-column>
        <el-table-column
          prop="author"
          label="作者"
          width="100"
          show-overflow-tooltip
        />
        <el-table-column prop="category" label="分类" width="100" />
        <el-table-column label="文件" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <div v-if="row.fileUrl" class="flex items-center gap-1">
              <span
                class="text-(--el-color-primary) cursor-pointer hover:underline truncate"
                :title="row.fileName"
                @click="openDetail(row)"
                >{{ row.fileName || "点击预览" }}</span
              >
            </div>
            <el-tag v-else type="info" size="small" effect="plain"
              >未上传</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="大小" width="90" align="center"
          ><template #default="{ row }">{{
            formatFileSize(row.fileSize)
          }}</template></el-table-column
        >
        <el-table-column prop="sort" label="排序" width="70" align="center" />
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }"
            ><el-tag
              :type="row.status === 1 ? 'success' : 'info'"
              size="small"
              >{{ row.status === 1 ? "已发布" : "已下架" }}</el-tag
            ></template
          >
        </el-table-column>
        <el-table-column label="操作" width="180" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              :icon="useRenderIcon(View)"
              @click="openPreview(row)"
              >预览</el-button
            >
            <el-button link type="primary" @click="openDetail(row)"
              >详情</el-button
            >
            <el-button
              link
              type="primary"
              :icon="useRenderIcon(EditPen)"
              @click="openEdit(row)"
              >修改</el-button
            >
            <el-popconfirm
              :title="`确认删除「${row.title}」？`"
              @confirm="handleDelete(row)"
              ><template #reference
                ><el-button link type="danger" :icon="useRenderIcon(Delete)"
                  >删除</el-button
                ></template
              ></el-popconfirm
            >
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-if="total > 0"
        v-model:current-page="pagination.currentPage"
        v-model:page-size="pagination.pageSize"
        :total="total"
        :page-sizes="[15, 30, 50]"
        layout="total, sizes, prev, pager, next, jumper"
        class="mt-4 justify-end"
        @size-change="
          val => {
            pagination.pageSize = val;
            pagination.currentPage = 1;
            onSearch();
          }
        "
        @current-change="
          val => {
            pagination.currentPage = val;
            onSearch();
          }
        "
      />
    </div>
    <el-dialog
      v-model="previewVisible"
      :title="previewRow?.title || '视频预览'"
      width="70%"
      top="5vh"
      draggable
      :close-on-click-modal="false"
    >
      <div v-if="previewUrl" class="w-full">
        <video
          :src="previewUrl"
          controls
          style="
            width: 100%;
            max-height: 70vh;
            background: #000;
            border-radius: 4px;
          "
        >
          您的浏览器不支持视频播放
        </video>
      </div>
      <div v-else class="py-10 text-center text-(--el-text-color-secondary)">
        该记录暂无可预览的视频文件
      </div>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>
