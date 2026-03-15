<script setup lang="ts">
import { ref, nextTick, onMounted, onUnmounted } from "vue";
import { getAiStatus, getAiProviders, askAiStream, type AiSource, type AiProvider } from "@/api/ai";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Send from "~icons/ri/send-plane-fill";
import Stop from "~icons/ri/stop-circle-line";
import Clear from "~icons/ri/delete-bin-6-line";
import Setting from "~icons/ri/settings-3-line";

defineOptions({ name: "RegulationsAiChat" });

interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
  sources?: AiSource[];
  loading?: boolean;
  thinking?: boolean;
  error?: boolean;
}

const messages = ref<Message[]>([]);
const inputText = ref("");
const isStreaming = ref(false);
const ollamaOnline = ref<boolean | null>(null);
const availableModels = ref<string[]>([]);
const selectedModel = ref("");
const showSetting = ref(false);
const messagesEndRef = ref<HTMLDivElement | null>(null);
const inputRef = ref<any>(null);
let abortController: AbortController | null = null;
let msgIdCounter = 0;

// Provider 相关
const providers = ref<AiProvider[]>([]);
const selectedProvider = ref("ollama");

const suggestedQuestions = [
  "煤矿安全规程对瓦斯检测有哪些规定？",
  "顶板事故的预防措施有哪些？",
  "煤矿发生火灾时应急处置流程是什么？",
  "矿山安全法对从业人员权利有哪些保障？",
  "煤矿重大事故隐患判定标准是什么？"
];

onMounted(init);
onUnmounted(() => abortController?.abort());

async function init() {
  // 加载所有提供商
  try {
    const res = await getAiProviders();
    if (res.code === 0 && res.data) {
      providers.value = res.data;
      // 优先选 deepseek（如可用），否则 ollama
      const deepseek = res.data.find(p => p.id === 'deepseek' && p.available);
      selectedProvider.value = deepseek ? 'deepseek' : 'ollama';
      await onProviderChange(selectedProvider.value);
    }
  } catch {
    await checkOllamaStatus();
  }
}

async function onProviderChange(providerId: string) {
  selectedProvider.value = providerId;
  const provider = providers.value.find(p => p.id === providerId);
  if (!provider) return;
  if (providerId === 'ollama') {
    await checkOllamaStatus();
  } else {
    // DeepSeek 等直接用提供商配置的模型列表
    availableModels.value = provider.models;
    selectedModel.value = provider.defaultModel;
    ollamaOnline.value = provider.available;
  }
}

async function checkOllamaStatus() {
  try {
    const res = await getAiStatus();
    if (res.code === 0 && res.data) {
      ollamaOnline.value = res.data.online;
      availableModels.value = res.data.models;
      selectedModel.value = res.data.models.includes(res.data.defaultModel)
        ? res.data.defaultModel
        : (res.data.models[0] ?? res.data.defaultModel);
    } else {
      ollamaOnline.value = false;
    }
  } catch {
    ollamaOnline.value = false;
  }
}

function sendMessage(text?: string) {
  const question = (text ?? inputText.value).trim();
  if (!question || isStreaming.value) return;
  inputText.value = "";

  messages.value.push({ id: ++msgIdCounter, role: "user", content: question });

  const aiMsgId = ++msgIdCounter;
  messages.value.push({ id: aiMsgId, role: "assistant", content: "", loading: true });
  scrollToBottom();
  isStreaming.value = true;

  const history = messages.value
    .slice(0, -1)
    .filter(m => !m.loading && !m.error)
    .slice(-6)
    .map(m => ({ role: m.role, content: m.content }));

  const aiMsg = messages.value.find(m => m.id === aiMsgId)!;
  // 用于缓存思考过程（不显示在正文）
  let thinkBuf = "";
  let inThink = false;

  abortController = askAiStream(question, selectedModel.value, history, {
    onSources(sources) {
      aiMsg.sources = sources;
    },
    onChunk(text) {
      aiMsg.loading = false;
      // 处理 <think> 思考标签：缓存但不显示
      thinkBuf += text;
      // 检测思考结束标记
      if (thinkBuf.includes('</think>')) {
        const afterThink = thinkBuf.split('</think>').slice(1).join('</think>');
        thinkBuf = "";
        inThink = false;
        if (afterThink) {
          aiMsg.content += afterThink;
          scrollToBottom();
        }
      } else if (thinkBuf.includes('<think>') || inThink) {
        inThink = true;
        // 更新思考状态提示
        if (!aiMsg.content) aiMsg.thinking = true;
      } else {
        // 正常内容直接显示
        aiMsg.content += text;
        aiMsg.thinking = false;
        scrollToBottom();
      }
    },
    onDone(sources) {
      if (sources?.length) aiMsg.sources = sources;
      aiMsg.loading = false;
      aiMsg.thinking = false;
      isStreaming.value = false;
      abortController = null;
      nextTick(() => inputRef.value?.focus());
    },
    onError(msg) {
      aiMsg.loading = false;
      aiMsg.thinking = false;
      aiMsg.error = true;
      aiMsg.content = msg;
      isStreaming.value = false;
      abortController = null;
    }
  }, selectedProvider.value);
}

