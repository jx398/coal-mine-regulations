import { defineStore } from "pinia";
import { store } from "@/store";
import { ref } from "vue";
import {
  getWatermarkConfig,
  saveWatermarkConfig,
  type WatermarkConfig
} from "@/api/watermark";

const DEFAULT_CONFIG: WatermarkConfig = {
  enabled: true,
  text: "内部文件 请勿外传",
  color: "rgba(0,0,0,0.12)",
  fontSize: 16,
  rotate: -25,
  opacity: 0.15,
  width: 200,
  height: 100
};

export const useWatermarkStore = defineStore("watermark", () => {
  const config = ref<WatermarkConfig>({ ...DEFAULT_CONFIG });
  const loaded = ref(false);

  async function fetchConfig() {
    try {
      const res = await getWatermarkConfig();
      if (res.code === 0 && res.data) {
        config.value = res.data;
      }
    } catch {
      // 使用默认值
    } finally {
      loaded.value = true;
    }
  }

  async function updateConfig(partial: Partial<WatermarkConfig>) {
    const next = { ...config.value, ...partial };
    const res = await saveWatermarkConfig(next);
    if (res.code === 0) {
      config.value = next;
    }
    return res;
  }

  return { config, loaded, fetchConfig, updateConfig };
});

export function useWatermarkStoreHook() {
  return useWatermarkStore(store);
}
