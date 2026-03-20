<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getKbResourceDetail } from '@/api/knowledge';
import type { KbResourceType, KbResourceItem } from '@/api/knowledge';
import dayjs from 'dayjs';

defineOptions({ name: 'MobileResourceDetail' });

const route = useRoute();
const router = useRouter();

const type = route.params.type as KbResourceType;
const id = Number(route.params.id);

const loading = ref(true);
const row = ref<KbResourceItem | null>(null);

const apiBase = computed(() => `http://${window.location.hostname}:5320`);
const pptistBase = computed(() => `http://${window.location.hostname}:5555`);

const fileUrl = computed(() => {
  if (!row.value?.fileUrl) return '';
  if (row.value.fileUrl.startsWith('http')) return row.value.fileUrl;
  return `${apiBase.value}${row.value.fileUrl}`;
});

const isPdf = computed(() => fileUrl.value.toLowerCase().includes('.pdf'));

// PDF blob 预览（Android Chrome 不支持 iframe/object 直接加载跨域 PDF，用 blob URL 绕过）
const pdfBlobUrl = ref('');
const pdfLoading = ref(false);
const pdfError = ref('');

async function loadPdfBlob() {
  if (!fileUrl.value || pdfBlobUrl.value) return;
  pdfLoading.value = true;
  pdfError.value = '';
  try {
    const resp = await fetch(fileUrl.value);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    pdfBlobUrl.value = URL.createObjectURL(blob);
  } catch (e: any) {
    pdfError.value = e.message ?? '加载失败';
  } finally {
    pdfLoading.value = false;
  }
}
const isVideo = computed(() => /\.(mp4|webm|ogg|mov)$/i.test(fileUrl.value));
const isAudio = computed(() => /\.(mp3|wav|ogg|flac|aac)$/i.test(fileUrl.value));
const isImage = computed(() => /\.(jpg|jpeg|png|gif|webp)$/i.test(fileUrl.value));
const isPpt = computed(() => /\.(ppt|pptx)$/i.test(fileUrl.value));
const isDocx = computed(() => /\.docx$/i.test(fileUrl.value));

function formatSize(bytes?: number) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

function formatTime(ts?: number) {
  return ts ? dayjs(ts).format('YYYY-MM-DD') : '';
}