function stopStreaming() {
  abortController?.abort();
  abortController = null;
  isStreaming.value = false;
  const last = messages.value[messages.value.length - 1];
  if (last?.loading) { last.loading = false; last.content = "（已停止生成）"; }
}

function clearMessages() {
  if (isStreaming.value) stopStreaming();
  messages.value = [];
}

function handleEnter(e: KeyboardEvent) {
  if (e.shiftKey) return;
  e.preventDefault();
  sendMessage();
}

function scrollToBottom() {
  nextTick(() => messagesEndRef.value?.scrollIntoView({ behavior: "smooth" }));
}

function renderContent(text: string): string {
  if (!text) return "";
  return text
    .replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
    .replace(/`([^`]+)`/g, "<code class='inline-code'>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
}
</script>

<template>
  <div class="ai-chat-wrap">
    <!-- 顶栏 -->
    <div class="ai-header">
      <div class="flex items-center gap-3">
        <div class="ai-avatar-lg">
          <iconify-icon-offline icon="ri:robot-2-line" />
        </div>
        <div>
          <h2 class="ai-title">法规智能问答</h2>
          <p class="ai-subtitle">基于本地知识库 · {{ selectedProvider === 'deepseek' ? 'DeepSeek 大模型驱动' : 'Ollama 本地大模型驱动' }}</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <div
          class="status-pill"
          :class="ollamaOnline === true ? 'online' : ollamaOnline === false ? 'offline' : 'pending'"
        >
          <span class="dot" />
          {{ selectedProvider === 'deepseek'
            ? (ollamaOnline ? 'DeepSeek 可用' : 'DeepSeek 未配置')
            : (ollamaOnline === true ? 'Ollama 在线' : ollamaOnline === false ? 'Ollama 离线' : '检测中…') }}
        </div>
        <el-button v-if="messages.length" size="small" plain :icon="useRenderIcon(Clear)" @click="clearMessages">清空</el-button>
        <el-button size="small" plain :icon="useRenderIcon(Setting)" @click="showSetting = !showSetting" />
      </div>
    </div>

    <!-- 模型设置 -->
    <transition name="fade">
      <div v-if="showSetting" class="setting-bar">
        <span class="text-sm">AI 提供商：</span>
        <el-select v-model="selectedProvider" size="small" style="width:150px" @change="onProviderChange">
          <el-option v-for="p in providers" :key="p.id" :label="p.name" :value="p.id" :disabled="!p.available" />
          <el-option v-if="!providers.length" label="Ollama（本地）" value="ollama" />
        </el-select>
        <span class="text-sm ml-4">模型：</span>
        <el-select v-model="selectedModel" size="small" style="width:220px">
          <el-option v-for="m in availableModels" :key="m" :label="m" :value="m" />
          <el-option v-if="!availableModels.length" label="qwen2.5:7b" value="qwen2.5:7b" />
        </el-select>
        <span class="text-xs text-(--el-text-color-placeholder) ml-2">通过 <code>ollama pull qwen2.5:7b</code> 下载</span>
      </div>
    </transition>

    <!-- 消息体 -->
    <div class="ai-body">
      <!-- 空状态 -->
      <div v-if="!messages.length" class="empty-state">
        <iconify-icon-offline icon="ri:chat-ai-line" class="empty-icon" />
        <h3>您好，我是煤矿法律法规助手</h3>
        <p>我会检索本地知识库，基于相关法规为您解答</p>
        <div class="suggest-grid">
          <button
            v-for="q in suggestedQuestions"
            :key="q"
            class="suggest-btn"
            @click="sendMessage(q)"
          >
            <iconify-icon-offline icon="ri:question-answer-line" class="mr-1" />{{ q }}
          </button>
        </div>
      </div>

      <!-- 消息列表 -->
      <transition-group name="msg" tag="div">
        <div v-for="msg in messages" :key="msg.id" :class="['msg-row', msg.role]">
          <div :class="['msg-avatar', msg.role]">
            <iconify-icon-offline :icon="msg.role === 'assistant' ? 'ri:robot-2-line' : 'ri:user-3-line'" />
          </div>
          <div class="msg-body">
            <div :class="['bubble', msg.role, { error: msg.error }]">
              <div v-if="msg.loading" class="typing"><span/><span/><span/></div>
              <div v-else-if="msg.thinking && !msg.content" class="thinking-state">
                <iconify-icon-offline icon="ri:brain-line" class="animate-pulse mr-2 text-(--el-color-primary)" />
                <span class="text-sm text-(--el-text-color-secondary)">思考中…</span>
                <span class="typing ml-2"><span/><span/><span/></span>
              </div>
              <div v-else class="bubble-text" v-html="renderContent(msg.content)" />
            </div>
            <div v-if="msg.sources?.length" class="sources">
              <iconify-icon-offline icon="ri:book-2-line" class="mr-1 text-(--el-color-primary)" />
              <span class="text-xs text-(--el-text-color-secondary) mr-1">参考法规：</span>
              <el-tag
                v-for="s in msg.sources"
                :key="s.id"
                size="small"
                type="info"
                effect="plain"
                class="mr-1 mb-1"
              >{{ s.title }}</el-tag>
            </div>
          </div>
        </div>
      </transition-group>
      <div ref="messagesEndRef" />
    </div>

    <!-- 输入区 -->
    <div class="ai-footer">
      <div class="input-box">
        <el-input
          ref="inputRef"
          v-model="inputText"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 5 }"
          placeholder="输入问题，Enter 发送，Shift+Enter 换行…"
          resize="none"
          :maxlength="500"
          show-word-limit
          @keydown.enter="handleEnter"
        />
        <div class="input-actions">
          <el-button
            v-if="isStreaming"
            type="danger"
            :icon="useRenderIcon(Stop)"
            @click="stopStreaming"
          >停止生成</el-button>
          <el-button
            v-else
            type="primary"
            :icon="useRenderIcon(Send)"
            :disabled="!inputText.trim() || ollamaOnline === false"
            @click="sendMessage()"
          >发送</el-button>
        </div>
      </div>
      <p class="footer-note">
        <iconify-icon-offline icon="ri:information-line" class="mr-1" />AI 回答基于本地知识库，仅供参考，请以官方原文为准
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.ai-chat-wrap {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 140px);
  min-height: 500px;
  background: var(--el-bg-color);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 16px rgba(0,0,0,.06);
}

/* ── 顶栏 ── */
.ai-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--el-border-color-light);
  background: linear-gradient(135deg, var(--el-color-primary-light-9) 0%, var(--el-bg-color) 100%);
  flex-shrink: 0;
}
.ai-avatar-lg {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--el-color-primary);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  flex-shrink: 0;
}
.ai-title { font-size: 18px; font-weight: 700; margin: 0; }
.ai-subtitle { font-size: 12px; color: var(--el-text-color-secondary); margin: 2px 0 0; }

/* ── 状态胶囊 ── */
.status-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
  border: 1px solid;
  &.online  { color: var(--el-color-success); border-color: var(--el-color-success-light-5); background: var(--el-color-success-light-9); }
  &.offline { color: var(--el-color-danger);  border-color: var(--el-color-danger-light-5);  background: var(--el-color-danger-light-9);  }
  &.pending { color: var(--el-text-color-secondary); border-color: var(--el-border-color); background: var(--el-fill-color-light); }
  .dot {
    width: 7px; height: 7px; border-radius: 50%;
    background: currentColor;
    animation: pulse 1.5s infinite;
  }
}
@keyframes pulse {
  0%,100% { opacity: 1; } 50% { opacity: .3; }
}

/* ── 设置栏 ── */
.setting-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  background: var(--el-fill-color-light);
  border-bottom: 1px solid var(--el-border-color-light);
  flex-shrink: 0;
}

/* ── 消息体 ── */
.ai-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  scroll-behavior: smooth;
}

/* ── 空状态 ── */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 20px;
  gap: 8px;
  .empty-icon { font-size: 56px; color: var(--el-color-primary); opacity: .8; margin-bottom: 8px; }
  h3 { font-size: 18px; font-weight: 600; color: var(--el-text-color-primary); margin: 0; }
  p  { font-size: 14px; color: var(--el-text-color-secondary); margin: 0; }
}
.suggest-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
  margin-top: 20px;
  width: 100%;
  max-width: 700px;
}
.suggest-btn {
  text-align: left;
  padding: 10px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color);
  color: var(--el-text-color-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all .2s;
  display: flex;
  align-items: center;
  &:hover {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
    transform: translateY(-1px);
  }
}

/* ── 消息行 ── */
.msg-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  animation: msgIn .25s ease;
  &.user { flex-direction: row-reverse; }
}
@keyframes msgIn {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}
.msg-avatar {
  width: 36px; height: 36px;
  border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  font-size: 18px; flex-shrink: 0;
  &.assistant { background: var(--el-color-primary); color: #fff; }
  &.user      { background: var(--el-color-success-light-3); color: #fff; }
}
.msg-body { display: flex; flex-direction: column; gap: 6px; max-width: 72%; }
.msg-row.user .msg-body { align-items: flex-end; }

/* ── 气泡 ── */
.bubble {
  padding: 12px 16px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
  &.assistant {
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-light);
    border-top-left-radius: 4px;
  }
  &.user {
    background: var(--el-color-primary);
    color: #fff;
    border-top-right-radius: 4px;
  }
  &.error {
    background: var(--el-color-danger-light-9);
    border-color: var(--el-color-danger-light-5);
    color: var(--el-color-danger);
  }
}
.thinking-state {
  display: flex;
  align-items: center;
  padding: 4px 0;
  color: var(--el-text-color-secondary);
}
.bubble-text {
  :deep(pre) {
    background: var(--el-fill-color);
    border-radius: 6px;
    padding: 10px 12px;
    overflow-x: auto;
    font-size: 13px;
    margin: 8px 0;
  }
  :deep(.inline-code) {
    background: var(--el-fill-color);
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 13px;
    font-family: monospace;
  }
}

/* ── 打字动画 ── */
.typing {
  display: flex; gap: 4px; align-items: center; padding: 4px 0;
  span {
    width: 7px; height: 7px; border-radius: 50%;
    background: var(--el-color-primary);
    animation: bounce .9s infinite;
    &:nth-child(2) { animation-delay: .15s; }
    &:nth-child(3) { animation-delay: .3s; }
  }
}
@keyframes bounce {
  0%,80%,100% { transform: translateY(0); }
  40% { transform: translateY(-6px); }
}

/* ── 参考来源 ── */
.sources {
  display: flex; flex-wrap: wrap; align-items: center;
  padding: 6px 10px;
  background: var(--el-color-primary-light-9);
  border-radius: 8px;
  border: 1px solid var(--el-color-primary-light-7);
  font-size: 12px;
}

/* ── 输入区 ── */
.ai-footer {
  flex-shrink: 0;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--el-border-color-light);
  background: var(--el-bg-color);
}
.input-box {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  :deep(.el-textarea__inner) {
    border-radius: 10px;
    font-size: 14px;
    resize: none;
  }
}
.input-actions { display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
.footer-note {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  margin: 8px 0 0;
  display: flex;
  align-items: center;
}

/* ── transition ── */
.fade-enter-active, .fade-leave-active { transition: all .2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: translateY(-6px); }
.msg-enter-active { transition: all .25s ease; }
.msg-enter-from { opacity: 0; transform: translateY(10px); }
</style>