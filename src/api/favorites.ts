import { http } from "@/utils/http";

/** 获取当前用户收藏列表 */
export const getFavorites = () =>
  http.request<{ code: number; data: any[] }>("get", "/favorites");

/** 收藏法规 */
export const addFavorite = (id: number) =>
  http.request<{ code: number; message: string }>("post", `/favorites/${id}`);

/** 取消收藏 */
export const removeFavorite = (id: number) =>
  http.request<{ code: number; message: string }>("delete", `/favorites/${id}`);

/** 检查是否已收藏 */
export const checkFavorite = (id: number) =>
  http.request<{ code: number; data: { favorited: boolean } }>("get", `/favorites/check/${id}`);
