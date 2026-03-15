<script setup lang="ts">
import { ref, onMounted } from "vue";
import { message } from "@/utils/message";
import draggable from "vuedraggable/src/vuedraggable";
import {
  getCategoryList,
  addCategory,
  updateCategory,
  deleteCategory,
  updateCategorySort
} from "@/api/regulations";
import type { CategoryItem } from "@/api/regulations";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import Rank from "~icons/ri/drag-move-2-line";
import Check from "~icons/ep/check";

defineOptions({ name: "RegulationCategory" });

const loading = ref(false);
const saving = ref(false);
const list = ref<CategoryItem[]>([]);
const isDragging = ref(false);
const dialogVisible = ref(false);
const dialogTitle = ref("新增分类");
const editingRow = ref<CategoryItem | null>(null);
const formRef = ref();
const formData = ref({ name: "", sort: 0, remark: "" });

const rules = {
  name: [{ required: true, message: "请输入分类名称", trigger: "blur" }]
};

async function loadList() {
  loading.value = true;
  const res = await getCategoryList();
  if (res.code === 0) list.value = res.data ?? [];
  loading.value = false;
}

function openAdd() {
  dialogTitle.value = "新增分类";
  editingRow.value = null;
  formData.value = { name: "", sort: list.value.length, remark: "" };
  dialogVisible.value = true;
}

function openEdit(row: CategoryItem) {
  dialogTitle.value = "修改分类";
  editingRow.value = row;
  formData.value = { name: row.name, sort: row.sort ?? 0, remark: row.remark ?? "" };
  dialogVisible.value = true;
}

async function handleSubmit() {
  await formRef.value.validate(async (valid: boolean) => {
    if (!valid) return;
    const res = editingRow.value?.id
      ? await updateCategory(editingRow.value.id, formData.value)
      : await addCategory(formData.value);
    if (res.code === 0) {
      message(editingRow.value?.id ? "修改成功" : "新增成功", { type: "success" });
      dialogVisible.value = false;
      loadList();
    } else {
      message(res.message, { type: "error" });
    }
  });
}

async function handleDelete(row: CategoryItem) {
  const res = await deleteCategory(row.id!);
  if (res.code === 0) {
    message("删除成功", { type: "success" });
    loadList();
  } else {
    message(res.message, { type: "error" });
  }
}

async function saveSort() {
  saving.value = true;
  const items = list.value.map((item, index) => ({ id: item.id!, sort: index }));
  const res = await updateCategorySort(items);
  saving.value = false;
  if (res.code === 0) {
    message("排序保存成功", { type: "success" });
    // 同步本地 sort 值
    list.value.forEach((item, index) => { item.sort = index; });
  } else {
    message(res.message || "保存失败", { type: "error" });
  }
}

onMounted(() => loadList());
</script>

<template>
  <div class="p-4">
    <div class="flex-bc mb-4">
      <span class="text-base font-semibold">法规分类管理</span>
      <div class="flex gap-2">
        <el-button :icon="useRenderIcon(Refresh)" @click="loadList">刷新</el-button>
        <el-button
          v-if="isDragging"
          type="success"
          :icon="useRenderIcon(Check)"
          :loading="saving"
          @click="saveSort"
        >保存排序</el-button>
        <el-button
          :type="isDragging ? 'warning' : 'info'"
          plain
          :icon="useRenderIcon(Rank)"
          @click="isDragging = !isDragging"
        >{{ isDragging ? '退出排序' : '拖拽排序' }}</el-button>
        <el-button
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openAdd"
        >新增分类</el-button>
      </div>
    </div>

    <el-alert
      v-if="isDragging"
      type="info"
      show-icon
      :closable="false"
      title="拖拽左侧图标可调整排序，调整完成后点击「保存排序」生效"
      class="mb-3"
    />

    <div v-loading="loading">
      <!-- 拖拽排序模式 -->
      <draggable
        v-if="isDragging"
        v-model="list"
        item-key="id"
        handle=".drag-handle"
        animation="300"
        chosen-class="drag-chosen"
        ghost-class="drag-ghost"
        class="drag-list"
      >
        <template #item="{ element, index }">
          <div class="drag-item">
            <span class="drag-handle">
              <iconifyIconOffline :icon="Rank" class="text-lg text-(--el-text-color-secondary) cursor-move" />
            </span>
            <span class="drag-index">{{ index + 1 }}</span>
            <span class="drag-name">{{ element.name }}</span>
            <span class="drag-remark">{{ element.remark }}</span>
          </div>
        </template>
      </draggable>

      <!-- 普通表格模式 -->
      <el-table
        v-else
        :data="list"
        border
        stripe
        style="width: 100%"
        :header-cell-style="{ background: 'var(--el-fill-color-light)', color: 'var(--el-text-color-primary)' }"
      >
        <el-table-column type="index" label="序号" width="70" align="center" />
        <el-table-column prop="name" label="分类名称" min-width="120" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="140" align="center" fixed="right">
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
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="420px"
      draggable
      :close-on-click-modal="true"
    >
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

<style scoped>
.drag-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.drag-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  cursor: default;
  transition: box-shadow 0.2s;
  user-select: none;
}

.drag-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.drag-handle {
  display: flex;
  align-items: center;
  cursor: move;
  padding: 2px 4px;
  border-radius: 4px;
}

.drag-handle:hover {
  background: var(--el-fill-color);
}

.drag-index {
  width: 24px;
  text-align: center;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  flex-shrink: 0;
}

.drag-name {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}

.drag-remark {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 200px;
}

:global(.drag-chosen) {
  border: 2px solid var(--el-color-primary) !important;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

:global(.drag-ghost) {
  opacity: 0.4;
  background: var(--el-color-primary-light-9);
}
</style>
