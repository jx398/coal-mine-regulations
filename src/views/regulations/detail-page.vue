<script setup lang="ts">
import { ref, onMounted, computed, nextTick, watch, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useWatermark } from "@pureadmin/utils";
import { useWatermarkStoreHook } from "@/store/modules/watermark";
import DocxPreview from "@/components/DocxPreview/index.vue";
import dayjs from "dayjs";
import { getRegulationDetail } from "@/api/regulations";

defineOptions({ name: "RegulationDetailPage" });

const route = useRoute();
const router = useRouter();
const id = Number(route.params.id);

const row = ref<Record<string, any> | null>(null);
const loading = ref(true);
const showDocxPreview = ref(false);

// ── 搜索 ──────────────────────────────────────────────────
const searchKeyword = ref("");
const searchMatches = ref(0);
const searchCurrent = ref(0);
const showSearch = ref(false);

function escapeRegex(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightContent(html: string, keyword: string): string {
  if (!keyword.trim()) return html;
  const regex = new RegExp(`(${escapeRegex(keyword)})`, "gi");
  return html.replace(regex, '<mark class="search-highlight">$1</mark>');
}

function formatRegulationContent(html: string): string {
  if (!html) return html;

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const centerReg = /第[\d一二三四五六七八九十百千零〇]+(?:编|章|节)/;
  let anchorIdx = 0;
  doc.querySelectorAll("p").forEach(p => {
    const text = p.textContent ?? "";
    if (centerReg.test(text)) {
      p.style.textAlign = "center";
      p.style.fontWeight = "600";
      p.id = `toc-anchor-${anchorIdx++}`;
    } else {
      const indent = doc.createElement("span");
      indent.style.cssText = "display:inline-block;width:2em";
      p.insertBefore(indent, p.firstChild);
    }
  });

  let result = doc.querySelector("div")!.innerHTML;
  const boldPattern = /(第[\d一二三四五六七八九十百千零〇]+(?:编|章|节|条))/g;
  result = result.replace(boldPattern, "<strong>$1</strong>");
  return result;
}

const displayContent = computed(() => {
  if (!row.value?.content) return "";
  const formatted = formatRegulationContent(row.value.content);
  if (!searchKeyword.value.trim()) return formatted;
  return highlightContent(formatted, searchKeyword.value);
});

function doSearch() {
  if (!searchKeyword.value.trim() || !contentBodyRef.value) {
    searchMatches.value = 0;
    searchCurrent.value = 0;
    return;
  }
  nextTick(() => {
    const marks =
      contentBodyRef.value?.querySelectorAll("mark.search-highlight") ?? [];
    searchMatches.value = marks.length;
    searchCurrent.value = marks.length > 0 ? 1 : 0;
    if (marks.length > 0) {
      marks.forEach(m => m.classList.remove("search-active"));
      marks[0].classList.add("search-active");
      (marks[0] as HTMLElement).scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }
  });
}

function searchNext() {
  const marks =
    contentBodyRef.value?.querySelectorAll("mark.search-highlight") ?? [];
  if (!marks.length) return;
  marks.forEach(m => m.classList.remove("search-active"));
  searchCurrent.value = (searchCurrent.value % marks.length) + 1;
  const current = marks[searchCurrent.value - 1] as HTMLElement;
  current.classList.add("search-active");
  current.scrollIntoView({ behavior: "smooth", block: "center" });
}

function searchPrev() {
  const marks =
    contentBodyRef.value?.querySelectorAll("mark.search-highlight") ?? [];
  if (!marks.length) return;
  marks.forEach(m => m.classList.remove("search-active"));
  searchCurrent.value =
    searchCurrent.value <= 1 ? marks.length : searchCurrent.value - 1;
  const current = marks[searchCurrent.value - 1] as HTMLElement;
  current.classList.add("search-active");
  current.scrollIntoView({ behavior: "smooth", block: "center" });
}

function clearSearch() {
  searchKeyword.value = "";
  searchMatches.value = 0;
  searchCurrent.value = 0;
  showSearch.value = false;
}

watch(searchKeyword, () => doSearch());

// ── 水印 ──────────────────────────────────────────────────
const watermarkStore = useWatermarkStoreHook();
const contentBodyRef = ref<HTMLElement | null>(null);
const { setWatermark: setBodyWatermark, clear: clearBody } =
  useWatermark(contentBodyRef);

function applyWatermark() {
  if (!watermarkStore.config.enabled) return;
  const cfg = watermarkStore.config;
  nextTick(() => {
    if (contentBodyRef.value) {
      setBodyWatermark(cfg.text, {
        color: cfg.color,
        fontSize: cfg.fontSize,
        rotate: cfg.rotate,
        globalAlpha: cfg.opacity,
        width: cfg.width,
        height: cfg.height,
        forever: true
      });
    }
  });
}

watch(row, val => {
  if (val) applyWatermark();
});
watch(
  () => watermarkStore.config,
  () => {
    if (row.value) {
      if (watermarkStore.config.enabled) applyWatermark();
      else clearBody();
    }
  },
  { deep: true }
);

onMounted(async () => {
  if (!watermarkStore.loaded) await watermarkStore.fetchConfig();
  try {
    const res = await getRegulationDetail(id);
    if (res.code === 0 && res.data) row.value = res.data as any;
  } finally {
    loading.value = false;
  }
});

// ── 键盘快捷键 Ctrl+F ─────────────────────────────────────
onMounted(() => {
  window.addEventListener("keydown", onKeydown);
});
import { onUnmounted } from "vue";
onUnmounted(() => window.removeEventListener("keydown", onKeydown));
function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === "f" && row.value?.content) {
    e.preventDefault();
    showSearch.value = true;
    nextTick(() =>
      (document.querySelector(".search-input input") as HTMLElement)?.focus()
    );
  }
  if (e.key === "Escape") clearSearch();
  if (e.key === "Enter" && showSearch.value) {
    e.shiftKey ? searchPrev() : searchNext();
  }
}

