<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getRegulationDetail, getRegulationContentChunk } from "@/api/regulations";
import { STATUS_MAP } from "./utils/types";
import dayjs from "dayjs";

defineOptions({ name: "RegulationMobile" });

const route = useRoute();
const router = useRouter();

const id = computed(() => Number(route.params.id || route.query.id));
const detail = ref<Record<string, any> | null>(null);
const loading = ref(true);
const contentHtml = ref("");
const hasMore = ref(false);
const loadingMore = ref(false);
const loadProgress = ref(0);
const loadEta = ref("");
let chunkIndex = 1;
let loadedBytes = 0;
let totalBytes = 0;
let loadStartTime = 0;

const statusInfo = computed(() => {
  if (!detail.value) return { label: "-", type: "info" };
  return STATUS_MAP[detail.value.status] ?? { label: "未知", type: "info" };
});

const attachUrl = computed(() => {
  if (!detail.value?.attachUrl) return "";
  if (detail.value.attachUrl.startsWith("http")) return detail.value.attachUrl;
  return `http://localhost:5320${detail.value.attachUrl}`;
});
const isPdf = computed(() => attachUrl.value.toLowerCase().includes(".pdf"));
const isImage = computed(() => /\.(jpg|jpeg|png|gif|webp)$/i.test(attachUrl.value));

function formatDate(ts: number | string) {
  if (!ts) return "-";
  return typeof ts === "number" ? dayjs(ts).format("YYYY-MM-DD") : ts;
}

async function loadDetail() {
  if (!id.value) return;
  loading.value = true;
  try {
    // 先取基本信息（不含 content）
    const res = await getRegulationDetail(id.value);
    if (res.code === 0 && res.data) {
      detail.value = { ...(res.data as any), content: "" };
    }
    // 再取第一段正文
    const cr = await getRegulationContentChunk(id.value, 0);
    if (cr.code === 0 && cr.data) {
      contentHtml.value = cr.data.chunk;
      hasMore.value = cr.data.hasMore;
      totalBytes = cr.data.total;
      loadedBytes = cr.data.chunk.length;
      loadProgress.value = totalBytes > 0 ? Math.round(loadedBytes / totalBytes * 100) : 100;
      loadStartTime = Date.now();
    }
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value || !id.value) return;
  loadingMore.value = true;
  try {
    const res = await getRegulationContentChunk(id.value, chunkIndex);
    if (res.code === 0 && res.data?.chunk) {
      chunkIndex++;
      contentHtml.value += res.data.chunk;
      loadedBytes += res.data.chunk.length;
      if (res.data.total > 0) totalBytes = res.data.total;
      loadProgress.value = totalBytes > 0 ? Math.min(99, Math.round(loadedBytes / totalBytes * 100)) : 99;
      const elapsed = (Date.now() - loadStartTime) / 1000;
      const speed = elapsed > 0 ? loadedBytes / elapsed : 0;
      const remaining = speed > 0 ? (totalBytes - loadedBytes) / speed : 0;
      loadEta.value = remaining < 1 ? "即将完成" : remaining < 60 ? `约 ${Math.ceil(remaining)} 秒` : `约 ${Math.ceil(remaining / 60)} 分钟`;
      if (!res.data.hasMore) {
        hasMore.value = false;
        loadProgress.value = 100;
        loadEta.value = "";
      }
    } else {
      hasMore.value = false;
    }
  } finally {
    loadingMore.value = false;
  }
}

onMounted(loadDetail);
</script>

<template>
  <div class="regulation-mobile">
    <!-- 顶部导航栏 -->
    <div class="mobile-header">
      <button class="back-btn" @click="router.back()">
        <span class="i-ep:arrow-left" />
      </button>
      <span class="header-title">{{ detail?.title || '法规详情' }}</span>
    </div>

    <!-- 骨架屏 -->
    <div v-if="loading" class="mobile-body">
      <el-skeleton :rows="8" animated />
    </div>

    <div v-else-if="!detail" class="mobile-empty">
      <el-empty description="暂无数据" />
    </div>

    <div v-else class="mobile-body">
      <!-- 标题 -->
      <h1 class="doc-title">{{ detail.title }}</h1>

      <!-- 状态 + 标签 -->
      <div class="doc-tags">
        <el-tag :type="statusInfo.type" size="small" effect="plain">{{ statusInfo.label }}</el-tag>
        <el-tag type="info" size="small" effect="plain">{{ detail.category }}</el-tag>
        <el-tag type="info" size="small" effect="plain">{{ detail.level }}</el-tag>
      </div>

      <!-- 基本信息卡片 -->
      <div class="info-card">
        <div class="info-row" v-if="detail.docNumber">
          <span class="info-label">文号</span>
          <span class="info-value">{{ detail.docNumber }}</span>
        </div>
        <div class="info-row" v-if="detail.issueOrg">
          <span class="info-label">发布机构</span>
          <span class="info-value">{{ detail.issueOrg }}</span>
        </div>
        <div class="info-row" v-if="detail.issueDate">
          <span class="info-label">发布日期</span>
          <span class="info-value">{{ detail.issueDate }}</span>
        </div>
        <div class="info-row" v-if="detail.effectDate">
          <span class="info-label">生效日期</span>
          <span class="info-value">{{ detail.effectDate }}</span>
        </div>
        <div class="info-row" v-if="detail.dept_name">
          <span class="info-label">所属部门</span>
          <span class="info-value">{{ detail.dept_name }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">录入时间</span>
          <span class="info-value">{{ formatDate(detail.createTime) }}</span>
        </div>
      </div>

      <!-- 简介 -->
      <div v-if="detail.summary" class="summary-card">
        <p class="section-label">📋 简介</p>
        <p class="summary-text">{{ detail.summary }}</p>
      </div>

      <!-- 正文 -->
      <div v-if="contentHtml" class="content-section">
        <p class="section-label">📄 正文内容</p>
        <div class="doc-content" v-html="contentHtml" />

        <!-- 进度 + 加载更多 -->
        <div v-if="hasMore" class="load-more" @click="loadMore">
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: loadProgress + '%' }" />
          </div>
          <div class="load-more-text">
            <span v-if="loadingMore" class="i-ep:loading spinning" />
            <span v-if="loadingMore">已加载 {{ loadProgress }}%{{ loadEta ? ' · 剩余 ' + loadEta : '' }}</span>
            <span v-else>▼ 点击加载更多（{{ loadProgress }}% 已加载）</span>
          </div>
        </div>
        <div v-else class="load-done">— 全文加载完毕 —</div>
      </div>

      <!-- 附件 -->
      <div v-if="attachUrl" class="attach-section">
        <p class="section-label">📎 附件</p>
        <iframe v-if="isPdf" :src="attachUrl" class="pdf-frame" />
        <el-image v-else-if="isImage" :src="attachUrl" :preview-src-list="[attachUrl]" fit="contain" class="attach-image" />
        <a v-else :href="attachUrl" target="_blank" class="attach-link">
          <span class="i-ri:download-line" /> 下载附件：{{ detail.attachName || '附件' }}
        </a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.regulation-mobile {
  min-height: 100vh;
  background: var(--el-bg-color-page);
  font-family: -apple-system, "PingFang SC", "Hiragino Sans GB", sans-serif;
}

