// 权限类型定义

interface PermissionItemProps {
  /** 权限ID */
  id?: number;
  /** 父权限ID */
  parentId?: number;
  /** 权限名称 */
  name: string;
  /** 权限编码 */
  code: string;
  /** 权限类型：1=菜单，2=按钮/API */
  type: number;
  /** HTTP方法 */
  method?: string;
  /** 路由路径或API路径 */
  path?: string;
  /** 前端组件路径 */
  component?: string;
  /** 图标 */
  icon?: string;
  /** 排序 */
  sort?: number;
  /** 状态：1=启用，0=禁用 */
  status?: number;
  /** 备注 */
  remark?: string;
  /** 创建时间 */
  createTime?: number;
  /** 更新时间 */
  updateTime?: number;
  /** 子权限 */
  children?: PermissionItemProps[];
}

interface FormItemProps {
  /** 权限ID */
  id?: number;
  /** 父权限ID */
  parentId: number;
  /** 权限名称 */
  name: string;
  /** 权限编码 */
  code: string;
  /** 权限类型 */
  type: number;
  /** HTTP方法 */
  method: string;
  /** 路径 */
  path: string;
  /** 组件 */
  component: string;
  /** 图标 */
  icon: string;
  /** 排序 */
  sort: number;
  /** 状态 */
  status: number;
  /** 备注 */
  remark: string;
}

interface FormProps {
  formInline: FormItemProps;
}

export type { PermissionItemProps, FormItemProps, FormProps };
