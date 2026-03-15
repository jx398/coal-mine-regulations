import dayjs from "dayjs";
import { message } from "@/utils/message";
import { getKeyList } from "@pureadmin/utils";
import { getOperationLogsList, deleteOperationLogs, clearOperationLogs } from "@/api/system";
import { usePublicHooks } from "@/views/system/hooks";
import type { PaginationProps } from "@pureadmin/table";
import { type Ref, reactive, ref, onMounted, toRaw } from "vue";
import { ElMessageBox } from "element-plus";

export function useRole(tableRef: Ref) {
  const form = reactive({
    module: "",
    status: "",
    operatingTime: ""
  });
  const dataList = ref([]);
  const loading = ref(true);
  const selectedNum = ref(0);
  const { tagStyle } = usePublicHooks();
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { label: "勾选列", type: "selection", fixed: "left", reserveSelection: true },
    { label: "序号", prop: "id", minWidth: 90 },
    { label: "操作人员", prop: "username", minWidth: 100 },
    { label: "所属模块", prop: "module", minWidth: 140 },
    { label: "操作概要", prop: "summary", minWidth: 140 },
    { label: "操作 IP", prop: "ip", minWidth: 100 },
    { label: "操作地点", prop: "address", minWidth: 140 },
    { label: "操作系统", prop: "system", minWidth: 100 },
    { label: "浏览器类型", prop: "browser", minWidth: 100 },
    {
      label: "操作状态",
      prop: "status",
      minWidth: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag size={props.size} style={tagStyle.value(row.status)}>
          {row.status === 1 ? "成功" : "失败"}
        </el-tag>
      )
    },
    {
      label: "操作时间",
      prop: "operatingTime",
      minWidth: 180,
      formatter: ({ operatingTime }) => dayjs(operatingTime).format("YYYY-MM-DD HH:mm:ss")
    }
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

  async function onbatchDel() {
    const curSelected = tableRef.value.getTableRef().getSelectionRows();
    const ids = getKeyList(curSelected, "id");
    const res = await deleteOperationLogs({ ids });
    if (res.code !== 0) { message(res.message || "删除失败", { type: "error" }); return; }
    message(`已删除 ${ids.length} 条操作日志`, { type: "success" });
    tableRef.value.getTableRef().clearSelection();
    onSearch();
  }

  async function clearAll() {
    ElMessageBox.confirm("确认要清空所有操作日志吗？", "系统提示",
      { confirmButtonText: "确定", cancelButtonText: "取消", type: "warning", draggable: true }
    ).then(async () => {
      const res = await clearOperationLogs();
      if (res.code !== 0) { message(res.message || "清空失败", { type: "error" }); return; }
      message("操作日志已全部清空", { type: "success" });
      onSearch();
    }).catch(() => {});
  }

  async function onSearch() {
    loading.value = true;
    const { code, data } = await getOperationLogsList(toRaw(form));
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
    onSearch, clearAll, resetForm, onbatchDel,
    handleSizeChange, onSelectionCancel, handleCurrentChange, handleSelectionChange
  };
}
