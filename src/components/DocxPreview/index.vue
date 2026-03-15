<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue';

const props = defineProps<{ url: string; fileName?: string }>();

const html = ref('');
const loading = ref(false);
const error = ref('');

async function loadDocx(url: string) {
  if (!url) return;
  loading.value = true;
  error.value = '';
  html.value = '';
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const arrayBuffer = await response.arrayBuffer();
    const mammoth = await import('mammoth');
    const result = await mammoth.convertToHtml(
      { arrayBuffer },
      {
        styleMap: [
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
        ]
      }
    );
    html.value = result.value;
  } catch (e: any) {
    error.value = e.message || '文档加载失败';
  } finally {
    loading.value = false;
  }
}

watch(() => props.url, loadDocx, { immediate: true });
</script>

<template>
  <div class="docx-preview">
    <div v-if="loading" class="docx-loading">
      <div class="docx-spinner" />
      <span>正在解析文档…</span>
    </div>
    <div v-else-if="error" class="docx-error">
      <span>⚠ 文档预览失败：{{ error }}</span>
      <a :href="props.url" target="_blank" class="docx-dl">点击下载原文件</a>
    </div>
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-else-if="html" class="docx-body" v-html="html" />
  </div>
</template>

<style scoped>
.docx-preview { width: 100%; }
.docx-loading {
  display: flex; align-items: center; gap: 10px;
  padding: 24px; color: #666; font-size: 14px;
}
.docx-spinner {
  width: 20px; height: 20px; border-radius: 50%;
  border: 2px solid #ddd; border-top-color: #4a90d9;
  animation: spin .8s linear infinite; flex-shrink: 0;
}
@keyframes spin { to { transform: rotate(360deg); } }
.docx-error {
  padding: 16px; background: #fff3e0; border-radius: 8px;
  color: #e65100; font-size: 13px;
  display: flex; flex-direction: column; gap: 8px;
}
.docx-dl {
  font-size: 13px; color: #1565c0;
}
.docx-body {
  padding: 16px;
  font-size: 14px;
  line-height: 1.8;
  color: #333;
  overflow-x: auto;
}
.docx-body :deep(h1) { font-size: 1.5em; font-weight: 700; margin: 16px 0 8px; }
.docx-body :deep(h2) { font-size: 1.3em; font-weight: 600; margin: 14px 0 6px; }
.docx-body :deep(h3) { font-size: 1.1em; font-weight: 600; margin: 12px 0 4px; }
.docx-body :deep(p)  { margin: 4px 0; }
.docx-body :deep(table) {
  border-collapse: collapse; width: 100%;
  display: block; overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.docx-body :deep(td), .docx-body :deep(th) {
  border: 1px solid #ddd; padding: 6px 10px;
}
.docx-body :deep(ul), .docx-body :deep(ol) { padding-left: 1.5em; }
.docx-body :deep(img) { max-width: 100%; height: auto; }
</style>