/* 顶部导航 */
.mobile-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  height: 52px;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  box-shadow: 0 1px 4px rgba(0,0,0,.06);
}
.back-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: var(--el-fill-color);
  color: var(--el-text-color-primary);
  cursor: pointer;
  font-size: 16px;
  flex-shrink: 0;
}
.header-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 内容区 */
.mobile-body {
  padding: 16px;
  max-width: 720px;
  margin: 0 auto;
}
.mobile-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: calc(100vh - 52px);
}

/* 标题 */
.doc-title {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.5;
  color: var(--el-text-color-primary);
  margin: 0 0 10px;
}
.doc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}

/* 基本信息 */
.info-card {
  background: var(--el-bg-color);
  border-radius: 10px;
  border: 1px solid var(--el-border-color-light);
  overflow: hidden;
  margin-bottom: 14px;
}
.info-row {
  display: flex;
  align-items: flex-start;
  padding: 10px 14px;
  border-bottom: 1px solid var(--el-border-color-extra-light);
  font-size: 13px;
}
.info-row:last-child { border-bottom: none; }
.info-label {
  flex-shrink: 0;
  width: 72px;
  color: var(--el-text-color-secondary);
}
.info-value {
  flex: 1;
  color: var(--el-text-color-primary);
  word-break: break-all;
}

/* 简介 */
.summary-card {
  background: var(--el-fill-color-light);
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 14px;
}
.section-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  margin: 0 0 8px;
}
.summary-text {
  font-size: 13px;
  line-height: 1.8;
  color: var(--el-text-color-regular);
  margin: 0;
}

/* 正文 */
.content-section {
  margin-bottom: 14px;
}
.doc-content {
  background: var(--el-bg-color);
  border-radius: 10px;
  border: 1px solid var(--el-border-color-light);
  padding: 14px;
  font-size: 14px;
  line-height: 1.9;
  color: var(--el-text-color-primary);
  word-break: break-word;
  overflow-x: auto;
}
.doc-content :deep(h1), .doc-content :deep(h2), .doc-content :deep(h3) {
  font-weight: 600; margin: 12px 0 6px;
}
.doc-content :deep(p) { margin: 4px 0; }
.doc-content :deep(table) { border-collapse: collapse; width: 100%; font-size: 13px; }
.doc-content :deep(td), .doc-content :deep(th) {
  border: 1px solid var(--el-border-color);
  padding: 6px 8px;
}
.doc-content :deep(ul), .doc-content :deep(ol) { padding-left: 1.4em; }

/* 进度 / 加载更多 */
.load-more {
  margin-top: 10px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--el-border-color-light);
  cursor: pointer;
  background: var(--el-bg-color);
}
.progress-bar {
  height: 3px;
  background: var(--el-fill-color);
}
.progress-fill {
  height: 100%;
  background: var(--el-color-primary);
  transition: width 0.3s;
}
.load-more-text {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px;
  font-size: 13px;
  color: var(--el-color-primary);
}
.load-done {
  text-align: center;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  margin-top: 16px;
  padding-bottom: 8px;
}
.spinning { animation: spin 1s linear infinite; }
@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

/* 附件 */
.attach-section { margin-bottom: 20px; }
.pdf-frame {
  width: 100%;
  height: 420px;
  border-radius: 10px;
  border: 1px solid var(--el-border-color-light);
}
.attach-image {
  width: 100%;
  max-height: 280px;
  border-radius: 10px;
}
.attach-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--el-color-primary);
  text-decoration: none;
  padding: 10px 14px;
  background: var(--el-fill-color-light);
  border-radius: 8px;
}
</style> 