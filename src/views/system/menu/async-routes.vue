<script setup lang="ts">
import { ref, onMounted, h } from "vue";
import { http } from "@/utils/http";
import { message } from "@/utils/message";
import { transformI18n } from "@/plugins/i18n";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Refresh from "~icons/ep/refresh";

defineOptions({
  name: "AsyncRoutesMenu"
});

const loading = ref(true);
const dataList = ref([]);
const tableRef = ref();

const columns: TableColumnList = [
  {
    label: "菜单名称",
    prop: "title",
    align: "left",
    minWidth: 200,
    cellRenderer: ({ row }) => (
      <>
        <span style={{ paddingLeft: `${row.level * 20}px` }}>
          {row.icon && <span class="inline-block mr-1">{h(useRenderIcon(row.icon))}</span>}
          <span>{transformI18n(row.title)}</span>
        </span>
      </>
    )
  },
  { label: "路由路径", prop: "path", minWidth: 200 },
  { label: "组件路径", prop: "component", minWidth: 150 },
  { label: "路由名称", prop: "name", minWidth: 150 },
  { label: "排序", prop: "rank", width: 80 },
  {
    label: "显示状态",
    prop: "showLink",
    width: 120,
    cellRenderer: ({ row }) => (
      <el-switch
        v-model={row.showLink}
        active-text="显示"
        inactive-text="隐藏"
        inline-prompt
        onChange={() => handleToggleVisibility(row)}
      />
    )
  }
];

async function loadData() {
  loading.value = true;
  try {
    const { code, data } = await http.request("post", "/async-routes/list");
    if (code === 0) {
      dataList.value = data;
    }
  } catch (err) {
    message("加载失败", { type: "error" });
  } finally {
    setTimeout(() => { loading.value = false; }, 300);
  }
}

async function handleToggleVisibility(row) {
  try {
    const { code, message: msg } = await http.request("post", "/async-routes/update-visibility", {
      data: {
        path: row.path,
        showLink: row.showLink
      }
    });

    if (code === 0) {
      message(`已${row.showLink ? '显示' : '隐藏'}菜单「${transformI18n(row.title)}」`, { type: "success" });
      // 刷新页面以更新左侧菜单
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } else {
      message(msg || "操作失败", { type: "error" });
      row.showLink = !row.showLink; // 恢复状态
    }
  } catch (err) {
    message("操作失败", { type: "error" });
    row.showLink = !row.showLink; // 恢复状态
  }
}

function onFullscreen() {
  tableRef.value?.setAdaptive();
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="main">
    <PureTableBar
      title="左侧菜单管理（实时生效）"
      :columns="columns"
      :tableRef="tableRef?.getTableRef()"
      @refresh="loadData"
      @fullscreen="onFullscreen"
    >
      <template #buttons>
        <el-alert
          title="提示：切换显示/隐藏开关后，页面会自动刷新以更新左侧菜单"
          type="info"
          :closable="false"
          show-icon
        />
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          ref="tableRef"
          adaptive
          :adaptiveConfig="{ offsetBottom: 45 }"
          align-whole="center"
          showOverflowTooltip
          table-layout="auto"
          :loading="loading"
          :size="size"
          :data="dataList"
          :columns="dynamicColumns"
          :header-cell-style="{
            background: 'var(--el-fill-color-light)',
            color: 'var(--el-text-color-primary)'
          }"
        />
      </template>
    </PureTableBar>
  </div>
</template>

<style lang="scss" scoped>
.main {
  padding: 20px;
}

:deep(.el-alert) {
  margin-bottom: 16px;
}
</style>
