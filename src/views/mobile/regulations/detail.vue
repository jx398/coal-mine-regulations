<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getRegulationDetail, getRegulationContentChunk } from "@/api/regulations";
import { checkFavorite, addFavorite, removeFavorite } from "@/api/favorites";
import DocxPreview from "@/components/DocxPreview/index.vue";
import { STATUS_MAP } from "@/views/regulations/utils/types";
import dayjs from "dayjs";

defineOptions({ name: "MobileRegulationDetail" });

const route = useRoute();
const router = useRouter();

const id = computed(() => Number(route.params.id || route.query.id));
const detail = ref<Record<string, any> | null>(null);
const loading = ref(true);
const rawHtml = ref("");
const displayHtml = ref("");
const hasMore = ref(false);
const loadingMore = ref(false);
const loadProgress = ref(0);
const loadEta = ref("");
let chunkIndex = 1;
let loadedBytes = 0;
let totalBytes = 0;
let loadStartTime = 0;

// ─── 页内搜索 ───────────────────────────────────────────────────
const showSearch = ref(false);
const inPageKw = ref("");
const matchCount = ref(0);
const matchIndex = ref(0);
const contentRef = ref<HTMLElement | null>(null);

function escapeReg(s: string) {
  return s.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&');
}

function applyInPageHighlight() {
  const kw = inPageKw.value.trim();
  if (!kw) { displayHtml.value = rawHtml.value; matchCount.value = 0; matchIndex.value = 0; return; }
  let idx = 0;
  const reg = new RegExp(`(${escapeReg(kw)})`, 'gi');
  displayHtml.value = rawHtml.value.replace(reg, (m) => {
    const cls = idx === matchIndex.value ? 'ip-mark ip-current' : 'ip-mark';
    idx++;
    return `<mark class="${cls}">${m}</mark>`;
  });
  matchCount.value = idx;
}

