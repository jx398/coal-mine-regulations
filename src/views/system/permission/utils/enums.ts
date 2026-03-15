// 权限类型枚举
export enum PermissionType {
  /** 菜单 */
  MENU = 1,
  /** 按钮/API */
  BUTTON = 2
}

// 权限类型选项
export const permissionTypeOptions = [
  { label: "菜单", value: PermissionType.MENU },
  { label: "按钮/API", value: PermissionType.BUTTON }
];

// HTTP方法选项
export const httpMethodOptions = [
  { label: "GET", value: "GET" },
  { label: "POST", value: "POST" },
  { label: "PUT", value: "PUT" },
  { label: "DELETE", value: "DELETE" },
  { label: "PATCH", value: "PATCH" }
];

// 状态选项
export const statusOptions = [
  { label: "启用", value: 1 },
  { label: "禁用", value: 0 }
];