// ── 字体大小 ─────────────────────────────────────────────
const fontSize = ref(14); // 默认 14px
function increaseFontSize() {
  if (fontSize.value < 24) fontSize.value += 1;
}
function decreaseFontSize() {
  if (fontSize.value > 10) fontSize.value -= 1;
}
function resetFontSize() {
  fontSize.value = 14;
}

const statusMap: Record<number, { label: string; type: string }> = {
  1: { label: "有效", type: "success" },
  0: { label: "废止", type: "danger" },
  2: { label: "修订中", type: "warning" }
};
const statusInfo = computed(() => {
  if (!row.value) return { label: "-", type: "info" };
  return statusMap[row.value.status] ?? { label: "未知", type: "info" };
});

const attachUrl = computed(() => {
  if (!row.value?.attachUrl) return "";
  if (row.value.attachUrl.startsWith("http")) return row.value.attachUrl;
  return `http://localhost:5320${row.value.attachUrl}`;
});
const isPdf = computed(() => attachUrl.value.toLowerCase().includes(".pdf"));
const isImage = computed(() =>
  /\.(jpg|jpeg|png|gif|webp)$/i.test(attachUrl.value)
);
const isDocx = computed(() => /\.docx?$/i.test(attachUrl.value));

function formatTime(ts: number) {
  return ts ? dayjs(ts).format("YYYY-MM-DD") : "-";
}

// ── 回到顶部 ────────────────────────────────────────────────
const showBackTop = ref(false);
function onContentScroll() {
  showBackTop.value = (contentBodyRef.value?.scrollTop ?? 0) > 300;
}

watch(contentBodyRef, el => {
  if (el) el.addEventListener("scroll", onContentScroll);
}, { immediate: true });

onBeforeUnmount(() => {
  contentBodyRef.value?.removeEventListener("scroll", onContentScroll);
});

// ── 目录 ─────────────────────────────────────────────────────
interface TocItem {
  id: string;
  level: 1 | 2 | 3; // 编=1 章=2 节=3
  text: string;
}
const tocList = ref<TocItem[]>([]);
const tocVisible = ref(true);
const activeAnchor = ref("");

