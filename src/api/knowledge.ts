import { http } from "@/utils/http";

export type KbResourceType = 'books' | 'courseware' | 'videos' | 'audios';

export interface KbResourceItem {
  id?: number;
  title: string;
  author?: string;
  category?: string;
  description?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  duration?: number;
  coverUrl?: string;
  sort?: number;
  status?: number;
  createdBy?: string;
  createTime?: number;
  updateTime?: number;
}

type KbResultList = {
  code: number;
  message: string;
  data?: {
    list: KbResourceItem[];
    total: number;
    pageSize: number;
    currentPage: number;
  };
};

type KbResultItem = {
  code: number;
  message: string;
  data?: KbResourceItem | Record<string, any>;
};

/** 获取资源列表 */
export const getKbResourceList = (type: KbResourceType, params?: object) => {
  return http.request<KbResultList>("get", `/kb/${type}`, { params });
};

/** 获取资源详情 */
export const getKbResourceDetail = (type: KbResourceType, id: number) => {
  return http.request<KbResultItem>("get", `/kb/${type}/${id}`);
};

/** 新增资源 */
export const addKbResource = (type: KbResourceType, data: object) => {
  return http.request<KbResultItem>("post", `/kb/${type}`, { data });
};

/** 修改资源 */
export const updateKbResource = (type: KbResourceType, id: number, data: object) => {
  return http.request<KbResultItem>("put", `/kb/${type}/${id}`, { data });
};

/** 删除资源 */
export const deleteKbResource = (type: KbResourceType, id: number) => {
  return http.request<KbResultItem>("delete", `/kb/${type}/${id}`);
};

/** 将 Office 文档转换为 PDF */
export const convertToPdf = (fileUrl: string) => {
  return http.request<{ code: number; message: string; data?: { url: string } }>(
    "post",
    "/convert/pdf",
    { data: { fileUrl } }
  );
};
