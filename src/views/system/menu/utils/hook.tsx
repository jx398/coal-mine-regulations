import editForm from "../form.vue";
import { handleTree } from "@/utils/tree";
import { message } from "@/utils/message";
import { getMenuList, addMenu, updateMenu, deleteMenu } from "@/api/system";
import {
  getAsyncRoutes,
  getMenuShowLinkMap,
  getMenuRankMap
} from "@/api/routes";
import { transformI18n } from "@/plugins/i18n";
import { addDialog } from "@/components/ReDialog";
import { reactive, ref, onMounted, h } from "vue";
import type { FormItemProps } from "../utils/types";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { cloneDeep, isAllEmpty, deviceDetection } from "@pureadmin/utils";
import { ElMessageBox } from "element-plus";
import Sortable from "sortablejs";
import { usePermissionStoreHook } from "@/store/modules/permission";
import { filterTree, filterNoPermissionTree, ascending } from "@/router/utils";

export function useMenu() {
  const form = reactive({
    title: ""
  });

  const formRef = ref();
  const tableRef = ref();
  const dataList = ref([]);
  const loading = ref(true);
  // 排序方向：asc 升序，desc 降序
  const rankOrder = ref<"asc" | "desc">("asc");
  let sortableInstance: Sortable | null = null;

  const getMenuType = (type, text = false) => {
    switch (type) {
      case 0:
        return text ? "菜单" : "primary";
      case 1:
        return text ? "iframe" : "warning";
      case 2:
        return text ? "外链" : "danger";
      case 3:
        return text ? "按钮" : "info";
    }
  };

  /** 递归在完整菜单树中按 path 更新 meta.showLink */
  function patchShowLink(
    tree: any[],
    targetPath: string,
    showLink: boolean
  ): boolean {
    for (const node of tree) {
      if (node.path === targetPath) {
        if (!node.meta) node.meta = {};
        node.meta.showLink = showLink;
        return true;
      }
      if (
        node.children?.length &&
        patchShowLink(node.children, targetPath, showLink)
      )
        return true;
    }
    return false;
  }

  /** 切换隐藏状态，直接调接口保存，并同步左侧菜单栏 */
  async function handleToggleShowLink(row) {
    const newVal = !row.showLink;
    const res = await updateMenu({ ...row, showLink: newVal });
    if (res.code !== 0) {
      message(res.message || "操作失败", { type: "error" });
      return;
    }
    row.showLink = newVal;

    // 重新拉取动态路由 + showLink 映射，重建完整菜单树（含静态路由节点的显示/隐藏）
    const store = usePermissionStoreHook();
    Promise.all([getAsyncRoutes(), getMenuShowLinkMap(), getMenuRankMap()])
      .then(([routesRes, mapRes, rankRes]) => {
        const routes = routesRes.code === 0 ? routesRes.data : [];
        const map = mapRes.code === 0 ? mapRes.data : undefined;
        const rankMap = rankRes.code === 0 ? rankRes.data : undefined;
        store.handleWholeMenus(routes, map, rankMap);
      })
      .catch(() => {});

    message(
      `已${newVal ? "显示" : "隐藏"}菜单「${transformI18n(row.title)}」`,
      { type: "success" }
    );
  }

  const columns: TableColumnList = [
    {
      width: 45,
      fixed: "left",
      cellRenderer: ({ row }) =>
        !row.parentId || row.parentId === 0 ? (
          <iconify-icon-online
            icon="icon-park-outline:drag"
            class="drag-handle cursor-grab text-base text-(--el-text-color-placeholder) hover:text-(--el-color-primary) transition-colors"
            title="拖拽调整顺序"
            data-id={row.id}
          />
        ) : null
    },
    {
      label: "序号",
      align: "center",
      width: 70,
      /* 方案一：如果框架支持 index 类型 */
      // type: "index",

      /* 方案二：手动渲染序号（更通用） */
      cellRenderer: ({ index }) => <span>{index + 1}</span>
    },
    {
      label: "菜单名称",
      prop: "title",
      align: "left",
      cellRenderer: ({ row }) => (
        <>
          <span class="inline-block mr-1">
            {h(useRenderIcon(row.icon), { style: { paddingTop: "1px" } })}
          </span>
          <span>{transformI18n(row.title)}</span>
        </>
      )
    },
    {
      label: "菜单类型",
      prop: "menuType",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={getMenuType(row.menuType)}
          effect="plain"
        >
          {getMenuType(row.menuType, true)}
        </el-tag>
      )
    },
    { label: "路由路径", prop: "path" },
    {
      label: "组件路径",
      prop: "component",
      formatter: ({ path, component }) =>
        isAllEmpty(component) ? path : component
    },
    { label: "权限标识", prop: "auths" },
    { label: "角色权限", prop: "roles", minWidth: 120 },
    {
      label: "排序",
      prop: "rank",
      width: 100,
      sortable: true,
      headerRenderer: () => (
        <span
          class="cursor-pointer select-none flex-c   gap-1"
          onClick={toggleRankOrder}
        >
          排序
          <span class="text-xs">{rankOrder.value === "asc" ? "↑" : "↓"}</span>
        </span>
      )
    },
    {
      label: "隐藏",
      prop: "showLink",
      width: 90,
      cellRenderer: ({ row }) => (
        <el-switch
          modelValue={!row.showLink}
          size="small"
          inline-prompt
          active-text="是"
          inactive-text="否"
          onChange={() => handleToggleShowLink(row)}
        />
      )
    },
    { label: "操作", fixed: "right", width: 210, slot: "operation" }
  ];

  function handleSelectionChange(val) {
    console.log("handleSelectionChange", val);
  }

  function resetForm(formEl) {
    if (!formEl) return;
    formEl.resetFields();
    onSearch();
  }

  /** 对树形数据按 rank 排序（递归） */
  function sortTreeByRank(list: any[], order: "asc" | "desc") {
    if (!list || !list.length) return list;
    list.sort((a, b) => {
      const ra = a.rank ?? 9999;
      const rb = b.rank ?? 9999;
      return order === "asc" ? ra - rb : rb - ra;
    });
    list.forEach(item => {
      if (item.children?.length) sortTreeByRank(item.children, order);
    });
    return list;
  }

  /** 点击排序列标题，切换升/降序 */
  function toggleRankOrder() {
    rankOrder.value = rankOrder.value === "asc" ? "desc" : "asc";
    dataList.value = sortTreeByRank([...dataList.value], rankOrder.value);
  }

  async function onSearch() {
    loading.value = true;
    const { code, data } = await getMenuList();
    if (code === 0) {
      let newData = data;
      if (!isAllEmpty(form.title)) {
        newData = newData.filter(item =>
          transformI18n(item.title).includes(form.title)
        );
      }
      const tree = handleTree(newData);
      dataList.value = sortTreeByRank(tree, rankOrder.value);
    }
    setTimeout(() => {
      loading.value = false;
    }, 500);
  }

  /** 初始化行拖拽（仅顶层行，rank 意义在顶层） */
  function initRowDrag(tbodyEl: HTMLElement) {
    if (sortableInstance) {
      sortableInstance.destroy();
      sortableInstance = null;
    }
    sortableInstance = Sortable.create(tbodyEl, {
      animation: 200,
      handle: ".drag-handle",
      ghostClass: "sortable-ghost",
      onEnd: async ({ item, newIndex, oldIndex }) => {
        if (newIndex === oldIndex) return;
        // 只取顶层菜单（parentId === 0）
        const topList = dataList.value.filter(
          (m: any) => !m.parentId || m.parentId === 0
        );
        // 根据被拖动行的 data-id 找到对应项
        const dragId = Number(
          item.querySelector("[data-id]")?.getAttribute("data-id") ?? 0
        );
        const dragItem = topList.find((m: any) => m.id === dragId);
        if (!dragItem) {
          // 兜底：按 DOM 索引操作
          const moved = topList.splice(oldIndex, 1)[0];
          topList.splice(newIndex, 0, moved);
        } else {
          const fromIdx = topList.indexOf(dragItem);
          topList.splice(fromIdx, 1);
          topList.splice(newIndex, 0, dragItem);
        }
        // 重新分配 rank 并批量保存
        const updates: Promise<any>[] = [];
        topList.forEach((item: any, idx: number) => {
          const newRank = (idx + 1) * 10; // 步长10，便于插入
          if (item.rank !== newRank) {
            item.rank = newRank;
            updates.push(updateMenu({ ...item }));
          }
        });
        if (updates.length) {
          await Promise.all(updates);
          message("排序已保存", { type: "success" });
          onSearch(); // 刷新列表
        }
      }
    });
  }

  function formatHigherMenuOptions(treeList) {
    if (!treeList || !treeList.length) return;
    const newTreeList = [];
    for (let i = 0; i < treeList.length; i++) {
      treeList[i].title = transformI18n(treeList[i].title);
      formatHigherMenuOptions(treeList[i].children);
      newTreeList.push(treeList[i]);
    }
    return newTreeList;
  }

  function openDialog(title = "新增", row?: FormItemProps) {
    addDialog({
      title: `${title}菜单`,
      props: {
        formInline: {
          menuType: row?.menuType ?? 0,
          higherMenuOptions: formatHigherMenuOptions(cloneDeep(dataList.value)),
          parentId: row?.parentId ?? 0,
          id: row?.id ?? undefined,
          title: row?.title ?? "",
          name: row?.name ?? "",
          path: row?.path ?? "",
          component: row?.component ?? "",
          rank: row?.rank ?? 99,
          redirect: row?.redirect ?? "",
          icon: row?.icon ?? "",
          extraIcon: row?.extraIcon ?? "",
          enterTransition: row?.enterTransition ?? "",
          leaveTransition: row?.leaveTransition ?? "",
          activePath: row?.activePath ?? "",
          auths: row?.auths ?? "",
          roles: row?.roles ?? "",
          frameSrc: row?.frameSrc ?? "",
          frameLoading: row?.frameLoading ?? true,
          keepAlive: row?.keepAlive ?? false,
          hiddenTag: row?.hiddenTag ?? false,
          fixedTag: row?.fixedTag ?? false,
          showLink: row?.showLink ?? true,
          showParent: row?.showParent ?? false
        }
      },
      width: "45%",
      draggable: true,
      fullscreen: deviceDetection(),
      fullscreenIcon: true,
      closeOnClickModal: false,
      contentRenderer: () => h(editForm, { ref: formRef, formInline: null }),
      beforeSure: (done, { options }) => {
        const FormRef = formRef.value.getRef();
        const curData = options.props.formInline as FormItemProps;
        function chores(res) {
          if (res.code !== 0) {
            message(res.message || "操作失败", { type: "error" });
            return;
          }
          message(`${title}菜单「${transformI18n(curData.title)}」成功`, {
            type: "success"
          });
          done();
          onSearch();
        }
        FormRef.validate(valid => {
          if (valid) {
            if (title === "新增") {
              addMenu(curData).then(chores);
            } else {
              updateMenu(curData).then(chores);
            }
          }
        });
      }
    });
  }

  function handleDelete(row) {
    ElMessageBox.confirm(
      `确认要删除菜单「<strong>${transformI18n(row.title)}</strong>」吗？`,
      "系统提示",
      {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning",
        dangerouslyUseHTMLString: true,
        draggable: true
      }
    )
      .then(async () => {
        const res = await deleteMenu({ id: row.id });
        if (res.code !== 0) {
          message(res.message || "删除失败", { type: "error" });
          return;
        }
        message(`删除菜单「${transformI18n(row.title)}」成功`, {
          type: "success"
        });
        onSearch();
      })
      .catch(() => {});
  }

  onMounted(() => {
    onSearch();
  });

  return {
    form,
    loading,
    columns,
    dataList,
    tableRef,
    rankOrder,
    onSearch,
    resetForm,
    openDialog,
    handleDelete,
    handleSelectionChange,
    initRowDrag,
    toggleRankOrder
  };
}