function scrollToCurrent() {
  nextTick(() => {
    const el = contentRef.value?.querySelector('.ip-current') as HTMLElement | null;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

function onInPageSearch() {
  matchIndex.value = 0;
  // 若还有未加载内容，先全部加载再搜索
  if (inPageKw.value.trim() && hasMore.value) {
    loadAllThenSearch();
    return;
  }
  applyInPageHighlight();
  scrollToCurrent();
}

async function loadAllThenSearch() {
  if (!id.value) return;
  while (hasMore.value) {
    await loadMore();
  }
  applyInPageHighlight();
  scrollToCurrent();
}
function nextMatch() { if (!matchCount.value) return; matchIndex.value = (matchIndex.value + 1) % matchCount.value; applyInPageHighlight(); scrollToCurrent(); }
function prevMatch() { if (!matchCount.value) return; matchIndex.value = (matchIndex.value - 1 + matchCount.value) % matchCount.value; applyInPageHighlight(); scrollToCurrent(); }
function closeSearch() { showSearch.value = false; inPageKw.value = ''; displayHtml.value = rawHtml.value; matchCount.value = 0; matchIndex.value = 0; }

watch(rawHtml, () => { if (inPageKw.value.trim()) applyInPageHighlight(); else displayHtml.value = rawHtml.value; });
// ───────────────────────────────────────────────────────────────

const statusInfo = computed(() => STATUS_MAP[detail.value?.status ?? -1] ?? { label: '-', type: 'info' });
const attachUrl = computed(() => {
  if (!detail.value?.attachUrl) return "";
  return detail.value.attachUrl.startsWith("http") ? detail.value.attachUrl : `http://localhost:5320${detail.value.attachUrl}`;
});
const isPdf = computed(() => attachUrl.value.toLowerCase().includes(".pdf"));
const isImage = computed(() => /\.(jpg|jpeg|png|gif|webp)$/i.test(attachUrl.value));
const isDocx = computed(() => /\.docx?$/i.test(attachUrl.value));
function formatDate(ts: any) { return ts ? (typeof ts === "number" ? dayjs(ts).format("YYYY-MM-DD") : ts) : "-"; }

async function loadDetail() {
  if (!id.value) return;
  loading.value = true;
  try {
    const res = await getRegulationDetail(id.value);
    if (res.code === 0 && res.data) detail.value = { ...(res.data as any), content: "" };
    const cr = await getRegulationContentChunk(id.value, 0);
    if (cr.code === 0 && cr.data) {
      rawHtml.value = cr.data.chunk; hasMore.value = cr.data.hasMore;
      totalBytes = cr.data.total; loadedBytes = cr.data.chunk.length;
      loadProgress.value = totalBytes > 0 ? Math.round(loadedBytes / totalBytes * 100) : 100;
      loadStartTime = Date.now();
    }
  } finally { loading.value = false; }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value || !id.value) return;
  loadingMore.value = true;
  try {
    const res = await getRegulationContentChunk(id.value, chunkIndex);
    if (res.code === 0 && res.data?.chunk) {
      chunkIndex++; rawHtml.value += res.data.chunk; loadedBytes += res.data.chunk.length;
      if (res.data.total > 0) totalBytes = res.data.total;
      loadProgress.value = Math.min(99, Math.round(loadedBytes / totalBytes * 100));
      const elapsed = (Date.now() - loadStartTime) / 1000;
      const speed = elapsed > 0 ? loadedBytes / elapsed : 0;
      const rem = speed > 0 ? (totalBytes - loadedBytes) / speed : 0;
      loadEta.value = rem < 1 ? "即将完成" : rem < 60 ? `约${Math.ceil(rem)}秒` : `约${Math.ceil(rem/60)}分钟`;
      if (!res.data.hasMore) { hasMore.value = false; loadProgress.value = 100; loadEta.value = ""; }
    } else { hasMore.value = false; }
  } finally { loadingMore.value = false; }
}

// ─── 收藏 ───────────────────────────────────────────────────────
const favorited = ref(false);
const favLoading = ref(false);
async function loadFavoriteStatus() {
  if (!id.value) return;
  const res = await checkFavorite(id.value);
  if (res.code === 0) favorited.value = res.data.favorited;
}
async function toggleFavorite() {
  if (favLoading.value || !id.value) return;
  favLoading.value = true;
  try {
    if (favorited.value) {
      await removeFavorite(id.value);
      favorited.value = false;
    } else {
      await addFavorite(id.value);
      favorited.value = true;
    }
  } finally { favLoading.value = false; }
}
// ───────────────────────────────────────────────────────────────

onMounted(() => {
  loadDetail();
  loadFavoriteStatus();
  // 若从搜索列表跳转过来，自动触发页内搜索
  const kw = route.query.kw as string;
  if (kw) {
    showSearch.value = true;
    inPageKw.value = kw;
    // 等内容加载完后再搜索
    const unwatch = watch(loading, (val) => {
      if (!val) {
        nextTick(() => { onInPageSearch(); unwatch(); });
      }
    });
  }
});

// ─── 字号控制 ───────────────────────────────────────────────────
const fontSizes = [12, 13, 14, 15, 16, 18, 20];
const fontSizeIdx = ref(2); // 默认 14px
const fontSize = computed(() => fontSizes[fontSizeIdx.value]);
function increaseFontSize() { if (fontSizeIdx.value < fontSizes.length - 1) fontSizeIdx.value++; }
function decreaseFontSize() { if (fontSizeIdx.value > 0) fontSizeIdx.value--; }
function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
// ───────────────────────────────────────────────────────────────
</script>

<template>
  <div class="r-mobile">
    <!-- 右侧悬浮工具栏 -->
    <div class="r-fab">
      <button class="r-fab-btn" title="增大字号" @click="increaseFontSize" :disabled="fontSizeIdx===fontSizes.length-1">A+</button>
      <span class="r-fab-fs">{{ fontSize }}</span>
      <button class="r-fab-btn" title="缩小字号" @click="decreaseFontSize" :disabled="fontSizeIdx===0">A-</button>
      <button class="r-fab-btn r-fab-top" title="回到顶部" @click="scrollToTop">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>
      </button>
    </div>
    <div class="r-header">
      <button class="r-back" @click="router.back()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
      </button>
      <span class="r-htitle">{{ detail?.title || '法规详情' }}</span>
      <button class="r-fav-btn" :class="{ active: favorited }" :disabled="favLoading" @click="toggleFavorite" title="收藏">
        {{ favorited ? '★' : '☆' }}
      </button>
      <button class="r-stoggle" :class="{ active: showSearch }" @click="showSearch ? closeSearch() : (showSearch = true)">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      </button>
    </div>
    <transition name="slide">
      <div v-if="showSearch" class="r-isearch">
        <input v-model="inPageKw" placeholder="在本页搜索…" class="r-iinput" autofocus @input="onInPageSearch" @keyup.enter="nextMatch" />
        <span class="r-icnt">
          <span v-if="loadingMore">加载中…</span>
          <span v-else>{{ matchCount > 0 ? `${matchIndex+1}/${matchCount}` : (inPageKw ? '无' : '') }}</span>
        </span>
        <button class="r-iarrow" :disabled="matchCount===0" @click="prevMatch">▲</button>
        <button class="r-iarrow" :disabled="matchCount===0" @click="nextMatch">▼</button>
        <button class="r-iclose" @click="closeSearch()">✕</button>
      </div>
    </transition>
    <div v-if="loading" class="r-body"><div v-for="i in 5" :key="i" class="r-skel" /></div>
    <div v-else-if="!detail" class="r-empty">暂无数据</div>
    <div v-else class="r-body">
      <h1 class="r-title">{{ detail.title }}</h1>
      <div class="r-tags">
        <span class="r-status" :class="'st-'+statusInfo.type">{{ statusInfo.label }}</span>
        <span class="r-tag">{{ detail.category }}</span>
        <span class="r-tag">{{ detail.level }}</span>
      </div>
      <div class="r-info">
        <div v-if="detail.docNumber" class="r-row"><b>文号</b><span>{{ detail.docNumber }}</span></div>
        <div v-if="detail.issueOrg" class="r-row"><b>发布机构</b><span>{{ detail.issueOrg }}</span></div>
        <div v-if="detail.issueDate" class="r-row"><b>发布日期</b><span>{{ detail.issueDate }}</span></div>
        <div v-if="detail.effectDate" class="r-row"><b>生效日期</b><span>{{ detail.effectDate }}</span></div>
        <div v-if="detail.dept_name" class="r-row"><b>所属部门</b><span>{{ detail.dept_name }}</span></div>
        <div class="r-row"><b>录入时间</b><span>{{ formatDate(detail.createTime) }}</span></div>
      </div>
      <div v-if="detail.summary" class="r-summary"><b>📋 简介</b><p>{{ detail.summary }}</p></div>
      <div v-if="displayHtml" class="r-csection">
        <div class="r-clabel-row">
          <span>📄 正文内容</span>
          <span v-if="matchCount>0" class="r-mbadge">{{ matchCount }} 处匹配</span>
        </div>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div ref="contentRef" class="r-content" :style="{'--content-fs': fontSize+'px'}" v-html="displayHtml" />
        <div v-if="hasMore" class="r-more" @click="loadMore">
          <div class="r-prog"><div class="r-pfill" :style="{width:loadProgress+'%'}"/></div>
          <div class="r-mtext">
            <span v-if="loadingMore">已加载 {{ loadProgress }}%{{ loadEta ? ' · '+loadEta : '' }}</span>
            <span v-else>▼ 点击加载更多（{{ loadProgress }}% 已加载）</span>
          </div>
        </div>
        <div v-else class="r-done">— 全文加载完毕 —</div>
      </div>
      <div v-if="attachUrl" class="r-attach">
        <b>📎 附件</b>
        <iframe v-if="isPdf" :src="attachUrl" class="r-pdf"/>
        <el-image v-else-if="isImage" :src="attachUrl" :preview-src-list="[attachUrl]" fit="contain" class="r-img"/>
        <div v-else-if="isDocx" class="r-docx">
          <DocxPreview :url="attachUrl" :file-name="detail.attachName" />
        </div>
        <a v-else :href="attachUrl" target="_blank" class="r-alink">下载附件：{{ detail.attachName||'附件' }}</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
*{box-sizing:border-box}
.r-mobile{min-height:100vh;background:#f5f6fa;font-family:-apple-system,'PingFang SC',sans-serif}
.r-header{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:8px;padding:0 12px;height:52px;background:#1a3a5c;box-shadow:0 2px 6px rgba(0,0,0,.2)}
.r-back,.r-stoggle{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;border-radius:8px;background:rgba(255,255,255,.15);color:#fff;cursor:pointer;flex-shrink:0}
.r-stoggle.active{background:#4a90d9}
.r-fav-btn{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;border-radius:8px;background:rgba(255,255,255,.15);color:#fff;font-size:20px;cursor:pointer;flex-shrink:0;transition:all .2s}
.r-fav-btn.active{background:#f57f17;color:#fff}
.r-fav-btn:disabled{opacity:.5}
.r-htitle{flex:1;font-size:15px;font-weight:600;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.r-isearch{position:sticky;top:52px;z-index:9;display:flex;align-items:center;gap:6px;padding:8px 12px;background:#fff;border-bottom:2px solid #4a90d9;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.r-iinput{flex:1;height:32px;border:1px solid #ddd;border-radius:16px;padding:0 12px;font-size:13px;outline:none}
.r-iinput:focus{border-color:#4a90d9}
.r-icnt{font-size:12px;color:#999;white-space:nowrap;min-width:36px;text-align:center}
.r-iarrow{width:28px;height:28px;border:1px solid #ddd;border-radius:6px;background:#f5f6fa;cursor:pointer;font-size:11px}
.r-iarrow:disabled{opacity:.4;cursor:not-allowed}
.r-iclose{border:none;background:none;color:#999;font-size:16px;cursor:pointer;padding:0 4px}
.slide-enter-active,.slide-leave-active{transition:all .2s ease}
.slide-enter-from,.slide-leave-to{opacity:0;transform:translateY(-8px)}
.r-body{padding:14px;max-width:720px;margin:0 auto}
.r-empty{display:flex;align-items:center;justify-content:center;height:calc(100vh - 52px);color:#999}
.r-skel{height:80px;border-radius:10px;margin-bottom:10px;background:linear-gradient(90deg,#f0f0f0 25%,#e0e0e0 50%,#f0f0f0 75%);background-size:200% 100%;animation:shimmer 1.5s infinite}
@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
.r-title{font-size:18px;font-weight:700;line-height:1.5;color:#1a1a2e;margin:0 0 10px}
.r-tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.r-status{font-size:11px;padding:2px 8px;border-radius:10px;font-weight:500}
.st-success{background:#e8f5e9;color:#2e7d32}.st-danger{background:#fce4ec;color:#c62828}.st-warning{background:#fff8e1;color:#f57f17}.st-info{background:#e3f2fd;color:#1565c0}
.r-tag{font-size:11px;padding:2px 8px;background:#eef2ff;color:#3730a3;border-radius:8px}
.r-info{background:#fff;border-radius:10px;border:1px solid #eee;overflow:hidden;margin-bottom:12px}
.r-row{display:flex;padding:9px 14px;border-bottom:1px solid #f0f0f0;font-size:13px;gap:10px}
.r-row:last-child{border-bottom:none}
.r-row b{flex-shrink:0;width:68px;color:#888;font-weight:400}
.r-row span{color:#333;word-break:break-all}
.r-summary{background:#f9f9fb;border-radius:10px;padding:12px 14px;margin-bottom:12px;font-size:13px;line-height:1.8}
.r-summary b{display:block;margin-bottom:6px;color:#555;font-size:13px}
.r-summary p{margin:0;color:#444}
.r-csection{margin-bottom:14px}
.r-clabel-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;font-size:13px;font-weight:600;color:#555}
.r-mbadge{font-size:11px;background:#fff59d;color:#b71c1c;padding:2px 8px;border-radius:10px;font-weight:500}
.r-content{background:#fff;border-radius:10px;border:1px solid #eee;padding:14px;font-size:var(--content-fs,14px);line-height:1.9;color:#333;word-break:break-word;overflow-x:auto}
.r-content :deep(h1),.r-content :deep(h2),.r-content :deep(h3){font-weight:600;margin:12px 0 6px}
.r-content :deep(p){margin:4px 0}
.r-content :deep(table){border-collapse:collapse;width:100%;font-size:13px;display:block;overflow-x:auto;-webkit-overflow-scrolling:touch}
.r-content :deep(td),.r-content :deep(th){border:1px solid #ddd;padding:6px 8px;white-space:nowrap}
.r-content :deep(ul),.r-content :deep(ol){padding-left:1.4em}
.r-content :deep(.ip-mark){background:#fff59d;color:#333;padding:0 1px;border-radius:2px;font-style:normal}
.r-content :deep(.ip-current){background:#ff6d00;color:#fff;border-radius:2px}
.r-more{margin-top:8px;border-radius:8px;overflow:hidden;border:1px solid #eee;cursor:pointer;background:#fff}
.r-prog{height:3px;background:#f0f0f0}
.r-pfill{height:100%;background:#4a90d9;transition:width .3s}
.r-mtext{display:flex;align-items:center;justify-content:center;padding:10px;font-size:13px;color:#4a90d9}
.r-done{text-align:center;font-size:12px;color:#bbb;margin-top:14px;padding-bottom:6px}
.r-attach{margin-bottom:16px}
.r-attach b{display:block;margin-bottom:8px;font-size:13px;color:#555;font-weight:600}
.r-pdf{width:100%;height:400px;border-radius:10px;border:1px solid #eee}
.r-img{width:100%;max-height:280px;border-radius:10px}
.r-docx{border-radius:10px;border:1px solid #eee;overflow:hidden;background:#fff}
.r-alink{display:inline-flex;align-items:center;gap:6px;font-size:14px;color:#4a90d9;text-decoration:none;padding:10px 14px;background:#f0f7ff;border-radius:8px}
/* 右侧悬浮工具栏 */
.r-fab{position:fixed;right:12px;bottom:80px;z-index:100;display:flex;flex-direction:column;align-items:center;gap:6px;background:#fff;border-radius:20px;padding:8px 6px;box-shadow:0 4px 16px rgba(0,0,0,.15);border:1px solid #eee}
.r-fab-btn{width:32px;height:32px;border:none;border-radius:50%;background:#f0f4ff;color:#1a3a5c;font-size:12px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .2s}
.r-fab-btn:active{background:#dce8ff}
.r-fab-btn:disabled{opacity:.3;cursor:not-allowed}
.r-fab-top{background:#1a3a5c;color:#fff}
.r-fab-top:active{background:#2a5a8c}
.r-fab-fs{font-size:11px;color:#999;line-height:1}
</style>
