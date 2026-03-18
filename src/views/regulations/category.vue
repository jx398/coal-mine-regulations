<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { message } from "@/utils/message";
import {
  getCategoryTree,
  getCategoryList,
  addCategory,
  updateCategory,
  deleteCategory
} from "@/api/regulations";
import type { CategoryItem } from "@/api/regulations";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import EditPen from "~icons/ep/edit-pen";
import Delete from "~icons/ep/delete";
import AddFill from "~icons/ri/add-circle-line";
import Refresh from "~icons/ep/refresh";
import Plus from "~icons/ep/plus";

defineOptions({ name: "RegulationCategory" });

const loading = ref(false);
const treeData = ref<CategoryItem[]>([]);
const flatList = ref<CategoryItem[]>([]);
const dialogVisible = ref(false);
const dialogTitle = ref("新增分类");
const editingRow = ref<CategoryItem | null>(null);
const formRef = ref();
const formData = ref({ name: "", sort: 0, remark: "", parentId: 0 });

const rules = {
  name: [{ required: true, message: "请输入分类名称", trigger: "blur" }]
};

// 父级选项（只允许选一级作为父级，或选根节点）
const parentOptions = computed(() => [
  { id: 0, name: "根分类（一级）" },
  ...flatList.value.filter(c => !c.parentId || c.parentId === 0)
    .filter(c => c.id !== editingRow.value?.id)
]);

async function loadTree() {
  loading.value = true;
  const [treeRes, flatRes] = await Promise.all([getCategoryTree(), getCategoryList()]);
  if (treeRes.code === 0) treeData.value = treeRes.data ?? [];
  if (flatRes.code === 0) flatList.value = flatRes.data ?? [];
  loading.value = false;
}

function openAdd(parentId = 0) {
  dialogTitle.value = parentId ? "新增子分类" : "新增分类";
  editingRow.value = null;
  formData.value = { name: "", sort: 0, remark: "", parentId };
  dialogVisible.value = true;
}

function openEdit(row: CategoryItem) {
  dialogTitle.value = "修改分类";
  editingRow.value = row;
  formData.value = {
    name: row.name,
    sort: row.sort ?? 0,
    remark: row.remark ?? "",
    parentId: row.parentId ?? 0
  };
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
      loadTree();
    } else {
      message(res.message ?? "操作失败", { type: "error" });
    }
  });
}

async function handleDelete(row: CategoryItem) {
  const res = await deleteCategory(row.id!);
  if (res.code === 0) {
    message("删除成功", { type: "success" });
    loadTree();
  } else {
    message(res.message ?? "删除失败", { type: "error" });
  }
}

onMounted(() => loadTree());
</script>

<template>
  <div class="p-4">
    <div class="flex-bc mb-4">
      <span class="text-base font-semibold">法规分类管理</span>
      <div class="flex gap-2">
        <el-button :icon="useRenderIcon(Refresh)" @click="loadTree">刷新</el-button>
        <el-button type="primary" :icon="useRenderIcon(AddFill)" @click="openAdd(0)">新增一级分类</el-button>
      </div>
    </div>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      title="支持二级分类结构：一级分类下可新增子分类，点击「+」按钮添加子分类"
      class="mb-3"
    />

    <div v-loading="loading">
      <el-table
        :data="treeData"
        border
        row-key="id"
        default-expand-all
        :tree-props="{ children: 'children' }"
        style="width: 100%"
        :header-cell-style="{ background: 'var(--el-fill-color-light)', color: 'var(--el-text-color-primary)' }"
      >
        <el-table-column prop="name" label="分类名称" min-width="180">
          <template #default="{ row }">
            <span :class="{ 'font-semibold': !row.parentId }">
              {{ row.name }}
            </span>
            <el-tag v-if="!row.parentId || row.parentId === 0" size="small" type="primary" class="ml-2">一级</el-tag>
            <el-tag v-else size="small" type="success" class="ml-2">二级</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
        <el-table-column label="操作" width="200" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="!row.parentId || row.parentId === 0"
              link
              type="success"
              :icon="useRenderIcon(Plus)"
              @click="openAdd(row.id)"
            >添加子分类</el-button>
            <el-button link type="primary" :icon="useRenderIcon(EditPen)" @click="openEdit(row)">修改</el-button>
            <el-popconfirm
              :title="`确认删除分类「${row.name}」？`"
              @confirm="handleDelete(row)"
            >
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
      width="440px"
      draggable
      :close-on-click-modal="true"
    >
      <el-form ref="formRef" :model="formData" :rules="rules" label-width="80px">
        <el-form-item label="所属父级">
          <el-select v-model="formData.parentId" style="width: 100%">
            <el-option
              v-for="opt in parentOptions"
              :key="opt.id"
              :label="opt.name"
              :value="opt.id ?? 0"
            />
          </el-select>
        </el-form-item>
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
