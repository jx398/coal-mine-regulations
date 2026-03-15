import { useUserStoreHook } from "@/store/modules/user";

/**
 * 检查用户是否有某个权限
 * @param permissionCode 权限编码
 * @returns boolean
 */
export function hasPermission(permissionCode: string): boolean {
  const userStore = useUserStoreHook();
  const permissions = userStore.permissions || [];
  const roles = userStore.roles || [];

  // 超级管理员拥有所有权限
  if (roles.includes("admin")) {
    return true;
  }

  return permissions.some((p: any) => p.code === permissionCode);
}

/**
 * 检查用户是否有某些权限中的任意一个
 * @param permissionCodes 权限编码数组
 * @returns boolean
 */
export function hasAnyPermission(permissionCodes: string[]): boolean {
  return permissionCodes.some(code => hasPermission(code));
}

/**
 * 检查用户是否拥有所有指定权限
 * @param permissionCodes 权限编码数组
 * @returns boolean
 */
export function hasAllPermissions(permissionCodes: string[]): boolean {
  return permissionCodes.every(code => hasPermission(code));
}

/**
 * 检查用户是否有某个角色
 * @param roleCode 角色编码
 * @returns boolean
 */
export function hasRole(roleCode: string): boolean {
  const userStore = useUserStoreHook();
  const roles = userStore.roles || [];
  return roles.includes(roleCode);
}

/**
 * 检查用户是否有某些角色中的任意一个
 * @param roleCodes 角色编码数组
 * @returns boolean
 */
export function hasAnyRole(roleCodes: string[]): boolean {
  return roleCodes.some(code => hasRole(code));
}

/**
 * 检查用户是否拥有所有指定角色
 * @param roleCodes 角色编码数组
 * @returns boolean
 */
export function hasAllRoles(roleCodes: string[]): boolean {
  return roleCodes.every(code => hasRole(code));
}

/**
 * 获取用户所有权限编码列表
 * @returns string[]
 */
export function getPermissionCodes(): string[] {
  const userStore = useUserStoreHook();
  const permissions = userStore.permissions || [];
  return permissions.map((p: any) => p.code);
}

/**
 * 获取用户所有角色编码列表
 * @returns string[]
 */
export function getRoleCodes(): string[] {
  const userStore = useUserStoreHook();
  return userStore.roles || [];
}
