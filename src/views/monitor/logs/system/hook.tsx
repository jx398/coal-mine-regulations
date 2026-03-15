import dayjs from "dayjs";
import Detail from "./detail.vue";
import { message } from "@/utils/message";
import { addDialog } from "@/components/ReDialog";
import type { PaginationProps } from "@pureadmin/table";
import { type Ref, reactive, ref, onMounted, toRaw } from "vue";
import { getKeyList, useCopyToClipboard } from "@pureadmin/utils";
import { getSystemLogsList, getSystemLogsDetail, deleteSystemLogs, clearSystemLogs } from "@/api/system";
import { ElMessageBox } from "element-plus";
import Info from "~icons/ri/question-line";

export function useRole(tableRef: Ref) {
  const form = reactive({
    module: "",
    requestTime: ""
  });
  const dataList = ref([]);
  const loading = ref(true);
  const selectedNum = ref(0);
  const { copied, update } = useCopyToClipboard();
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { label: "勾选列", type: "selection", fixed: "left", reserveSelection: true },
    { label: "ID", prop: "id", minWidth: 90 },
    { label: "所属模块", prop: "module", minWidth: 100 },
    {
      headerRenderer: () => (
        <span class="flex-c">
          请求接口
          <iconifyIconOffline
            icon={Info}
            class="ml-1 cursor-help"
            v-tippy={{ content: "双击下面请求接口进行拷贝" }}
          />
        </span>
      ),
      prop: "url",
      minWidth: 140
    },
    { label: "请求方法", prop: "method", minWidth: 140 },
    { label: "IP 地址", prop: "ip", minWidth: 100 },
    { label: "地点", prop: "address", minWidth: 140 },
    { label: "操作系统", prop: "system", minWidth: 100 },
    { label: "浏览器类型", prop: "browser", minWidth: 100 },
    {
      label: "请求耗时",
      prop: "takesTime",
      minWidth: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag size={props.size} type={row.takesTime < 1000 ? "success" : "warning"} effect="plain">
          {row.takesTime} ms
        </el-tag>
      )
    },
    {
      label: "请求时间",
      prop: "requestTime",
      minWidth: 180,
      formatter: ({ requestTime }) => dayjs(requestTime).format("YYYY-MM-DD HH:mm:ss")
    },
    { label: "操作", fixed: "right", slot: "operation" }
  ];

  function handleSizeChange(val: number) { pagination.pageSize = val; onSearch(); }
  function handleCurrentChange(val: number) { pagination.currentPage = val; onSearch(); }
  function handleSelectionChange(val) {
    selectedNum.value = val.length;
    tableRef.value.setAdaptive();
  }
  function onSelectionCancel() {
    selectedNum.value = 0;
    tableRef.value.getTableRef().clearSelection();
  }

  function handleCellDblclick({ url }, { property }) {
    if (property !== "url") return;
    update(url);
    copied.value
      ? message(`${url} 已拷贝`, { type: "success" })
      : message("拷贝失败", { type: "warning" });
  }

  async function onbatchDel() {
    const curSelected = tableRef.value.getTableRef().getSelectionRows();
    const ids = getKeyList(curSelected, "id");
    const res = await deleteSystemLogs({ ids });
    if (res.code !== 0) { message(res.message || "删除失败", { type: "error" }); return; }
    message(`已删除 ${ids.length} 条系统日志`, { type: "success" });
    tableRef.value.getTableRef().clearSelection();
    onSearch();
  }

  async function clearAll() {
    ElMessageBox.confirm("确认要清空所有系统日志吗？", "系统提示",
      { confirmButtonText: "确定", cancelButtonText: "取消", type: "warning", draggable: true }
    ).then(async () => {
      const res = await clearSystemLogs();
      if (res.code !== 0) { message(res.message || "清空失败", { type: "error" }); return; }
      message("系统日志已全部清空", { type: "success" });
      onSearch();
    }).catch(() => {});
  }

  function onDetail(row) {
    getSystemLogsDetail({ id: row.id }).then(res => {
      addDialog({
        title: "系统日志详情",
        fullscreen: true,
        hideFooter: true,
        contentRenderer: () => Detail,
        props: { data: [res] }
      });
    });
  }

  async function onSearch() {
    loading.value = true;
    const { code, data } = await getSystemLogsList(toRaw(form));
    if (code === 0) {
      dataList.value = data.list;
      pagination.total = data.total;
      pagination.pageSize = data.pageSize;
      pagination.currentPage = data.currentPage;
    }
    setTimeout(() => { loading.value = false; }, 500);
  }

  const resetForm = formEl => {
    if (!formEl) return;
    formEl.resetFields();
    onSearch();
  };

  onMounted(() => { onSearch(); });

  return {
    form, loading, columns, dataList, pagination, selectedNum,
    onSearch, onDetail, clearAll, resetForm, onbatchDel,
    handleSizeChange, onSelectionCancel, handleCellDblclick,
    handleCurrentChange, handleSelectionChange
  };
}
