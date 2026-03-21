import { http } from "@/utils/http";

export interface RegulationItem {
  id?: number;
  title: string;
  category: string;
  level: string;
  docNumber?: string;
  issueOrg?: string;
  issueDate?: string;
  effectDate?: string;
  status: number;
  summary?: string;
  content?: string;
  contentSnippet?: string;
  contentMatchCount?: number;
  attachUrl?: string;
  attachName?: string;
  dept_id?: number;
  dept_name?: string;
  createdBy?: string;
  createTime?: number;
  updateTime?: number;
}

export interface CategoryItem {
  id?: number;
  name: string;
  sort?: number;
  remark?: string;
  parentId?: number;
  createTime?: number;
  children?: CategoryItem[];
}

type ResultList = {
  code: number;
  message: string;
  data?: {
    list: RegulationItem[];
    total: number;
    pageSize: number;
    currentPage: number;
  };
};

type ResultItem = {
  code: number;
  message: string;
  data?: RegulationItem | Record<string, any>;
};

type ResultCategories = {
  code: number;
  message: string;
  data?: CategoryItem[];
};

/** 获取法规列表 */
export const getRegulationList = (params?: object) => {
  return http.request<ResultList>("get", "/regulations", { params });
};

/** 获取法规详情 */
export const getRegulationDetail = (id: number) => {
  return http.request<ResultItem>("get", `/regulations/${id}`);
};

/** 分段获取法规正文（page 从 0 开始） */
export const getRegulationContentChunk = (id: number, page: number) => {
  return http.request<{
    code: number; message: string;
    data?: { chunk: string; page: number; total: number; hasMore: boolean };
  }>("get", `/regulations/${id}/content`, { params: { page } });
};

/** 新增法规 */
export const addRegulation = (data?: object) => {
  return http.request<ResultItem>("post", "/regulations", { data });
};

/** 修改法规 */
export const updateRegulation = (id: number, data?: object) => {
  return http.request<ResultItem>("put", `/regulations/${id}`, { data });
};

/** 删除法规 */
export const deleteRegulation = (id: number) => {
  return http.request<ResultItem>("delete", `/regulations/${id}`);
};

/** 获取分类列表 */
export const getCategoryList = () => {
  return http.request<ResultCategories>("get", "/kb-categories", { params: { type: 'regulations' } });
};

/** 获取分类树形列表 */
export const getCategoryTree = () => {
  return http.request<ResultCategories>("get", "/kb-categories", { params: { type: 'regulations', tree: 1 } });
};

/** 新增分类 */
export const addCategory = (data?: object) => {
  return http.request<ResultItem>("post", "/kb-categories", { data: { ...data as any, type: 'regulations' } });
};

/** 修改分类 */
export const updateCategory = (id: number, data?: object) => {
  return http.request<ResultItem>("put", `/kb-categories/${id}`, { data });
};

/** 删除分类 */
export const deleteCategory = (id: number) => {
  return http.request<ResultItem>("delete", `/kb-categories/${id}`);
};

/** 批量更新分类排序（暂不支持，保留兼容） */
export const updateCategorySort = (items: { id: number; sort: number }[]) => {
  return http.request<ResultItem>("post", "/regulation-categories/sort", { data: { items } });
};

/** 获取操作日志 */
export const getOperationLogs = (params?: object) => {
  return http.request<ResultList>("get", "/operation-logs", { params });
};

/** 获取系统日志 */
export const getSystemLogs = (params?: object) => {
  return http.request<ResultList>("get", "/system-logs", { params });
};
