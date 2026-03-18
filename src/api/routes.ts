import { http } from "@/utils/http";

type Result = {
  code: number;
  message: string;
  data: Array<any>;
};

export const getAsyncRoutes = () => {
  return http.request<Result>("get", "/get-async-routes");
};

/** 获取所有菜单 path -> showLink 的映射，用于同步静态路由的显示状态 */
export const getMenuShowLinkMap = () => {
  return http.request<{ code: number; message: string; data: Record<string, boolean> }>(
    "get",
    "/menu/showlink-map"
  );
};

/** 获取所有菜单 path -> rank 的映射，用于同步静态路由的排序 */
export const getMenuRankMap = () => {
  return http.request<{ code: number; message: string; data: Record<string, number> }>(
    "get",
    "/menu/rank-map"
  );
};
