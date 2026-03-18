<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { getRegulationList, getCategoryList } from "@/api/regulations";
import type { RegulationItem, CategoryItem } from "@/api/regulations";

import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Search from "~icons/ri/search-line";
import Refresh from "~icons/ep/refresh";
import View from "~icons/ep/view";

defineOptions({ name: "KnowledgeRegulationsList" });

const router = useRouter();
const loading = ref(false);
const dataList = ref<RegulationItem[]>([]);
const total = ref(0);
const categories = ref<CategoryItem[]>([]);

const LEVELS = [
  "国家级",
  "省级",
  "部门规章",
  "地方法规",
  "企业标准",
  "国家标准",
  "行业标准"
];

const form = ref({
  title: "",
  category: "",
  level: "",
  status: "" as number | ""
});

const pagination = ref({
  currentPage: 1,
  pageSize: 15,
  total: 0
});

async function loadCategories() {
  const res = await getCategoryList();
  if (res.code === 0) categories.value = res.data ?? [];
}

async function onSearch() {
  loading.value = true;
  const params: Record<string, any> = {
    page: pagination.value.currentPage,
    pageSize: pagination.value.pageSize
  };
  if (form.value.title) params.title = form.value.title;
  if (form.value.category) params.category = form.value.category;
  if (form.value.level) params.level = form.value.level;
  if (form.value.status !== "") params.status = form.value.status;
  const res = await getRegulationList(params);
  if (res.code === 0 && res.data) {
    dataList.value = res.data.list ?? [];
    total.value = res.data.total ?? 0;
    pagination.value.total = total.value;
  }
  loading.value = false;
}

function resetForm() {
  form.value = { title: "", category: "", level: "", status: "" };
  pagination.value.currentPage = 1;
  onSearch();
}

function handleCurrentChange(page: number) {
  pagination.value.currentPage = page;
  onSearch();
}

function handleSizeChange(size: number) {
  pagination.value.pageSize = size;
  pagination.value.currentPage = 1;
  onSearch();
}

function viewDetail(row: RegulationItem) {
  router.push(`/regulations/detail/${row.id}`);
}

onMounted(async () => {
  await loadCategories();
  onSearch();
});
</script>

<template>
  <div class="main">
    <!-- 搜索栏 -->
    <el-form
      :inline="true"
      :model="form"
      class="search-form bg-bg_color w-full pl-8 pt-3 overflow-auto"
    >
      <el-form-item label="标题">
        <el-input
          v-model="form.title"
          placeholder="请输入法规标题"
          clearable
          class="w-48!"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item label="分类">
        <el-select
          v-model="form.category"
          placeholder="请选择"
          clearable
          class="w-36!"
        >
          <el-option
            v-for="c in categories"
            :key="c.id"
            :label="c.name"
            :value="c.name"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="级别">
        <el-select
          v-model="form.level"
          placeholder="请选择"
          clearable
          class="w-36!"
        >
          <el-option v-for="l in LEVELS" :key="l" :label="l" :value="l" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态">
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
        <el-button :icon="useRenderIcon(Refresh)" @click="resetForm"
          >重置</el-button
        >
      </el-form-item>
    </el-form>

    <!-- 表格 -->
    <div class="mx-4 mt-3">
      <el-table
        v-loading="loading"
        :data="dataList"
        border
        stripe
        style="width: 100%"
        :header-cell-style="{
          background: 'var(--el-fill-color-light)',
          color: 'var(--el-text-color-primary)'
        }"
      >
        <el-table-column type="index" label="序号" width="60" align="center" />
        <el-table-column
          prop="title"
          label="法规标题"
          min-width="220"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span
              class="text-(--el-color-primary) cursor-pointer hover:underline"
              @click="viewDetail(row)"
              >{{ row.title }}</span
            >
          </template>
        </el-table-column>
        <el-table-column
          prop="category"
          label="分类"
          width="110"
          align="center"
        />
        <el-table-column prop="level" label="级别" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="primary">{{ row.level }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column
          prop="issueOrg"
          label="发布机构"
          min-width="140"
          show-overflow-tooltip
        />
        <el-table-column
          prop="effectDate"
          label="施行日期"
          width="110"
          align="center"
        />
        <el-table-column prop="status" label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="
                row.status === 1
                  ? 'success'
                  : row.status === 0
                    ? 'danger'
                    : 'warning'
              "
              >{{
                row.status === 1 ? "有效" : row.status === 0 ? "废止" : "修订中"
              }}</el-tag
            >
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              :icon="useRenderIcon(View)"
              @click="viewDetail(row)"
              >查看</el-button
            >
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-if="total > 0"
        v-model:current-page="pagination.currentPage"
        v-model:page-size="pagination.pageSize"
        :total="total"
        :page-sizes="[15, 30, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        class="mt-4 justify-end"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.search-form {
  :deep(.el-form-item) {
    margin-bottom: 12px;
  }
}
</style>
