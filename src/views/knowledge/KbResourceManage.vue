<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRoute } from "vue-router";
import { message } from "@/utils/message";
defineOptions({ name: "KbResourceManage" });
import { getKbResourceList, addKbResource, updateKbResource, deleteKbResource } from "@/api/knowledge";
import type { KbResourceType, KbResourceItem } from "@/api/knowledge";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import Search from "~icons/ri/search-line";
import Upload from "~icons/ep/upload";
import View from "~icons/ep/view";

// Props（当作子组件使用时传入）
const props = withDefaults(defineProps<{
  type?: KbResourceType;
  typeName?: string;
  acceptTypes?: string;
  showDuration?: boolean;
}>(), {
  type: undefined,
  typeName: undefined,
  acceptTypes: undefined,
  showDuration: false
});

// 路由（当作页面使用时从 path 推断）
const route = useRoute();

type KbConfig = { type: KbResourceType; typeName: string; acceptTypes: string; showDuration: boolean };
const PATH_CONFIG: Record<string, KbConfig> = {
  books:      { type: 'books',      typeName: '书籍',  acceptTypes: '.pdf,.doc,.docx,.epub',            showDuration: false },
  courseware: { type: 'courseware', typeName: '课件',  acceptTypes: '.pdf,.ppt,.pptx,.doc,.docx',        showDuration: false },
  videos:     { type: 'videos',     typeName: '视频',  acceptTypes: '.mp4,.avi,.mov,.mkv,.webm',          showDuration: true  },
  audios:     { type: 'audios',     typeName: '音频',  acceptTypes: '.mp3,.wav,.flac,.aac,.m4a',          showDuration: true  },
};

function detectKey(): string {
  const path = route.path || '';
  for (const k of Object.keys(PATH_CONFIG)) {
    if (path.includes(k)) return k;
  }
  return 'books';
}

const cfg = computed<KbConfig>(() => {
  if (props.type) {
    return {
      type: props.type,
      typeName: props.typeName || PATH_CONFIG[props.type]?.typeName || '资源',
      acceptTypes: props.acceptTypes || PATH_CONFIG[props.type]?.acceptTypes || '*',
      showDuration: props.showDuration || PATH_CONFIG[props.type]?.showDuration || false,
    };
  }
  return PATH_CONFIG[detectKey()] || PATH_CONFIG['books'];
});

const loading = ref(false);
const dataList = ref<KbResourceItem[]>([]);
const total = ref(0);
const dialogVisible = ref(false);
const detailVisible = ref(false);
const detailRow = ref<KbResourceItem | null>(null);
const dialogTitle = ref("");
const editingRow = ref<KbResourceItem | null>(null);
const formRef = ref();
const uploading = ref(false);
const coverUploading = ref(false);
const selectedRows = ref<KbResourceItem[]>([]);

const searchForm = ref({ title: '', category: '', status: '' as number | '' });
const pagination = ref({ currentPage: 1, pageSize: 15, total: 0 });
const formData = ref<KbResourceItem>({
  title: '', author: '', category: '', description: '',
  fileUrl: '', fileName: '', fileSize: 0, duration: 0,
  coverUrl: '', sort: 0, status: 1
});
const rules = { title: [{ required: true, message: '请输入标题', trigger: 'blur' }] };

const uploadUrl = computed(() =>
  ['videos', 'audios'].includes(cfg.value.type)
    ? 'http://localhost:5320/upload/resource'
    : 'http://localhost:5320/upload/attach'
);

async function onSearch() {
  loading.value = true;
  const params: Record<string, any> = { page: pagination.value.currentPage, pageSize: pagination.value.pageSize };
  if (searchForm.value.title) params.title = searchForm.value.title;
  if (searchForm.value.category) params.category = searchForm.value.category;
  if (searchForm.value.status !== '') params.status = searchForm.value.status;
  const res = await getKbResourceList(cfg.value.type, params);
  if (res.code === 0 && res.data) {
    dataList.value = res.data.list ?? [];
    total.value = res.data.total ?? 0;
    pagination.value.total = total.value;
  }
  loading.value = false;
}

function resetSearch() {
  searchForm.value = { title: '', category: '', status: '' };
  pagination.value.currentPage = 1;
  onSearch();
}

function openAdd() {
  dialogTitle.value = `新增${cfg.value.typeName}`;
  editingRow.value = null;
  formData.value = { title: '', author: '', category: '', description: '', fileUrl: '', fileName: '', fileSize: 0, duration: 0, coverUrl: '', sort: 0, status: 1 };
  dialogVisible.value = true;
}

function openEdit(row: KbResourceItem) {
  dialogTitle.value = `修改${cfg.value.typeName}`;
  editingRow.value = row;
  formData.value = { ...row };
  dialogVisible.value = true;
}

function openDetail(row: KbResourceItem) {
  detailRow.value = row;
  detailVisible.value = true;
}

