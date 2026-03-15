import dayjs from "dayjs";
import { message } from "@/utils/message";
import { getKeyList } from "@pureadmin/utils";
import { getLoginLogsList, deleteLoginLogs, clearLoginLogs } from "@/api/system";
import { usePublicHooks } from "@/views/system/hooks";
import type { PaginationProps } from "@pureadmin/table";
import { type Ref, reactive, ref, onMounted, toRaw } from "vue";
import { ElMessageBox } from "element-plus";

export function useRole(tableRef: Ref) {
  const form = reactive({
    username: "",
    status: "",
    loginTime: ""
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
    { label: "用户名", prop: "username", minWidth: 100 },
    { label: "登录 IP", prop: "ip", minWidth: 140 },
    { label: "登录地点", prop: "address", minWidth: 140 },
    { label: "操作系统", prop: "system", minWidth: 100 },
    { label: "浏览器类型", prop: "browser", minWidth: 100 },
    {
      label: "登录状态",
      prop: "status",
      minWidth: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag size={props.size} style={tagStyle.value(row.status)}>
          {row.status === 1 ? "成功" : "失败"}
        </el-tag>
      )
    },
    { label: "登录行为", prop: "behavior", minWidth: 100 },
    {
      label: "登录时间",
      prop: "loginTime",
      minWidth: 180,
      formatter: ({ loginTime }) => dayjs(loginTime).format("YYYY-MM-DD HH:mm:ss")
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
    const res = await deleteLoginLogs({ ids });
    if (res.code !== 0) { message(res.message || "删除失败", { type: "error" }); return; }
    message(`已删除 ${ids.length} 条登录日志`, { type: "success" });
    tableRef.value.getTableRef().clearSelection();
    onSearch();
  }

  async function clearAll() {
    ElMessageBox.confirm("确认要清空所有登录日志吗？", "系统提示",
      { confirmButtonText: "确定", cancelButtonText: "取消", type: "warning", draggable: true }
    ).then(async () => {
      const res = await clearLoginLogs();
      if (res.code !== 0) { message(res.message || "清空失败", { type: "error" }); return; }
      message("登录日志已全部清空", { type: "success" });
      onSearch();
    }).catch(() => {});
  }

  async function onSearch() {
    loading.value = true;
    const { code, data } = await getLoginLogsList(toRaw(form));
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
