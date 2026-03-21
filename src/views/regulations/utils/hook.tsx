import { message } from '@/utils/message';
import {
  getRegulationList,
  getRegulationDetail,
  getRegulationContentChunk,
  addRegulation,
  updateRegulation,
  deleteRegulation
} from '@/api/regulations';
import type { RegulationFormProps } from './types';
import { CATEGORIES, LEVELS, STATUS_MAP } from './types';
import {
  ref, reactive, computed, onMounted, h, type Ref
} from 'vue';
import { useRouter } from 'vue-router';
import { useUserStoreHook } from '@/store/modules/user';
import dayjs from 'dayjs';

export function useRegulations(tableRef: Ref) {
  const router = useRouter();
  const userStore = useUserStoreHook();
  const isAdmin = computed(() => userStore.roles?.includes('admin'));
  const currentDeptId = computed(() => userStore.deptId ?? 0);
  const currentDeptName = computed(() => userStore.deptName ?? '');

  // 详情：路由跳转
  const detailVisible = ref(false);
  const detailRow = ref<any>(null);
  const detailLoading = ref(false);

  function openDetail(row: any) {
    router.push(`/regulations/detail/${row.id}?from=manage`);
  }

  const form = reactive({
    title: '',
    category: '',
    level: '',
    status: '' as string | number
  });
  const formRef = ref();
  const dialogFormRef = ref();
  const dataList = ref<any[]>([]);
  const loading = ref(true);
  const selectedNum = ref(0);
  const pagination = reactive({
    total: 0,
    pageSize: 10,
    currentPage: 1,
    background: true
  });

  const columns: TableColumnList = [
    { type: 'selection', fixed: 'left', reserveSelection: true },
    { label: 'ID', prop: 'id', width: 70 },
    {
      label: '法规标题',
      prop: 'title',
      minWidth: 200,
      cellRenderer: ({ row }) =>
        h(
          'el-link' as any,
          { type: 'primary', onClick: () => openDetail(row), style: 'font-size:13px' },
          row.title
        )
    },
    { label: '分类', prop: 'category', width: 100 },
    { label: '级别', prop: 'level', width: 100 },
    { label: '文号', prop: 'docNumber', minWidth: 140, showOverflowTooltip: true },
    { label: '发布机构', prop: 'issueOrg', minWidth: 140, showOverflowTooltip: true },
    { label: '发布日期', prop: 'issueDate', width: 110 },
    { label: '生效日期', prop: 'effectDate', width: 110 },
    { label: '所属部门', prop: 'dept_name', width: 100 },
    {
      label: '状态',
      prop: 'status',
      width: 90,
      cellRenderer: ({ row }) => {
        const s = STATUS_MAP[row.status] ?? { label: '未知', type: 'info' };
        return h('el-tag' as any, { type: s.type, effect: 'plain' }, s.label);
      }
    },
    {
      label: '创建时间',
      prop: 'createTime',
      width: 160,
      formatter: ({ createTime }) =>
        createTime ? dayjs(createTime).format('YYYY-MM-DD HH:mm') : '-'
    },
    { label: '操作', fixed: 'right', width: 200, slot: 'operation' }
  ];

  async function onSearch() {
    loading.value = true;
    const params: Record<string, any> = {
      title: form.title,
      category: form.category,
      level: form.level,
      pageSize: pagination.pageSize,
      currentPage: pagination.currentPage
    };
    if (form.status !== '') params.status = form.status;
    // 普通用户仅看本部门数据
    if (!isAdmin.value && currentDeptId.value) {
      params.dept_id = currentDeptId.value;
    }
    const { code, data } = await getRegulationList(params);
    if (code === 0 && data) {
      dataList.value = data.list;
      pagination.total = data.total;
      pagination.pageSize = data.pageSize;
      pagination.currentPage = data.currentPage;
    }
    loading.value = false;
  }

  function resetForm(el: any) {
    if (!el) return;
    el.resetFields();
    onSearch();
  }

  function canEdit(row: any) {
    return isAdmin.value || row.dept_id === currentDeptId.value;
  }

  function openDialog(title = '新增', row?: any) {
    if (row?.id) {
      router.push(`/regulations/edit/${row.id}`);
    } else {
      router.push('/regulations/new');
    }
  }

  // 侧边抽屉状态（已废弃，保留兼容性）
  const drawerVisible = ref(false);
  const drawerTitle  = ref('新增法律法规');
  const drawerFormInline = ref<RegulationFormProps>({
    title: '', category: '安全生产', level: '国家级',
    docNumber: '', issueOrg: '', issueDate: '', effectDate: '',
    status: 1, summary: '', content: '', attachUrl: '', attachName: ''
  });

  async function handleDrawerSure() {}

  async function handleDelete(row: any) {
    const res = await deleteRegulation(row.id);
    if (res.code === 0) {
      message('删除成功', { type: 'success' });
      onSearch();
    } else {
      message(res.message, { type: 'error' });
    }
  }

  function handleSizeChange(val: number) {
    pagination.pageSize = val;
    onSearch();
  }

  function handleCurrentChange(val: number) {
    pagination.currentPage = val;
    onSearch();
  }

  function handleSelectionChange(val: any[]) {
    selectedNum.value = val.length;
    tableRef.value?.setAdaptive();
  }

  function onSelectionCancel() {
    selectedNum.value = 0;
    tableRef.value?.getTableRef()?.clearSelection();
  }

  onMounted(() => onSearch());

  return {
    form, formRef, loading, columns, dataList, pagination,
    selectedNum, isAdmin, canEdit,
    detailVisible, detailRow, detailLoading, openDetail,
    drawerVisible, drawerTitle, drawerFormInline, dialogFormRef, handleDrawerSure,
    onSearch, resetForm, openDialog, handleDelete,
    handleSizeChange, handleCurrentChange,
    handleSelectionChange, onSelectionCancel,
    CATEGORIES, LEVELS, STATUS_MAP
  };
}