async function handleSubmit() {
  await formRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    const res = editingRow.value?.id
      ? await updateKbResource(cfg.value.type, editingRow.value.id, formData.value)
      : await addKbResource(cfg.value.type, formData.value);
    if (res.code === 0) {
      message(editingRow.value?.id ? '修改成功' : '新增成功', { type: 'success' });
      dialogVisible.value = false;
      onSearch();
    } else message(res.message ?? '操作失败', { type: 'error' });
  });
}

async function handleDelete(row: KbResourceItem) {
  const res = await deleteKbResource(cfg.value.type, row.id!);
  if (res.code === 0) { message('删除成功', { type: 'success' }); onSearch(); }
  else message(res.message ?? '删除失败', { type: 'error' });
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return;
  for (const row of selectedRows.value) await deleteKbResource(cfg.value.type, row.id!);
  message(`已删除 ${selectedRows.value.length} 条`, { type: 'success' });
  selectedRows.value = [];
  onSearch();
}

function handleSelectionChange(rows: KbResourceItem[]) { selectedRows.value = rows; }

function handleFileUploadSuccess(response: any, file: any) {
  if (response.code === 0) {
    formData.value.fileUrl = response.data.url;
    formData.value.fileName = file.name;
    formData.value.fileSize = response.data.size ?? file.size;
    message('文件上传成功', { type: 'success' });
  } else message(response.message ?? '上传失败', { type: 'error' });
  uploading.value = false;
}

function handleCoverUploadSuccess(response: any) {
  if (response.code === 0) { formData.value.coverUrl = response.data.url; message('封面上传成功', { type: 'success' }); }
  else message(response.message ?? '上传失败', { type: 'error' });
  coverUploading.value = false;
}

function formatFileSize(size?: number) {
  if (!size) return '-';
  if (size < 1024) return size + ' B';
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB';
  return (size / 1024 / 1024).toFixed(1) + ' MB';
}

function getFileIcon(t: string) {
  const map: Record<string, string> = {
    books: 'i-ri:file-pdf-2-line', courseware: 'i-ri:slideshow-2-line',
    videos: 'i-ri:video-line', audios: 'i-ri:headphone-line'
  };
  return map[t] || 'i-ep:document';
}

onMounted(() => onSearch());
</script>