onMounted(async () => {
  try {
    const res = await getKbResourceDetail(type, id);
    if (res.code === 0 && res.data) {
      row.value = res.data as KbResourceItem;
      // PDF 自动预加载 blob
      if (isPdf.value) loadPdfBlob();
    }
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="md-page">
    <!-- 顶部导航 -->
    <div class="md-header">
      <button class="md-back" @click="router.back()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
      </button>
      <span class="md-header-title">{{ row?.title ?? '资源详情' }}</span>
      <a v-if="fileUrl" :href="fileUrl" download class="md-download">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
      </a>
    </div>

    <!-- 加载中 -->
    <div v-if="loading" class="md-loading">
      <div class="md-spinner" />
      <span>加载中…</span>
    </div>

    <template v-else-if="row">
      <!-- 元信息卡片 -->
      <div class="md-info-card">
        <div class="md-info-title">{{ row.title }}</div>
        <div class="md-info-meta">
          <span v-if="row.author" class="md-tag">{{ row.author }}</span>
          <span v-if="row.category" class="md-tag">{{ row.category }}</span>
          <span v-if="row.fileSize" class="md-tag grey">{{ formatSize(row.fileSize) }}</span>
          <span v-if="row.createTime" class="md-tag grey">{{ formatTime(row.createTime) }}</span>
        </div>
        <div v-if="row.description" class="md-info-desc">{{ row.description }}</div>
      </div>

      <!-- PDF 预览 -->
      <div v-if="isPdf" class="md-preview-wrap">
        <div class="md-preview-label">📄 PDF 预览</div>
        <!-- 加载中 -->
        <div v-if="pdfLoading" class="md-pdf-open-wrap">
          <div class="md-spinner" />
          <span style="font-size:13px;color:#999">正在加载 PDF…</span>
        </div>
        <!-- 加载成功：用 blob URL，Android Chrome 可直接渲染 -->
        <iframe
          v-else-if="pdfBlobUrl"
          :src="pdfBlobUrl"
          class="md-iframe"
        />
        <!-- 加载失败降级 -->
        <div v-else class="md-pdf-open-wrap">
          <div class="md-nopreview-icon">📄</div>
          <div class="md-nopreview-text">{{ pdfError || '预览加载失败' }}</div>
          <a :href="fileUrl" target="_blank" class="md-dl-btn">点击打开 PDF</a>
        </div>
        <div class="md-pdf-fallback">
          <a :href="fileUrl" target="_blank" class="md-pdf-link">↗ 新窗口打开 PDF</a>
        </div>
      </div>

      <!-- PPT 预览（PPTist） -->
      <div v-else-if="isPpt" class="md-preview-wrap">
        <div class="md-preview-label">📊 PPT 预览</div>
        <iframe
          :src="`${pptistBase}/?fileUrl=${encodeURIComponent(row.fileUrl?.startsWith('http') ? row.fileUrl : apiBase + (row.fileUrl ?? ''))}`"
          class="md-iframe"
          allow="fullscreen"
        />
      </div>

      <!-- 视频 -->
      <div v-else-if="isVideo" class="md-preview-wrap">
        <div class="md-preview-label">🎬 视频播放</div>
        <video
          :src="fileUrl"
          controls
          playsinline
          class="md-video"
        >
          您的浏览器不支持视频播放
        </video>
      </div>

      <!-- 音频 -->
      <div v-else-if="isAudio" class="md-audio-wrap">
        <div class="md-audio-cover">🎵</div>
        <div class="md-audio-title">{{ row.title }}</div>
        <audio :src="fileUrl" controls class="md-audio" />
      </div>

      <!-- 图片 -->
      <div v-else-if="isImage" class="md-preview-wrap">
        <div class="md-preview-label">🖼️ 图片预览</div>
        <img :src="fileUrl" class="md-image" />
      </div>

      <!-- DOCX -->
      <div v-else-if="isDocx" class="md-preview-wrap">
        <div class="md-preview-label">📝 文档预览</div>
        <iframe
          :src="`https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(fileUrl)}`"
          class="md-iframe"
        />
      </div>

      <!-- 其他 -->
      <div v-else-if="fileUrl" class="md-nopreview">
        <div class="md-nopreview-icon">📁</div>
        <div class="md-nopreview-text">该文件类型暂不支持在线预览</div>
        <a :href="fileUrl" download class="md-dl-btn">下载文件</a>
      </div>

      <div v-else class="md-nopreview">
        <div class="md-nopreview-icon">⚠️</div>
        <div class="md-nopreview-text">该资源暂无可预览的文件</div>
      </div>
    </template>

    <!-- 未找到 -->
    <div v-else class="md-nopreview">
      <div class="md-nopreview-icon">⚠️</div>
      <div class="md-nopreview-text">资源不存在或已删除</div>
      <button class="md-dl-btn" @click="router.back()">返回</button>
    </div>
  </div>
</template>

<style scoped>
* { box-sizing: border-box; margin: 0; padding: 0; }
.md-page {
  min-height: 100vh;
  background: #f0f2f5;
  font-family: -apple-system, 'PingFang SC', 'Hiragino Sans GB', sans-serif;
  display: flex;
  flex-direction: column;
}

/* 顶部导航 */
.md-header {
  position: sticky; top: 0; z-index: 20;
  display: flex; align-items: center; gap: 10px;
  background: #1a3a5c;
  padding: 12px 16px;
  min-height: 52px;
}
.md-back {
  width: 34px; height: 34px; border-radius: 17px;
  border: none; background: rgba(255,255,255,.15); color: #fff;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; flex-shrink: 0;
}
.md-header-title {
  flex: 1; font-size: 15px; font-weight: 600; color: #fff;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.md-download {
  width: 34px; height: 34px; border-radius: 17px;
  background: rgba(255,255,255,.15); color: #fff;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
}

/* 加载 */
.md-loading {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 12px; color: #999; font-size: 14px;
}
.md-spinner {
  width: 36px; height: 36px; border-radius: 50%;
  border: 3px solid #e0e0e0;
  border-top-color: #1a3a5c;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* 元信息 */
.md-info-card {
  background: #fff;
  margin: 12px 12px 0;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
}
.md-info-title {
  font-size: 17px; font-weight: 700; color: #1a1a2e;
  line-height: 1.5; margin-bottom: 10px;
}
.md-info-meta {
  display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px;
}
.md-tag {
  font-size: 12px; padding: 3px 10px;
  background: #eef2ff; color: #3730a3;
  border-radius: 10px;
}
.md-tag.grey {
  background: #f3f4f6; color: #6b7280;
}
.md-info-desc {
  font-size: 13px; color: #666; line-height: 1.7;
  border-top: 1px solid #f0f0f0; padding-top: 8px; margin-top: 4px;
}

/* 预览区 */
.md-preview-wrap {
  margin: 12px;
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
  flex: 1;
  display: flex;
  flex-direction: column;
}
.md-preview-label {
  font-size: 13px; font-weight: 600; color: #555;
  padding: 10px 14px;
  border-bottom: 1px solid #f0f0f0;
  background: #fafafa;
}
.md-iframe {
  width: 100%;
  flex: 1;
  min-height: calc(100vh - 200px);
  border: none;
  display: block;
}

/* 视频 */
.md-video {
  width: 100%;
  background: #000;
  display: block;
}

/* 音频 */
.md-audio-wrap {
  margin: 12px;
  background: #fff;
  border-radius: 12px;
  padding: 32px 20px;
  display: flex; flex-direction: column;
  align-items: center; gap: 16px;
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
}
.md-audio-cover {
  font-size: 64px;
  width: 120px; height: 120px;
  background: linear-gradient(135deg, #047857, #10b981);
  border-radius: 60px;
  display: flex; align-items: center; justify-content: center;
}
.md-audio-title {
  font-size: 16px; font-weight: 600; color: #1a1a2e;
  text-align: center; line-height: 1.5;
}
.md-audio {
  width: 100%; max-width: 340px;
}

/* 图片 */
.md-image {
  width: 100%; display: block;
  object-fit: contain;
}

/* 无预览 */
.md-nopreview {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 12px; padding: 60px 20px;
}
.md-nopreview-icon { font-size: 56px; }
.md-nopreview-text { font-size: 14px; color: #999; text-align: center; }
.md-dl-btn {
  display: inline-block;
  padding: 10px 28px;
  background: #1a3a5c; color: #fff;
  border-radius: 24px; font-size: 14px;
  text-decoration: none; border: none; cursor: pointer;
}
.md-pdf-fallback {
  padding: 8px 14px;
  font-size: 13px; color: #999;
  text-align: center;
  border-top: 1px solid #f0f0f0;
}
.md-pdf-link {
  color: #1a3a5c; font-weight: 600; text-decoration: underline;
}
.md-pdf-open-wrap {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 12px; padding: 60px 20px;
}
</style>
