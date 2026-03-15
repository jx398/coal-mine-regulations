<script setup lang="ts">
import { ref } from "vue";
import { useRegulations } from "./utils/hook";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import CategoryPage from "./category.vue";
import Delete from "~icons/ep/delete";
import EditPen from "~icons/ep/edit-pen";
import Refresh from "~icons/ep/refresh";
import AddFill from "~icons/ri/add-circle-line";
import Search from "~icons/ri/search-line";
import Setting from "~icons/ri/settings-3-line";

defineOptions({ name: "Regulations" });

const tableRef = ref();
const formRef = ref();
const showCategory = ref(false);

const {
  form,
  loading,
  columns,
  dataList,
  pagination,
  selectedNum,
  isAdmin,
  canEdit,
  CATEGORIES,
  LEVELS,
  onSearch,
  resetForm,
  openDialog,
  handleDelete,
  handleSizeChange,
  handleCurrentChange,
  handleSelectionChange,
  onSelectionCancel
} = useRegulations(tableRef);
</script>

<template>
  <div class="main">
    <!-- 搜索栏 -->
    <el-form
      ref="formRef"
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3 overflow-auto"
    >
      <el-form-item label="标题" prop="title">
        <el-input
          v-model="form.title"
          placeholder="请输入法规标题"
          clearable
          class="w-48!"
        />
      </el-form-item>
      <el-form-item label="分类" prop="category">
        <el-select
          v-model="form.category"
          placeholder="请选择"
          clearable
          class="w-36!"
        >
          <el-option v-for="c in CATEGORIES" :key="c" :label="c" :value="c" />
        </el-select>
      </el-form-item>
      <el-form-item label="级别" prop="level">
        <el-select
          v-model="form.level"
          placeholder="请选择"
          clearable
          class="w-36!"
        >
          <el-option v-for="l in LEVELS" :key="l" :label="l" :value="l" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select
          v-model="form.status"
          placeholder="请选择"
          clearable
          class="w-28!"
        >
          <el-option :value="1" label="有效" />
          <el-option :value="0" label="废止" />
          <el-option :value="2" label="修订中" />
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
        <el-button :icon="useRenderIcon(Refresh)" @click="resetForm(formRef)"
          >重置</el-button
        >
      </el-form-item>
    </el-form>

    <!-- 权限提示 -->
    <el-alert
      v-if="!isAdmin"
      type="info"
      :closable="false"
      class="mx-4 mt-3"
      show-icon
      title="当前以普通用户身份登录，仅显示本部门法规，可新增/修改本部门记录，删除操作需管理员权限。"
    />

    <PureTableBar
      title="煤矿法律法规管理"
      :columns="columns"
      @refresh="onSearch"
    >
      <template #buttons>
        <el-button
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openDialog()"
          >新增法规</el-button
        >
        <el-button
          v-if="isAdmin"
          :icon="useRenderIcon(Setting)"
          @click="showCategory = true"
          >分类管理</el-button
        >
      </template>

      <template v-slot="{ size, dynamicColumns }">
        <div
          v-if="selectedNum > 0"
          v-motion-fade
          class="bg-(--el-fill-color-light) w-full h-11.5 mb-2 pl-4 flex items-center"
        >
          <div class="flex-auto">
            <span
              class="text-[rgba(42,46,54,0.5)] dark:text-[rgba(220,220,242,0.5)]"
              >已选 {{ selectedNum }} 项</span
            >
            <el-button type="primary" text @click="onSelectionCancel"
              >取消选择</el-button
            >
          </div>
        </div>

        <pure-table
          ref="tableRef"
          row-key="id"
          adaptive
          :adaptiveConfig="{ offsetBottom: 108 }"
          align-whole="center"
          table-layout="auto"
          :loading="loading"
          :size="size"
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="{ ...pagination, size }"
          :header-cell-style="{
            background: 'var(--el-fill-color-light)',
            color: 'var(--el-text-color-primary)'
          }"
          @selection-change="handleSelectionChange"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #operation="{ row }">
            <el-button
              class="reset-margin"
              link
              type="primary"
              :size="size"
              @click="openDetail(row)"
            >查看</el-button>
            <el-button
              v-if="canEdit(row)"
              class="reset-margin"
              link
              type="primary"
              :size="size"
              :icon="useRenderIcon(EditPen)"
              @click="openDialog('修改', row)"
              >修改</el-button
            >
            <span v-else class="text-gray-300 text-xs px-1">无权修改</span>
            <el-popconfirm
              v-if="isAdmin"
              :title="`确认删除《${row.title}》吗？`"
              @confirm="handleDelete(row)"
            >
              <template #reference>
                <el-button
                  class="reset-margin"
                  link
                  type="danger"
                  :size="size"
                  :icon="useRenderIcon(Delete)"
                  >删除</el-button
                >
              </template>
            </el-popconfirm>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <!-- 分类管理对话框 -->
    <el-dialog
      v-model="showCategory"
      title="法规分类管理"
      width="640px"
      draggable
      :close-on-click-modal="false"
      destroy-on-close
    >
      <CategoryPage />
      <template #footer>
        <el-button
          @click="
            showCategory = false;
            onSearch();
          "
          >关闭</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.search-form {
  :deep(.el-form-item) {
    margin-bottom: 12px;
  }
}
</style>