function buildToc(html: string) {
  if (!html) {
    tocList.value = [];
    return;
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const reg = /第[\d一二三四五六七八九十百千零〇]+(?:编|章|节)/;
  const levelMap: Record<string, 1 | 2 | 3> = { 编: 1, 章: 2, 节: 3 };
  const items: TocItem[] = [];
  let idx = 0;
  doc.querySelectorAll("p").forEach(p => {
    const text = (p.textContent ?? "").trim();
    const m = text.match(/第[\d一二三四五六七八九十百千零〇]+(编|章|节)/);
    if (m) {
      const id = `toc-anchor-${idx++}`;
      items.push({ id, level: levelMap[m[1]], text: text.slice(0, 40) });
    }
  });
  tocList.value = items;
}

watch(
  () => row.value?.content,
  v => v && buildToc(v),
  { immediate: true }
);

function scrollToAnchor(id: string) {
  activeAnchor.value = id;
  nextTick(() => {
    const el = document.getElementById(id);
    const scrollContainer = contentBodyRef.value as HTMLElement;
    if (!el || !scrollContainer) return;
    // 累加 offsetTop 直到 scrollContainer
    let offsetTop = 0;
    let node: HTMLElement | null = el;
    while (node && node !== scrollContainer) {
      offsetTop += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    scrollContainer.scrollTo({ top: offsetTop - 16, behavior: "smooth" });
  });
}
</script>

<template>
  <div class="px-6 py-4" style="padding-top: 72px">
    <!-- 顶部操作栏（fixed 固定） -->
    <div class="top-bar">
      <div class="flex items-center gap-2 shrink-0">
        <el-button @click="router.back()">
          <el-icon><i class="i-ep:arrow-left" /></el-icon> 返回
        </el-button>
        <span
          class="text-base font-semibold truncate max-w-xs"
          :title="row?.title"
          >{{ row?.title ?? "法规详情" }}</span
        >
      </div>

      <!-- 搜索框（右对齐，通过 margin-left:auto 推到右侧） -->
      <div
        v-if="row?.content"
        class="flex items-center gap-2"
        style="margin-left: auto"
      >
        <el-input
          v-model="searchKeyword"
          class="search-input"
          placeholder="搜索正文… Enter↓  Shift+Enter↑"
          clearable
          @clear="
            () => {
              searchKeyword = '';
              searchMatches = 0;
              searchCurrent = 0;
            }
          "
        >
          <template #prefix
            ><el-icon><i class="i-ri:search-line" /></el-icon
          ></template>
        </el-input>
        <span
          v-if="searchKeyword"
          class="text-sm whitespace-nowrap"
          :class="
            searchMatches > 0
              ? 'text-(--el-text-color-secondary)'
              : 'text-(--el-color-danger)'
          "
        >
          {{
            searchMatches > 0 ? `${searchCurrent}/${searchMatches}` : "无匹配"
          }}
        </span>
        <el-button-group v-if="searchMatches > 0">
          <el-button size="small" @click="searchPrev">↑</el-button>
          <el-button size="small" @click="searchNext">↓</el-button>
        </el-button-group>
      </div>

      <!-- 字体大小控制 -->
      <div class="flex items-center gap-1 shrink-0 ml-2">
        <el-tooltip content="缩小字体">
          <el-button plain :disabled="fontSize <= 10" @click="decreaseFontSize">
            <el-icon><i class="i-ri:font-size" /></el-icon>−
          </el-button>
        </el-tooltip>
        <span class="text-xs text-(--el-text-color-secondary) w-8 text-center"
          >{{ fontSize }}px</span
        >
        <el-tooltip content="放大字体">
          <el-button plain :disabled="fontSize >= 24" @click="increaseFontSize">
            <el-icon><i class="i-ri:font-size-2" /></el-icon>+
          </el-button>
        </el-tooltip>
        <el-tooltip content="重置字体">
          <el-button size="small" plain @click="resetFontSize">重置</el-button>
        </el-tooltip>
      </div>

      <el-button
        type="primary"
        class="shrink-0 ml-2"
        @click="router.push(`/regulations/edit/${id}`)"
        >编辑</el-button
      >
    </div>

    <div v-if="loading" class="flex-c py-20">
      <el-icon class="is-loading text-2xl"><i class="i-ep:loading" /></el-icon>
      <span class="ml-2 text-(--el-text-color-secondary)">加载中…</span>
    </div>

    <template v-else-if="row">
      <!-- 基本信息 -->
      <el-card shadow="never" class="mb-4" style="margin-top: -20px">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="分类">{{
            row.category
          }}</el-descriptions-item>
          <el-descriptions-item label="级别">{{
            row.level
          }}</el-descriptions-item>
          <el-descriptions-item label="文号">{{
            row.docNumber || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusInfo.type" effect="plain">{{
              statusInfo.label
            }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="发布机构">{{
            row.issueOrg || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="所属部门">{{
            row.dept_name || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="发布日期">{{
            row.issueDate || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="生效日期">{{
            row.effectDate || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="创建人">{{
            row.createdBy || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="录入时间">{{
            formatTime(row.createTime)
          }}</el-descriptions-item>
        </el-descriptions>
      </el-card>

      <!-- 简介 -->
      <el-card v-if="row.summary" shadow="never" class="mb-4">
        <template #header><span class="font-medium">📋 简介</span></template>
        <p class="text-sm/7">{{ row.summary }}</p>
      </el-card>

      <!-- 正文内容（带水印+搜索高亮） -->
      <el-card v-if="row.content" shadow="never" class="mb-4">
        <template #header>
          <div class="flex-bc">
            <span class="font-medium">📄 正文内容</span>
            <div class="flex items-center gap-2">
              <span
                v-if="searchKeyword && searchMatches > 0"
                class="text-xs text-(--el-text-color-secondary)"
                >找到 {{ searchMatches }} 处匹配</span
              >
            </div>
          </div>
        </template>
        <!-- 正文（水印容器，全宽） -->
        <div ref="contentBodyRef" style="position: relative; min-height: 200px; max-height: calc(100vh - 200px); overflow-y: auto;">
          <div
            class="regulation-content prose max-w-none p-2"
            :style="{ fontSize: fontSize + 'px', lineHeight: '1.8' }"
            v-html="displayContent"
          />
          <!-- 回到顶部 -->
          <transition name="fade">
            <button
              v-if="showBackTop"
              class="back-to-top"
              title="回到顶部"
              @click="contentBodyRef!.scrollTo({ top: 0, behavior: 'smooth' })"
            >↑</button>
          </transition>
        </div>

        <!-- 目录浮层（fixed，不占正文宽度） -->
        <transition name="toc-slide">
          <div v-if="tocVisible && tocList.length" class="toc-float">
            <div class="toc-title">目录</div>
            <ul class="toc-list">
              <li
                v-for="item in tocList"
                :key="item.id"
                class="toc-item"
                :class="[
                  `toc-level-${item.level}`,
                  { 'toc-active': activeAnchor === item.id }
                ]"
                @click="scrollToAnchor(item.id)"
              >
                {{ item.text }}
              </li>
            </ul>
          </div>
        </transition>
        <!-- 目录收起/展开 tab -->
        <div
          v-if="tocList.length"
          class="toc-toggle"
          @click="tocVisible = !tocVisible"
        >
          <span>{{ tocVisible ? "◀" : "▶" }}</span>
          <span class="toc-toggle-label">目录</span>
        </div>
      </el-card>

      <!-- 附件 -->
      <el-card v-if="attachUrl" shadow="never" class="mb-4">
        <template #header><span class="font-medium">📎 附件</span></template>
        <iframe
          v-if="isPdf"
          :src="attachUrl"
          class="w-full rounded"
          style="height: 500px"
        />
        <el-image
          v-else-if="isImage"
          :src="attachUrl"
          :preview-src-list="[attachUrl]"
          fit="contain"
          class="max-h-80 rounded"
        />
        <div v-else-if="isDocx">
          <el-button type="primary" plain @click="showDocxPreview = true"
            >点击预览 Word 文档</el-button
          >
          <el-link :href="attachUrl" target="_blank" type="info" class="ml-3"
            >下载原文件</el-link
          >
        </div>
        <div v-else>
          <el-link :href="attachUrl" target="_blank" type="primary"
            >点击下载附件：{{ row.attachName || "附件" }}</el-link
          >
        </div>
      </el-card>
    </template>

    <!-- Word 预览弹窗 -->
    <el-dialog
      v-model="showDocxPreview"
      :title="row?.attachName || 'Word 文档预览'"
      width="80%"
      draggable
      destroy-on-close
    >
      <div style="max-height: 70vh; overflow-y: auto">
        <DocxPreview :url="attachUrl" :file-name="row?.attachName" />
      </div>
      <template #footer>
        <el-button @click="showDocxPreview = false">关闭</el-button>
        <el-button type="primary" tag="a" :href="attachUrl" target="_blank"
          >下载原文件</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.regulation-content :deep(h1),
.regulation-content :deep(h2),
.regulation-content :deep(h3) {
  font-weight: 600;
  margin: 12px 0 6px;
}
.regulation-content :deep(p) {
  margin: 4px 0;
}
.regulation-content :deep(table) {
  border-collapse: collapse;
  width: 100%;
}
.regulation-content :deep(td),
.regulation-content :deep(th) {
  border: 1px solid var(--el-border-color);
  padding: 6px 10px;
}
.regulation-content :deep(ul),
.regulation-content :deep(ol) {
  padding-left: 1.5em;
}

/* 搜索高亮 */
.regulation-content :deep(mark.search-highlight) {
  background: #ffe066;
  color: inherit;
  padding: 0 1px;
  border-radius: 2px;
}
.regulation-content :deep(mark.search-active) {
  background: #ff9800;
  color: #fff;
  outline: 2px solid #e65100;
  border-radius: 2px;
}

.back-to-top {
  position: sticky;
  bottom: 16px;
  left: 100%;
  transform: translateX(-48px);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 16px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
  transition: background 0.2s;
  z-index: 10;
}
.back-to-top:hover { background: var(--el-color-primary-dark-2); }
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

/* 目录浮层（fixed，不占正文宽度） */
.toc-float {
  position: fixed;
  left: var(--pure-sidebar-width, 210px);
  top: 140px;
  z-index: 99;
  width: 200px;
  max-height: calc(100vh - 160px);
  overflow-y: auto;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 0 8px 8px 0;
  box-shadow: 2px 4px 12px rgba(0, 0, 0, 0.08);
  padding: 8px 0;
}
.toc-toggle {
  position: fixed;
  left: var(--pure-sidebar-width, 210px);
  top: 150px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 20px;
  padding: 8px 2px;
  background: var(--el-color-primary);
  color: #fff;
  border-radius: 0 6px 6px 0;
  cursor: pointer;
  font-size: 11px;
  box-shadow: 2px 2px 6px rgba(0, 0, 0, 0.15);
  transition: background 0.2s;
}
.toc-toggle:hover {
  background: var(--el-color-primary-dark-2);
}
.toc-toggle-label {
  writing-mode: vertical-rl;
  font-size: 11px;
  letter-spacing: 2px;
}
/* 目录展开时，toggle tab 在浮层右侧 */
.toc-float + .toc-toggle,
.toc-float ~ .toc-toggle {
  left: calc(var(--pure-sidebar-width, 210px) + 200px);
  border-radius: 0 6px 6px 0;
}
.toc-slide-enter-active,
.toc-slide-leave-active {
  transition:
    transform 0.25s ease,
    opacity 0.25s;
}
.toc-slide-enter-from,
.toc-slide-leave-to {
  transform: translateX(-100%);
  opacity: 0;
}

.toc-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--el-text-color-secondary);
  padding: 4px 12px 8px;
  letter-spacing: 0.05em;
  border-bottom: 1px solid var(--el-border-color-lighter);
  margin-bottom: 4px;
}
.toc-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.toc-item {
  font-size: 13px;
  line-height: 1.5;
  padding: 4px 12px;
  cursor: pointer;
  color: var(--el-text-color-regular);
  transition: all 0.15s;
  word-break: break-all;
}
.toc-item:hover {
  background: var(--el-fill-color);
  color: var(--el-color-primary);
}
.toc-item.toc-active {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}
.toc-level-1 {
  padding-left: 12px;
  font-weight: 600;
}
.toc-level-2 {
  padding-left: 20px;
}
.toc-level-3 {
  padding-left: 28px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.regulation-content :deep(p[id^="toc-anchor-"]) {
  scroll-margin-top: 80px;
}

/* 顶部操作栏 fixed 固定 */
.top-bar {
  position: fixed;
  top: 85px;
  left: var(--pure-sidebar-width, 210px);
  right: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 24px;
  background: var(--el-bg-color, #fff);
  border-bottom: 1px solid var(--el-border-color-lighter);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.search-input {
  width: 280px;
  margin-left: auto;
}
</style>
