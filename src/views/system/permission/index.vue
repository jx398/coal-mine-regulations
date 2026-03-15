<script setup lang="ts">
import { ref, onMounted } from "vue";
import { message } from "@/utils/message";
import {
  getPermissionList,
  addPermission,
  updatePermission,
  deletePermission,
  batchDeletePermission,
  getAllPermissionList
} from "@/api/system";
import { ElMessageBox } from "element-plus";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { permissionTypeOptions, statusOptions } from "./utils/enums";
import type { PermissionItemProps } from "./utils/types";
import Form from "./form.vue";

defineOptions({
  name: "SystemPermission"
});

const formRef = ref();
const dataList = ref<PermissionItemProps[]>([]);
const loading = ref(true);
const selectedRows = ref([]);
const pagination = ref({
  total: 0,
  pageSize: 10,
  currentPage: 1
});

const formInline = ref({
  name: "",
  code: "",
  type: undefined,
  status: undefined
});

// 获取权限列表
async function onSearch() {
  loading.value = true;
  const { data } = await getPermissionList({
    ...formInline.value,
    pageSize: pagination.value.pageSize,
    currentPage: pagination.value.currentPage
  });
  dataList.value = data.list;
  pagination.value.total = data.total;
  loading.value = false;
}

// 重置搜索
function resetForm(formEl) {
  if (!formEl) return;
  formEl.resetFields();
  onSearch();
}

// 分页
function handleSizeChange(val: number) {
  pagination.value.pageSize = val;
  onSearch();
}

function handleCurrentChange(val: number) {
  pagination.value.currentPage = val;
  onSearch();
}

// 选择行
function handleSelectionChange(val) {
  selectedRows.value = val;
}

// 新增权限
function openDialog(title = "新增", row?: PermissionItemProps) {
  formRef.value.openDialog(title, row);
}

// 删除权限
function handleDelete(row: PermissionItemProps) {
  ElMessageBox.confirm(
    `确认要删除权限【${row.name}】吗？`,
    "系统提示",
    {
      confirmButtonText: "确定",
      cancelButtonText: "取消",
      type: "warning"
    }
  )
    .then(async () => {
      await deletePermission({ id: row.id });
      message("删除成功", { type: "success" });
      onSearch();
    })
    .catch(() => {});
}

// 批量删除
function handleBatchDelete() {
  if (selectedRows.value.length === 0) {
    message("请选择要删除的数据", { type: "warning" });
    return;
  }
  ElMessageBox.confirm(
    `确认要删除选中的 ${selectedRows.value.length} 条数据吗？`,
    "系统提示",
    {
      confirmButtonText: "确定",
      cancelButtonText: "取消",
      type: "warning"
    }
  )
    .then(async () => {
      const ids = selectedRows.value.map((item: any) => item.id);
      await batchDeletePermission({ ids });
      message("删除成功", { type: "success" });
      onSearch();
    })
    .catch(() => {});
}

// 获取权限类型标签
function getTypeTag(type: number) {
  return type === 1 ? "primary" : "success";
}

// 获取权限类型文本
function getTypeText(type: number) {
  return type === 1 ? "菜单" : "按钮/API";
}

// 获取状态标签
function getStatusTag(status: number) {
  return status === 1 ? "success" : "danger";
}

// 获取状态文本
function getStatusText(status: number) {
  return status === 1 ? "启用" : "禁用";
}

onMounted(() => {
  onSearch();
});
</script>

<template>
  <div class="main">
    <el-form
      ref="formRef"
      :inline="true"
      :model="formInline"
      class="search-form bg-bg_color w-[99/100] pl-8 pt-[12px]"
    >
      <el-form-item label="权限名称：" prop="name">
        <el-input
          v-model="formInline.name"
          placeholder="请输入权限名称"
          clearable
          class="!w-[180px]"
        />
      </el-form-item>
      <el-form-item label="权限编码：" prop="code">
        <el-input
          v-model="formInline.code"
          placeholder="请输入权限编码"
          clearable
          class="!w-[180px]"
        />
      </el-form-item>
      <el-form-item label="权限类型：" prop="type">
        <el-select
          v-model="formInline.type"
          placeholder="请选择权限类型"
          clearable
          class="!w-[180px]"
        >
          <el-option
            v-for="item in permissionTypeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="状态：" prop="status">
        <el-select
          v-model="formInline.status"
          placeholder="请选择状态"
          clearable
          class="!w-[180px]"
        >
          <el-option
            v-for="item in statusOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon('search')"
          :loading="loading"
          @click="onSearch"
        >
          搜索
        </el-button>
        <el-button :icon="useRenderIcon('refresh')" @click="resetForm(formRef)">
          重置
        </el-button>
      </el-form-item>
    </el-form>

    <div class="mb-[10px] ml-8 flex h-[34px] items-center">
      <el-button
        type="primary"
        :icon="useRenderIcon('add')"
        @click="openDialog()"
      >
        新增权限
      </el-button>
      <el-button
        type="danger"
        :icon="useRenderIcon('delete')"
        @click="handleBatchDelete"
      >
        批量删除
      </el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="dataList"
      style="width: 100%"
      @selection-change="handleSelectionChange"
    >
      <el-table-column type="selection" width="55" align="center" />
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="name" label="权限名称" min-width="150" />
      <el-table-column prop="code" label="权限编码" min-width="200" />
      <el-table-column label="权限类型" width="120" align="center">
        <template #default="{ row }">
          <el-tag :type="getTypeTag(row.type)">
            {{ getTypeText(row.type) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="method" label="HTTP方法" width="100" align="center" />
      <el-table-column prop="path" label="路径" min-width="200" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" width="80" align="center" />
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="getStatusTag(row.status)">
            {{ getStatusText(row.status) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
      <el-table-column label="操作" fixed="right" width="180" align="center">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            size="small"
            @click="openDialog('编辑', row)"
          >
            编辑
          </el-button>
          <el-button
            link
            type="danger"
            size="small"
            @click="handleDelete(row)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:currentPage="pagination.currentPage"
      v-model:page-size="pagination.pageSize"
      :page-sizes="[10, 20, 50, 100]"
      :total="pagination.total"
      :background="true"
      class="mt-4 flex justify-end"
      layout="total, sizes, prev, pager, next, jumper"
      @size-change="handleSizeChange"
      @current-change="handleCurrentChange"
    />

    <Form ref="formRef" @refresh="onSearch" />
  </div>
</template>

<style scoped lang="scss">
.search-form {
  :deep(.el-form-item) {
    margin-bottom: 12px;
  }
}
</style>