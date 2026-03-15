import { http } from "@/utils/http";

export interface AiSource {
  id: number;
  title: string;
  category: string;
  level: string;
}

export interface AiStatusResult {
  code: number;
  data?: {
    online: boolean;
    models: string[];
    defaultModel: string;
  };
}

export interface AiSearchResult {
  code: number;
  data?: Array<{
    id: number;
    title: string;
    category: string;
    level: string;
    summary: string;
    score: number;
  }>;
}

export interface AiProvider {
  id: string;
  name: string;
  available: boolean;
  defaultModel: string;
  models: string[];
}

export interface AiProvidersResult {
  code: number;
  data?: AiProvider[];
}

/** 获取所有可用 AI 提供商 */
export const getAiProviders = () =>
  http.request<AiProvidersResult>("get", "/ai/providers");

/** 检测 Ollama 是否在线，返回可用模型 */
export const getAiStatus = () =>
  http.request<AiStatusResult>("get", "/ai/status");

/** 仅检索相关法规，不调用 LLM */
export const searchRelatedRegulations = (q: string) =>
  http.request<AiSearchResult>("get", "/ai/search", { params: { q } });

/**
 * 流式问答：返回 EventSource 对象
 * 由于 axios 不支持 SSE，直接使用 fetch + ReadableStream
 */
export function askAiStream(
  question: string,
  model: string,
  history: Array<{ role: string; content: string }>,
  options: {
    onSources?: (sources: AiSource[]) => void;
    onChunk?: (text: string) => void;
    onDone?: (sources: AiSource[]) => void;
    onError?: (msg: string) => void;
  },
  provider = "ollama"
): AbortController {
  const controller = new AbortController();

  // 获取 token
  import("@/utils/auth").then(({ getToken, formatToken }) => {
    const tokenData = getToken();
    const authHeader = tokenData?.accessToken
      ? formatToken(tokenData.accessToken)
      : "";

    fetch("/api/ai/ask", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {})
      },
      body: JSON.stringify({ question, model, history, provider }),
      signal: controller.signal
    })
      .then(async res => {
        if (!res.ok) {
          options.onError?.("请求失败：" + res.status);
          return;
        }
        const reader = res.body?.getReader();
        if (!reader) {
          options.onError?.("不支持流式响应");
          return;
        }
        const decoder = new TextDecoder();
        let buf = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });

          // 解析 SSE 格式：event: xxx\ndata: {...}\n\n
          const parts = buf.split("\n\n");
          buf = parts.pop() ?? "";

          for (const part of parts) {
            const lines = part.trim().split("\n");
            let event = "";
            let data = "";
            for (const line of lines) {
              if (line.startsWith("event: ")) event = line.slice(7).trim();
              else if (line.startsWith("data: ")) data = line.slice(6).trim();
            }
            if (!data) continue;
            try {
              const json = JSON.parse(data);
              if (event === "sources") options.onSources?.(json.sources);
              else if (event === "chunk") options.onChunk?.(json.text);
              else if (event === "done") options.onDone?.(json.sources);
              else if (event === "error") options.onError?.(json.message);
            } catch (_) {}
          }
        }
      })
      .catch(err => {
        if (err.name !== "AbortError") {
          options.onError?.(err.message);
        }
      });
  });

  return controller;
}