<template>
  <div class="main">
    <el-form :inline="true" :model="searchForm" class="search-form bg-bg_color w-full pl-8 pt-3 overflow-auto">
      <el-form-item label="标题">
        <el-input v-model="searchForm.title" placeholder="请输入标题" clearable class="w-52!" @keyup.enter="onSearch" />
      </el-form-item>
      <el-form-item label="分类">
        <el-input v-model="searchForm.category" placeholder="请输入分类" clearable class="w-36!" />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="searchForm.status" placeholder="请选择" clearable class="w-28!">
          <el-option :value="1" label="已发布" />
          <el-option :value="0" label="已下架" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :icon="useRenderIcon(Search)" :loading="loading" @click="onSearch">搜索</el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="resetSearch">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="mx-4 mt-3">
      <div class="flex-bc mb-3">
        <div class="flex items-center gap-2">
          <span class="text-base font-semibold">{{ cfg.typeName }}管理</span>
          <el-tag v-if="total > 0" type="info" size="small">共 {{ total }} 条</el-tag>
        </div>
        <div class="flex gap-2">
          <el-button v-if="selectedRows.length > 0" type="danger" plain :icon="useRenderIcon(Delete)" @click="handleBatchDelete">
            批量删除({{ selectedRows.length }})
          </el-button>
          <el-button type="primary" :icon="useRenderIcon(AddFill)" @click="openAdd">新增{{ cfg.typeName }}</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="dataList" border stripe row-key="id" style="width:100%"
        :header-cell-style="{ background: 'var(--el-fill-color-light)', color: 'var(--el-text-color-primary)' }"
        @selection-change="handleSelectionChange">
        <template #empty>
          <el-empty :description="`暂无${cfg.typeName}数据，点击右上角「新增」添加`" />
        </template>
        <el-table-column type="selection" width="48" align="center" />
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column label="封面" width="64" align="center">
          <template #default="{ row }">
            <el-image v-if="row.coverUrl" :src="'http://localhost:5320' + row.coverUrl"
              style="width:40px;height:40px;border-radius:4px" fit="cover"
              :preview-src-list="['http://localhost:5320' + row.coverUrl]" preview-teleported />
            <div v-else class="flex-c" style="width:40px;height:40px;background:var(--el-fill-color);border-radius:4px">
              <i :class="getFileIcon(cfg.type)" style="font-size:18px;color:var(--el-text-color-placeholder)" />
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-(--el-color-primary) cursor-pointer hover:underline" @click="openDetail(row)">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="author" label="作者" width="100" show-overflow-tooltip />
        <el-table-column prop="category" label="分类" width="100" />
        <el-table-column label="文件" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">
            <a v-if="row.fileUrl" :href="'http://localhost:5320' + row.fileUrl" target="_blank"
              class="text-(--el-color-primary) hover:underline">{{ row.fileName || '点击查看' }}</a>
            <span v-else class="text-(--el-text-color-placeholder)">未上传</span>
          </template>
        </el-table-column>
        <el-table-column label="大小" width="90" align="center">
          <template #default="{ row }">{{ formatFileSize(row.fileSize) }}</template>
        </el-table-column>
        <el-table-column v-if="cfg.showDuration" prop="duration" label="时长(秒)" width="90" align="center" />
        <el-table-column prop="sort" label="排序" width="70" align="center" />
        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" size="small">{{ row.status === 1 ? '已发布' : '已下架' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :icon="useRenderIcon(View)" @click="openDetail(row)">查看</el-button>
            <el-button link type="primary" :icon="useRenderIcon(EditPen)" @click="openEdit(row)">修改</el-button>
            <el-popconfirm :title="`确认删除「${row.title}」？`" @confirm="handleDelete(row)">
              <template #reference><el-button link type="danger" :icon="useRenderIcon(Delete)">删除</el-button></template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination v-if="total > 0" v-model:current-page="pagination.currentPage" v-model:page-size="pagination.pageSize"
        :total="total" :page-sizes="[15,30,50]" layout="total, sizes, prev, pager, next, jumper" class="mt-4 justify-end"
        @size-change="val => { pagination.pageSize = val; pagination.currentPage = 1; onSearch(); }"
        @current-change="val => { pagination.currentPage = val; onSearch(); }" />
    </div>

    <!-- 新增/修改对话框 -->
    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="580px" draggable :close-on-click-modal="false">
      <el-form ref="formRef" :model="formData" :rules="rules" label-width="80px">
        <el-form-item label="标题" prop="title"><el-input v-model="formData.title" clearable placeholder="请输入标题" /></el-form-item>
        <el-form-item label="作者"><el-input v-model="formData.author" clearable placeholder="请输入作者/出版方" /></el-form-item>
        <el-form-item label="分类"><el-input v-model="formData.category" clearable placeholder="请输入分类" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="formData.description" type="textarea" :rows="3" placeholder="请输入简介描述" /></el-form-item>
        <el-form-item label="上传文件">
          <div class="flex items-center gap-3 flex-wrap">
            <el-upload :action="uploadUrl" :show-file-list="false" :accept="cfg.acceptTypes"
              :on-success="handleFileUploadSuccess" :on-progress="() => uploading = true">
              <el-button :icon="useRenderIcon(Upload)" :loading="uploading">选择文件</el-button>
            </el-upload>
            <span v-if="formData.fileName" class="text-sm text-(--el-text-color-secondary)">{{ formData.fileName }} ({{ formatFileSize(formData.fileSize) }})</span>
            <span v-else class="text-sm text-(--el-text-color-placeholder)">未选择文件</span>
          </div>
        </el-form-item>
        <el-form-item label="封面图">
          <div class="flex items-center gap-3">
            <el-upload action="http://localhost:5320/upload/attach" :show-file-list="false" accept=".jpg,.jpeg,.png,.webp"
              :on-success="handleCoverUploadSuccess" :on-progress="() => coverUploading = true">
              <el-button :icon="useRenderIcon(Upload)" :loading="coverUploading" plain>上传封面</el-button>
            </el-upload>
            <el-image v-if="formData.coverUrl" :src="'http://localhost:5320' + formData.coverUrl"
              style="width:60px;height:60px;border-radius:4px" fit="cover" />
          </div>
        </el-form-item>
        <el-form-item v-if="cfg.showDuration" label="时长(秒)"><el-input-number v-model="formData.duration" :min="0" /></el-form-item>
        <el-form-item label="排序"><el-input-number v-model="formData.sort" :min="0" :max="999" /></el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="formData.status">
            <el-radio :value="1">已发布</el-radio>
            <el-radio :value="0">已下架</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- 详情对话框 -->
    <el-dialog v-model="detailVisible" :title="detailRow?.title" width="560px" draggable>
      <el-descriptions v-if="detailRow" :column="2" border>
        <el-descriptions-item label="作者">{{ detailRow.author || '-' }}</el-descriptions-item>
        <el-descriptions-item label="分类">{{ detailRow.category || '-' }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="detailRow.status === 1 ? 'success' : 'info'" size="small">{{ detailRow.status === 1 ? '已发布' : '已下架' }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="文件大小">{{ formatFileSize(detailRow.fileSize) }}</el-descriptions-item>
        <el-descriptions-item v-if="cfg.showDuration" label="时长">{{ detailRow.duration ? detailRow.duration + ' 秒' : '-' }}</el-descriptions-item>
        <el-descriptions-item label="文件" :span="2">
          <a v-if="detailRow.fileUrl" :href="'http://localhost:5320' + detailRow.fileUrl" target="_blank"
            class="text-(--el-color-primary) hover:underline">{{ detailRow.fileName || '点击下载/查看' }}</a>
          <span v-else>未上传</span>
        </el-descriptions-item>
        <el-descriptions-item v-if="detailRow.description" label="描述" :span="2">{{ detailRow.description }}</el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button type="primary" :icon="useRenderIcon(EditPen)" @click="() => { detailVisible = false; openEdit(detailRow!) }">编辑</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.search-form { :deep(.el-form-item) { margin-bottom: 12px; } }
</style>
