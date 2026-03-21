<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { message } from "@/utils/message";
import { getKbCategories, addKbCategory, updateKbCategory, deleteKbCategory } from "@/api/kb-categories";
import type { KbCategoryItem } from "@/api/kb-categories";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";

defineOptions({ name: "RegulationCategory" });

const TYPE_TABS = [
  { key: 'regulations', label: '法律法规' },
  { key: 'books',       label: '书籍' },
  { key: 'courseware',  label: '课件' },
  { key: 'videos',      label: '视频' },
  { key: 'audios',      label: '音频' },
];

const activeType = ref('regulations');
const loading = ref(false);
const list = ref<KbCategoryItem[]>([]);
const dialogVisible = ref(false);
const dialogTitle = ref('新增分类');
const editingRow = ref<KbCategoryItem | null>(null);
const formRef = ref();
const formData = ref({ name: '', sort: 0, remark: '' });

const rules = {
  name: [{ required: true, message: '请输入分类名称', trigger: 'blur' }]
};

async function loadList() {
  loading.value = true;
  try {
    const res = await getKbCategories(activeType.value as any);
    if (res.code === 0) list.value = res.data ?? [];
  } finally {
    loading.value = false;
  }
}

function onTabChange(type: string) {
  activeType.value = type;
  loadList();
}

function openAdd() {
  dialogTitle.value = '新增分类';
  editingRow.value = null;
  formData.value = { name: '', sort: 0, remark: '' };
  dialogVisible.value = true;
}

function openEdit(row: KbCategoryItem) {
  dialogTitle.value = '修改分类';
  editingRow.value = row;
  formData.value = { name: row.name, sort: row.sort ?? 0, remark: row.remark ?? '' };
  dialogVisible.value = true;
}

async function handleSubmit() {
  await formRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    const payload = { ...formData.value, type: activeType.value };
    const res = editingRow.value?.id
      ? await updateKbCategory(editingRow.value.id, payload)
      : await addKbCategory(payload as any);
    if (res.code === 0) {
      message(editingRow.value?.id ? '修改成功' : '新增成功', { type: 'success' });
      dialogVisible.value = false;
      loadList();
    } else {
      message(res.message ?? '操作失败', { type: 'error' });
    }
  });
}

async function handleDelete(row: KbCategoryItem) {
  const res = await deleteKbCategory(row.id!);
  if (res.code === 0) {
    message('删除成功', { type: 'success' });
    loadList();
  } else {
    message(res.message ?? '删除失败', { type: 'error' });
  }
}

onMounted(() => loadList());
</script>

<template>
  <div class="p-4">
    <div class="flex-bc mb-4">
      <span class="text-base font-semibold">知识库分类管理</span>
      <div class="flex gap-2">
        <el-button :icon="useRenderIcon(Refresh)" @click="loadList">刷新</el-button>
        <el-button type="primary" :icon="useRenderIcon(AddFill)" @click="openAdd">新增分类</el-button>
      </div>
    </div>

    <el-tabs v-model="activeType" @tab-change="onTabChange" class="mb-2">
      <el-tab-pane
        v-for="tab in TYPE_TABS"
        :key="tab.key"
        :label="tab.label"
        :name="tab.key"
      />
    </el-tabs>

    <div v-loading="loading">
      <el-table
        :data="list"
        border
        style="width: 100%"
        :header-cell-style="{ background: 'var(--el-fill-color-light)', color: 'var(--el-text-color-primary)' }"
      >
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column prop="name" label="分类名称" min-width="160" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
        <el-table-column label="操作" width="160" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :icon="useRenderIcon(EditPen)" @click="openEdit(row)">修改</el-button>
            <el-popconfirm :title="`确认删除分类「${row.name}」？`" @confirm="handleDelete(row)">
              <template #reference>
                <el-button link type="danger" :icon="useRenderIcon(Delete)">删除</el-button>
              </template>
            </el-popconfirm>
          </template>
        </el-table-column>
      </el-table>
      <div v-if="!loading && list.length === 0" class="text-center text-gray-400 py-10">暂无分类数据，点击「新增分类」添加</div>
    </div>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="440px" draggable :close-on-click-modal="true">
      <el-form ref="formRef" :model="formData" :rules="rules" label-width="80px">
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入分类名称" clearable />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="formData.sort" :min="0" :max="999" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="formData.remark" type="textarea" :rows="2" placeholder="请输入备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>
