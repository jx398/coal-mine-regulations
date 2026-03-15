import { http } from "@/utils/http";

type Result = {
  code: number;
  message: string;
  data?: Array<any>;
};

type ResultTable = {
  code: number;
  message: string;
  data?: {
    /** 列表数据 */
    list: Array<any>;
    /** 总条目数 */
    total?: number;
    /** 每页显示条目个数 */
    pageSize?: number;
    /** 当前页数 */
    currentPage?: number;
  };
};

/** 获取系统管理-用户管理列表 */
export const getUserList = (data?: object) => {
  return http.request<ResultTable>("post", "/user", { data });
};
/** 新增用户 */
export const addUser = (data?: object) =>
  http.request<Result>("post", "/user/add", { data });
/** 修改用户 */
export const updateUser = (data?: object) =>
  http.request<Result>("post", "/user/update", { data });
/** 删除用户 */
export const deleteUser = (data?: object) =>
  http.request<Result>("post", "/user/delete", { data });
/** 修改用户状态 */
export const updateUserStatus = (data?: object) =>
  http.request<Result>("post", "/user/status", { data });
/** 重置密码 */
export const resetUserPassword = (data?: object) =>
  http.request<Result>("post", "/user/reset-password", { data });
/** 分配角色 */
export const assignUserRole = (data?: object) =>
  http.request<Result>("post", "/user/assign-role", { data });

/** 系统管理-用户管理-获取所有角色列表 */
export const getAllRoleList = () => {
  return http.request<Result>("get", "/list-all-role");
};

/** 系统管理-用户管理-根据userId，获取对应角色id列表（userId：用户id） */
export const getRoleIds = (data?: object) => {
  return http.request<Result>("post", "/list-role-ids", { data });
};

/** 获取系统管理-角色管理列表 */
export const getRoleList = (data?: object) => {
  return http.request<ResultTable>("post", "/role", { data });
};
/** 新增角色 */
export const addRole = (data?: object) =>
  http.request<Result>("post", "/role/add", { data });
/** 修改角色 */
export const updateRole = (data?: object) =>
  http.request<Result>("post", "/role/update", { data });
/** 删除角色 */
export const deleteRole = (data?: object) =>
  http.request<Result>("post", "/role/delete", { data });
/** 修改角色状态 */
export const updateRoleStatus = (data?: object) =>
  http.request<Result>("post", "/role/status", { data });
/** 保存角色菜单权限 */
export const saveRoleMenu = (data?: object) =>
  http.request<Result>("post", "/role/save-menu", { data });

/** 获取系统管理-菜单管理列表 */
export const getMenuList = (data?: object) => {
  return http.request<Result>("post", "/menu", { data });
};
/** 新增菜单 */
export const addMenu = (data?: object) =>
  http.request<Result>("post", "/menu/add", { data });
/** 修改菜单 */
export const updateMenu = (data?: object) =>
  http.request<Result>("post", "/menu/update", { data });
/** 删除菜单 */
export const deleteMenu = (data?: object) =>
  http.request<Result>("post", "/menu/delete", { data });

/** 获取系统管理-部门管理列表 */
export const getDeptList = (data?: object) => {
  return http.request<Result>("post", "/dept", { data });
};
/** 新增部门 */
export const addDept = (data?: object) =>
  http.request<Result>("post", "/dept/add", { data });
/** 修改部门 */
export const updateDept = (data?: object) =>
  http.request<Result>("post", "/dept/update", { data });
/** 删除部门 */
export const deleteDept = (data?: object) =>
  http.request<Result>("post", "/dept/delete", { data });

/** 获取系统监控-在线用户列表 */
export const getOnlineLogsList = (data?: object) => {
  return http.request<ResultTable>("post", "/online-logs", { data });
};
/** 强制下线（删除在线用户记录） */
export const deleteOnlineLogs = (data?: object) =>
  http.request<Result>("post", "/online-logs/delete", { data });
/** 清空在线用户 */
export const clearOnlineLogs = () =>
  http.request<Result>("post", "/online-logs/clear");

/** 获取系统监控-登录日志列表 */
export const getLoginLogsList = (data?: object) => {
  return http.request<ResultTable>("post", "/login-logs", { data });
};
/** 批量删除登录日志 */
export const deleteLoginLogs = (data?: object) =>
  http.request<Result>("post", "/login-logs/delete", { data });
/** 清空登录日志 */
export const clearLoginLogs = () =>
  http.request<Result>("post", "/login-logs/clear");

/** 获取系统监控-操作日志列表 */
export const getOperationLogsList = (data?: object) => {
  return http.request<ResultTable>("post", "/operation-logs", { data });
};
/** 批量删除操作日志 */
export const deleteOperationLogs = (data?: object) =>
  http.request<Result>("post", "/operation-logs/delete", { data });
/** 清空操作日志 */
export const clearOperationLogs = () =>
  http.request<Result>("post", "/operation-logs/clear");

/** 获取系统监控-系统日志列表 */
export const getSystemLogsList = (data?: object) => {
  return http.request<ResultTable>("post", "/system-logs", { data });
};
/** 批量删除系统日志 */
export const deleteSystemLogs = (data?: object) =>
  http.request<Result>("post", "/system-logs/delete", { data });
/** 清空系统日志 */
export const clearSystemLogs = () =>
  http.request<Result>("post", "/system-logs/clear");

/** 获取系统监控-系统日志-根据 id 查日志详情 */
export const getSystemLogsDetail = (data?: object) => {
  return http.request<Result>("post", "/system-logs-detail", { data });
};

/** 获取角色管理-权限-菜单权限 */
export const getRoleMenu = (data?: object) => {
  return http.request<Result>("post", "/role-menu", { data });
};

/** 获取角色管理-权限-菜单权限-根据角色 id 查对应菜单 */
export const getRoleMenuIds = (data?: object) => {
  return http.request<Result>("post", "/role-menu-ids", { data });
};

/** 获取系统管理-权限管理列表 */
export const getPermissionList = (data?: object) => {
  return http.request<ResultTable>("post", "/permission", { data });
};
/** 获取权限树 */
export const getPermissionTree = () => {
  return http.request<Result>("get", "/permission/tree");
};
/** 获取所有权限（扁平列表） */
export const getAllPermissionList = () => {
  return http.request<Result>("get", "/permission/list-all");
};
/** 新增权限 */
export const addPermission = (data?: object) =>
  http.request<Result>("post", "/permission/add", { data });
/** 修改权限 */
export const updatePermission = (data?: object) =>
  http.request<Result>("post", "/permission/update", { data });
/** 删除权限 */
export const deletePermission = (data?: object) =>
  http.request<Result>("post", "/permission/delete", { data });
/** 批量删除权限 */
export const batchDeletePermission = (data?: object) =>
  http.request<Result>("post", "/permission/batch-delete", { data });
/** 获取角色的权限列表 */
export const getRolePermissions = (data?: object) =>
  http.request<Result>("post", "/role-permissions", { data });
/** 为角色分配权限 */
export const assignRolePermissions = (data?: object) =>
  http.request<Result>("post", "/role/assign-permissions", { data });
/** 获取用户的所有权限 */
export const getUserPermissions = (data?: object) =>
  http.request<Result>("post", "/user-permissions", { data });
/** 检查用户是否有某个权限 */
export const checkPermission = (data?: object) =>
  http.request<Result>("post", "/check-permission", { data });
