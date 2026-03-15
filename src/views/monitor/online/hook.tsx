import dayjs from "dayjs";
import { message } from "@/utils/message";
import { getOnlineLogsList, deleteOnlineLogs, clearOnlineLogs } from "@/api/system";
import { reactive, ref, onMounted, toRaw } from "vue";
import type { PaginationProps } from "@pureadmin/table";
import { ElMessageBox } from "element-plus";

export function useRole() {
  const form = reactive({
    username: ""
  });
  const dataList = ref([]);
  const loading = ref(true);
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });
  const columns: TableColumnList = [
    { label: "序号", prop: "id", minWidth: 60 },
    { label: "用户名", prop: "username", minWidth: 100 },
    { label: "登录 IP", prop: "ip", minWidth: 140 },
    { label: "登录地点", prop: "address", minWidth: 140 },
    { label: "操作系统", prop: "system", minWidth: 100 },
    { label: "浏览器类型", prop: "browser", minWidth: 100 },
    {
      label: "登录时间",
      prop: "loginTime",
      minWidth: 180,
      formatter: ({ loginTime }) => dayjs(loginTime).format("YYYY-MM-DD HH:mm:ss")
    },
    { label: "操作", fixed: "right", slot: "operation" }
  ];

  function handleSizeChange(val: number) { pagination.pageSize = val; onSearch(); }
  function handleCurrentChange(val: number) { pagination.currentPage = val; onSearch(); }
  function handleSelectionChange(val) { console.log("handleSelectionChange", val); }

  function handleOffline(row) {
    ElMessageBox.confirm(
      `确认要将用户「<strong>${row.username}</strong>」强制下线吗？`,
      "系统提示",
      { confirmButtonText: "确定", cancelButtonText: "取消", type: "warning", dangerouslyUseHTMLString: true, draggable: true }
    ).then(async () => {
      const res = await deleteOnlineLogs({ id: row.id });
      if (res.code !== 0) { message(res.message || "操作失败", { type: "error" }); return; }
      message(`用户「${row.username}」已被强制下线`, { type: "success" });
      onSearch();
    }).catch(() => {});
  }

  async function onSearch() {
    loading.value = true;
    const { code, data } = await getOnlineLogsList(toRaw(form));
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
    form, loading, columns, dataList, pagination,
    onSearch, resetForm, handleOffline,
    handleSizeChange, handleCurrentChange, handleSelectionChange
  };
}
