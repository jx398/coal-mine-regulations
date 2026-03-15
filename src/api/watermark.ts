import { http } from "@/utils/http";

export interface WatermarkConfig {
  id?: number;
  enabled: boolean;
  text: string;
  color: string;
  fontSize: number;
  rotate: number;
  opacity: number;
  width: number;
  height: number;
}

type WatermarkResult = {
  code: number;
  message: string;
  data: WatermarkConfig | null;
};

/** 获取水印配置 */
export const getWatermarkConfig = () =>
  http.request<WatermarkResult>("get", "/watermark-config");

/** 保存水印配置 */
export const saveWatermarkConfig = (data: Partial<WatermarkConfig>) =>
  http.request<{ code: number; message: string; data: object }>(
    "post",
    "/watermark-config/save",
    { data }
  );
