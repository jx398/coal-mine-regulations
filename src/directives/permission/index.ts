import type { Directive, DirectiveBinding } from "vue";
import { useUserStoreHook } from "@/store/modules/user";

/**
 * 权限指令
 * @description 用于控制元素的显示/隐藏，基于用户权限
 * @example v-permission="'system:user:add'"
 * @example v-permission="['system:user:add', 'system:user:edit']"
 */
export const permission: Directive = {
  mounted(el: HTMLElement, binding: DirectiveBinding) {
    const { value } = binding;

    if (!value) {
      return;
    }

    const userStore = useUserStoreHook();
    const permissions = userStore.permissions || [];
    const roles = userStore.roles || [];

    // 超级管理员拥有所有权限
    if (roles.includes("admin")) {
      return;
    }

    let hasPermission = false;

    if (Array.isArray(value)) {
      // 数组形式：只要有其中一个权限即可
      hasPermission = value.some(permission =>
        permissions.some((p: any) => p.code === permission)
      );
    } else if (typeof value === "string") {
      // 字符串形式
      hasPermission = permissions.some((p: any) => p.code === value);
    }

    if (!hasPermission) {
      // 没有权限，移除元素
      el.parentNode?.removeChild(el);
    }
  }
};

/**
 * 角色指令
 * @description 用于控制元素的显示/隐藏，基于用户角色
 * @example v-role="'admin'"
 * @example v-role="['admin', 'common']"
 */
export const role: Directive = {
  mounted(el: HTMLElement, binding: DirectiveBinding) {
    const { value } = binding;

    if (!value) {
      return;
    }

    const userStore = useUserStoreHook();
    const roles = userStore.roles || [];

    let hasRole = false;

    if (Array.isArray(value)) {
      // 数组形式：只要有其中一个角色即可
      hasRole = value.some(role => roles.includes(role));
    } else if (typeof value === "string") {
      // 字符串形式
      hasRole = roles.includes(value);
    }

    if (!hasRole) {
      // 没有角色，移除元素
      el.parentNode?.removeChild(el);
    }
  }
};
