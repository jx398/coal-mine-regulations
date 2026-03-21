import { http } from "@/utils/http";

export type KbCategoryType = 'books' | 'courseware' | 'videos' | 'audios' | 'regulations';

export interface KbCategoryItem {
  id?: number;
  type: KbCategoryType;
  name: string;
  sort?: number;
  remark?: string;
  createTime?: number;
}

type KbCategoryResult = {
  code: number;
  message: string;
  data?: KbCategoryItem[];
};

type KbCategoryItemResult = {
  code: number;
  message: string;
  data?: Record<string, any>;
};

/** 获取分类列表（可按 type 过滤） */
export const getKbCategories = (type?: KbCategoryType) => {
  return http.request<KbCategoryResult>("get", "/kb-categories", {
    params: type ? { type } : undefined
  });
};

/** 新增分类 */
export const addKbCategory = (data: Omit<KbCategoryItem, 'id' | 'createTime'>) => {
  return http.request<KbCategoryItemResult>("post", "/kb-categories", { data });
};

/** 修改分类 */
export const updateKbCategory = (id: number, data: Partial<KbCategoryItem>) => {
  return http.request<KbCategoryItemResult>("put", `/kb-categories/${id}`, { data });
};

/** 删除分类 */
export const deleteKbCategory = (id: number) => {
  return http.request<KbCategoryItemResult>("delete", `/kb-categories/${id}`);
};
