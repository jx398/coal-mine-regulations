<script setup lang="ts">
import "@wangeditor/editor/dist/css/style.css";
import { Editor, Toolbar } from "@wangeditor/editor-for-vue";
import QuillEditor from "./QuillEditor.vue";
import { ref, shallowRef, onBeforeUnmount, nextTick, watch } from "vue";
import { ElMessage } from "element-plus";
import mammoth from "mammoth";
import DocxPreview from "@/components/DocxPreview/index.vue";
import { debounce } from "@pureadmin/utils";
import { http } from "@/utils/http";
import type { FormProps } from "./utils/types";
import { LEVELS } from "./utils/types";
import {
  getCategoryList,
  getRegulationDetail,
  getRegulationContentChunk
} from "@/api/regulations";
import type { CategoryItem } from "@/api/regulations";
import type { UploadFile, UploadProps } from "element-plus";

const props = withDefaults(defineProps<FormProps>(), {
  formInline: () => ({
    title: "",
    category: "安全生产",
    level: "国家级",
    docNumber: "",
    issueOrg: "",
    issueDate: "",
    effectDate: "",
    status: 1,
    summary: "",
    content: "",
    attachUrl: "",
    attachName: ""
  }),
  isAdmin: false,
  deptId: 0
});

const ruleFormRef = ref();
// 普通 ref，content 字段存储时用非响应式变量代替，避免 Vue 追踪大字符串
const newFormInline = ref({ ...props.formInline, content: "" });

// ─── 非响应式全文缓存 ───────────────────────────────────────────
// 使用普通 Map + let 变量，完全切断 Vue 响应式对大字符串的监听
const contentCache = new Map<number, string>();
let pendingHtml = ""; // 待渲染的完整 HTML（非响应式）
let drawerOpened = false; // 抽屉动画是否已完成

const contentLoaded = ref(false);
const contentLoading = ref(false);
const hasMore = ref(false);
const moreLoading = ref(false);
const editMode = ref(false); // false=只读预览，true=编辑器模式
const editorType = ref<"wangeditor" | "quill">(
  //(localStorage.getItem('reg_editor_type') as any) || 'quill'
  "quill"
);
function switchEditorType(type: "wangeditor" | "quill") {
  if (type === editorType.value) return;
  // 先保存当前编辑器内容
  if (editMode.value) {
    if (editorType.value === "quill" && quillRef.value) {
      newFormInline.value.content = quillRef.value.getHtml();
    } else if (editorType.value === "wangeditor" && editorRef.value) {
      newFormInline.value.content = editorRef.value.getHtml();
    }
  }
  // 清空旧编辑器 ref，确保新编辑器重建
  editorRef.value = null;
  editorType.value = type;
  localStorage.setItem("reg_editor_type", type);
  // 切换后重新注入内容
  if (editMode.value) {
    nextTick(() => enableEditMode());
  }
}
const quillRef = ref<InstanceType<typeof QuillEditor> | null>(null);

// 进度状态
const loadProgress = ref(0); // 0-100
const loadEta = ref(""); // 剩余时间描述
let loadStartTime = 0; // 开始加载时间戳
let loadedBytes = 0; // 已加载字符数
let totalBytes = 0; // 总字符数（后端返回）
const showDocxPreview = ref(false);
const showPdfPreview = ref(false);
const showImgPreview = ref(false);

// 只读预览内容（非响应式字符串拼接，不触发 Vue 追踪）
let previewChunks: string[] = [];
const previewHtml = ref(""); // 兜底
const previewBodyRef = ref<HTMLElement | null>(null);
const formPreviewContainerRef = ref<HTMLElement | null>(null);

// ── 目录宽度拖拽 ──────────────────────────────────────
const tocWidth = ref(200);
let _dragging = false;
let _dragStartX = 0;
let _dragStartW = 0;
function onDividerMousedown(e: MouseEvent) {
  _dragging = true;
  _dragStartX = e.clientX;
  _dragStartW = tocWidth.value;
  document.addEventListener('mousemove', onDividerMousemove);
  document.addEventListener('mouseup', onDividerMouseup);
  e.preventDefault();
}
function onDividerMousemove(e: MouseEvent) {
  if (!_dragging) return;
  const delta = e.clientX - _dragStartX;
  tocWidth.value = Math.max(80, Math.min(400, _dragStartW + delta));
}
function onDividerMouseup() {
  _dragging = false;
  document.removeEventListener('mousemove', onDividerMousemove);
  document.removeEventListener('mouseup', onDividerMouseup);
}
let _pendingHtmlQueue: string[] = []; // 等待 DOM 挂载的队列

// ── 目录 ─────────────────────────────────────────────
interface TocItem { id: string; level: 1 | 2 | 3; text: string; }
const tocList = ref<TocItem[]>([]);
const tocVisible = ref(true);
const activeAnchor = ref("");

function buildToc(html: string) {
  if (!html) { tocList.value = []; return; }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const items: TocItem[] = [];
  let idx = 0;
  const headings = doc.querySelectorAll("h1, h2, h3");
  if (headings.length > 0) {
    const levelMap: Record<string, 1 | 2 | 3> = { H1: 1, H2: 2, H3: 3 };
    headings.forEach(h => {
      const text = (h.textContent ?? "").trim();
      if (!text) return;
      items.push({ id: `toc-anchor-${idx++}`, level: levelMap[h.tagName] ?? 2, text: text.slice(0, 60) });
    });
  } else {
    const levelMap: Record<string, 1 | 2 | 3> = { 编: 1, 章: 2, 节: 3 };
    doc.querySelectorAll("p").forEach(p => {
      const text = (p.textContent ?? "").trim();
      const m = text.match(/第[\d一二三四五六七八九十百千零〇]+(编|章|节)/);
      if (m) items.push({ id: `toc-anchor-${idx++}`, level: levelMap[m[1]], text: text.slice(0, 40) });
    });
  }
  tocList.value = items;
}

/** 给 HTML 里的标题/编章节元素注入锚点 id，与 buildToc 保持同步 */
function injectAnchors(html: string): string {
  if (!html) return html;
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  let idx = 0;
  const headings = doc.querySelectorAll("h1, h2, h3");
  if (headings.length > 0) {
    headings.forEach(h => {
      if ((h.textContent ?? "").trim()) h.id = `toc-anchor-${idx++}`;
    });
  } else {
    const centerReg = /第[\d一二三四五六七八九十百千零〇]+(编|章|节)/;
    doc.querySelectorAll("p").forEach(p => {
      if (centerReg.test(p.textContent ?? "")) p.id = `toc-anchor-${idx++}`;
    });
  }
  return doc.querySelector("div")!.innerHTML;
}

function scrollToAnchorForm(id: string) {
  activeAnchor.value = id;
  nextTick(() => {
    if (editMode.value) {
      // 编辑模式：先尝试 getElementById
      let el: HTMLElement | null = document.getElementById(id);
      if (!el) {
        const tocItem = tocList.value.find(t => t.id === id);
        if (tocItem) {
          const editorEl = (editorType.value === 'quill'
            ? document.querySelector('.ql-editor')
            : document.querySelector('.w-e-text-container [contenteditable]')) as HTMLElement | null;
          if (editorEl) {
            const searchText = tocItem.text.trim();
            const nodes = editorEl.querySelectorAll('h1,h2,h3,p,strong');
            for (const node of Array.from(nodes)) {
              const nodeText = (node.textContent ?? "").trim();
              // 用 includes 而非 startsWith，兼容带序号前缀的情况
              if (nodeText.includes(searchText) || searchText.includes(nodeText.slice(0, 6))) {
                el = node as HTMLElement;
                break;
              }
            }
          }
        }
      }
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }
    // 预览模式：在滚动容器内滚动
    const el = document.getElementById(id);
    if (!el) return;
    const container = formPreviewContainerRef.value as HTMLElement;
    if (!container) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const offset = elRect.top - containerRect.top + container.scrollTop - 8;
    container.scrollTo({ top: Math.max(0, offset), behavior: "smooth" });
  });
}

/** 向预览容器追加 HTML 片段（不替换整体，保留滚动位置） */
function appendPreviewHtml(html: string) {
  const el = previewBodyRef.value;
  if (el) {
    if (_pendingHtmlQueue.length) {
      el.insertAdjacentHTML("beforeend", _pendingHtmlQueue.join(""));
      _pendingHtmlQueue = [];
    }
    el.insertAdjacentHTML("beforeend", html);
  } else {
    _pendingHtmlQueue.push(html);
    nextTick(() => {
      const el2 = previewBodyRef.value;
      if (el2 && _pendingHtmlQueue.length) {
        el2.insertAdjacentHTML("beforeend", _pendingHtmlQueue.join(""));
        _pendingHtmlQueue = [];
      }
    });
  }
}

/** 重置预览容器内容（大内容分批插入，避免主线程阻塞） */
function resetPreviewHtml(html = "") {
  _pendingHtmlQueue = [];
  const el = previewBodyRef.value;
  const doSet = (target: HTMLElement) => {
    target.innerHTML = "";
    if (!html) return;
    // 超过 20000 字符时分批插入
    const BATCH = 20000;
    if (html.length <= BATCH) {
      target.innerHTML = html;
      return;
    }
    // 分批插入，每批用 requestAnimationFrame 让浏览器喘气
    const chunks: string[] = [];
    let remaining = html;
    while (remaining.length > 0) {
      chunks.push(remaining.slice(0, BATCH));
      remaining = remaining.slice(BATCH);
    }
    let i = 0;
    const insertNext = () => {
      if (i >= chunks.length) return;
      target.insertAdjacentHTML("beforeend", chunks[i++]);
      requestAnimationFrame(insertNext);
    };
    requestAnimationFrame(insertNext);
  };
  if (el) {
    doSet(el);
  } else {
    nextTick(() => {
      if (previewBodyRef.value) doSet(previewBodyRef.value);
    });
  }
}

/**
 * 标签安全截断：在 maxLen 处找最近的块级标签结束位置
 * 支持 </p> </table> </ul> </ol> </blockquote> </h1~h6>
 */
function truncateHtml(html: string, maxLen: number): string {
  if (html.length <= maxLen) return html;
  const endings = [
    "</p>",
    "</table>",
    "</ul>",
    "</ol>",
    "</blockquote>",
    "</h1>",
    "</h2>",
    "</h3>",
    "</h4>",
    "</h5>",
    "</h6>"
  ];
  let best = -1;
  for (const tag of endings) {
    const idx = html.lastIndexOf(tag, maxLen);
    if (idx > best) best = idx + tag.length;
  }
  return html.slice(0, best > 0 ? best : maxLen);
}

/** 将第一块注入编辑器（直接写 innerHTML，绕过 WangEditor 全量解析） */
function injectHtml(html: string, onDone?: () => void) {
  if (!editorRef.value) {
    onDone?.();
    return;
  }
  editorLoading.value = true;
  nextTick(() =>
    requestAnimationFrame(() => {
      try {
        // 直接操作底层 contenteditable DOM，不触发 WangEditor 解析整棵树
        const el =
          (editorRef.value.getEditableContainer?.() as HTMLElement) ??
          (editorRef.value.$el?.querySelector?.(
            "[contenteditable]"
          ) as HTMLElement) ??
          null;
        if (el) {
          el.innerHTML = html;
        } else {
          editorRef.value.setHtml(html);
        }
      } catch {
        editorRef.value.setHtml(html);
      }
      editorLoading.value = false;
      onDone?.();
    })
  );
}

// ─── 分段滚动懒加载 ─────────────────────────────────────────────
const CHUNK_SIZE = 5000;
let chunks: string[] = [];
let chunkIndex = 0;
let observer: IntersectionObserver | null = null;
const sentinelRef = ref<HTMLElement | null>(null);

function splitChunks(html: string): string[] {
  const result: string[] = [];
  let remaining = html;
  while (remaining.length > 0) {
    if (remaining.length <= CHUNK_SIZE) {
      result.push(remaining);
      break;
    }
    const endings = [
      "</p>",
      "</table>",
      "</ul>",
      "</ol>",
      "</h1>",
      "</h2>",
      "</h3>"
    ];
    let best = -1;
    for (const tag of endings) {
      const idx = remaining.lastIndexOf(tag, CHUNK_SIZE);
      if (idx > best) best = idx + tag.length;
    }
    const cut = best > 0 ? best : CHUNK_SIZE;
    result.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut);
  }
  return result;
}

/** 追加下一块（只读预览模式：直接拼 previewHtml；编辑模式：追加到编辑器） */
async function appendNextChunk() {
  const id = props.formInline.id;
  if (!id) return;
  // 如果正在执行 loadAllContent，跳过避免并发
  if (contentLoading.value) return;
  const page = chunkIndex;
  try {
    const res = await getRegulationContentChunk(id, page);
    if (res.code === 0 && res.data?.chunk) {
      chunkIndex++;
      const chunk = res.data.chunk;
      newFormInline.value.content += chunk;

      // ── 更新进度 ──
      loadedBytes += chunk.length;
      if (res.data.total > 0) totalBytes = res.data.total;
      loadProgress.value =
        totalBytes > 0
          ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100))
          : 99;
      const elapsed = (Date.now() - loadStartTime) / 1000;
      const speed = elapsed > 0 ? loadedBytes / elapsed : 0;
      const remaining = speed > 0 ? (totalBytes - loadedBytes) / speed : 0;
      if (remaining < 1) loadEta.value = "即将完成";
      else if (remaining < 60) loadEta.value = `约 ${Math.ceil(remaining)} 秒`;
      else loadEta.value = `约 ${Math.ceil(remaining / 60)} 分钟`;

      if (!editMode.value) {
        previewChunks.push(chunk);
        appendPreviewHtml(chunk);
      } else if (editorRef.value) {
        editorRef.value.select([]);
        editorRef.value.dangerouslyInsertHtml(chunk);
      }

      if (!res.data.hasMore) {
        hasMore.value = false;
        loadProgress.value = 100;
        loadEta.value = "";
        disconnectObserver();
      }
    } else {
      hasMore.value = false;
      loadProgress.value = 100;
      loadEta.value = "";
      disconnectObserver();
    }
  } catch (e: any) {
    ElMessage.error("加载失败：" + e.message);
  }
}

function disconnectObserver() {
  observer?.disconnect();
  observer = null;
}

function startObserver() {
  disconnectObserver();
  nextTick(() => {
    if (!sentinelRef.value) return;

    // 找到刚才定义的滚动容器
    const scrollRoot = document.getElementById("editor-scroll-container");

    observer = new IntersectionObserver(
      entries => {
        // 当哨兵进入视口，且当前没有在加载中
        if (entries[0].isIntersecting && !moreLoading.value && hasMore.value) {
          console.log("触底了，准备加载下一块...");
          moreLoading.value = true;
          appendNextChunk().finally(() => {
            moreLoading.value = false;
          });
        }
      },
      {
        root: scrollRoot, // 关键：指定滚动容器
        threshold: 0.1,
        rootMargin: "0px 0px 100px 0px" // 提前 100px 触发，体验更流畅
      }
    );
    observer.observe(sentinelRef.value);
  });
}

function loadMoreContent() {
  if (moreLoading.value) return;
  moreLoading.value = true;
  appendNextChunk().finally(() => {
    moreLoading.value = false;
  });
}

/** 处理第一段 HTML：直接显示在只读预览，并根据 hasMore 决定是否启动懒加载 */
function applyContent(firstChunk: string, hasMoreChunks = false, total = 0) {
  if (!firstChunk && !hasMoreChunks) return;
  newFormInline.value.content = firstChunk;
  previewChunks = [firstChunk];
  chunks = [];
  chunkIndex = 1;
  hasMore.value = hasMoreChunks;
  // 初始化进度
  totalBytes = total || firstChunk.length;
  loadedBytes = firstChunk.length;
  loadStartTime = Date.now();
  loadProgress.value =
    totalBytes > 0 ? Math.round((loadedBytes / totalBytes) * 100) : 100;
  loadEta.value = "";
  buildToc(firstChunk);
  // 先设置 contentLoaded，让 v-else DOM 渲染出来，再设置内容
  contentLoaded.value = true;
  nextTick(() => {
    resetPreviewHtml(injectAnchors(firstChunk));
    if (hasMoreChunks) nextTick(() => startObserver());
  });
}

/** 切换回只读预览模式（保存编辑器当前内容到 previewHtml） */
function switchToPreview() {
  const html = editorRef.value
    ? editorRef.value.getHtml()
    : newFormInline.value.content;
  newFormInline.value.content = html;
  previewChunks = [html];
  // 先切换模式，让 previewBodyRef DOM 渲染出来
  editMode.value = false;
  disconnectObserver();
  // 等 DOM 切换后再设置内容
  nextTick(() => {
    buildToc(html);
    resetPreviewHtml(injectAnchors(html));
    if (hasMore.value) nextTick(() => startObserver());
  });
}

/** 加载全部剩余内容（逐段请求，实时更新进度条） */
async function loadAllContent() {
  const id = props.formInline.id;
  if (!id || !hasMore.value) return;
  contentLoading.value = true;
  moreLoading.value = false;
  disconnectObserver();
  loadStartTime = Date.now();
  // 用非响应式变量累积，避免 Vue 响应式 watch 干扰
  let accumulated = newFormInline.value.content;
  try {
    while (hasMore.value) {
      const res = await getRegulationContentChunk(id, chunkIndex);
      if (res.code === 0 && res.data?.chunk) {
        chunkIndex++;
        const chunk = res.data.chunk;
        accumulated += chunk;

        // 更新进度
        loadedBytes += chunk.length;
        if (res.data.total > 0) totalBytes = res.data.total;
        loadProgress.value =
          totalBytes > 0
            ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100))
            : 99;
        const elapsed = (Date.now() - loadStartTime) / 1000;
        const speed = elapsed > 0 ? loadedBytes / elapsed : 0;
        const remaining = speed > 0 ? (totalBytes - loadedBytes) / speed : 0;
        if (remaining < 1) loadEta.value = "即将完成";
        else if (remaining < 60)
          loadEta.value = `约 ${Math.ceil(remaining)} 秒`;
        else loadEta.value = `约 ${Math.ceil(remaining / 60)} 分钟`;

        if (editMode.value && editorRef.value) {
          try {
            editorRef.value.dangerouslyInsertHtml(chunk);
          } catch {
            editorRef.value.setHtml(accumulated);
          }
        } else {
          previewChunks.push(chunk);
          appendPreviewHtml(chunk);
        }

        if (!res.data.hasMore) {
          hasMore.value = false;
          loadProgress.value = 100;
          loadEta.value = "";
          ElMessage.success("全部内容已加载");
        }
        await new Promise(r => requestAnimationFrame(r));
      } else {
        hasMore.value = false;
        loadProgress.value = 100;
        loadEta.value = "";
        break;
      }
    }
  } catch (e: any) {
    ElMessage.error("加载失败：" + e.message);
  } finally {
    // 加载完成后一次性同步到响应式变量（只更新 content，不触发完整 watch）
    newFormInline.value.content = accumulated;
    contentLoading.value = false;
  }
}
async function enableEditMode() {
  editMode.value = true;
  editorLoading.value = true;
  editorLoadProgress.value = 0;
  editorLoadEta.value = "正在准备…";
  disconnectObserver();
  const html =
    newFormInline.value.content || previewChunks.join("") || "<p></p>";

  await nextTick();
  await new Promise(r => requestAnimationFrame(r));
  await new Promise(r => requestAnimationFrame(r));

  // 等对应编辑器挂载
  if (editorType.value === "quill") {
    await new Promise<void>(resolve => {
      const wait = () =>
        quillRef.value ? resolve() : requestAnimationFrame(wait);
      wait();
    });
  } else {
    await new Promise<void>(resolve => {
      const wait = () =>
        editorRef.value ? resolve() : requestAnimationFrame(wait);
      wait();
    });
  }

  // 快速推进到 80%，让用户看到进度在动
  editorLoadProgress.value = 5;
  editorLoadEta.value = "正在渲染内容…";
  await new Promise(r => setTimeout(r, 30));
  editorLoadProgress.value = 30;
  await new Promise(r => setTimeout(r, 30));
  editorLoadProgress.value = 60;
  await new Promise(r => setTimeout(r, 30));
  editorLoadProgress.value = 80;
  editorLoadEta.value = "即将完成";
  await new Promise(r => setTimeout(r, 30));

  // 注入内容
  if (editorType.value === "quill") {
    quillRef.value?.setHtml(html);
  } else {
    editMode.value = false;
    editorRef.value.setHtml(html);
    editMode.value = true;
  }

  editorLoadProgress.value = 100;
  editorLoadEta.value = "";
  setTimeout(() => {
    editorLoading.value = false;
    // 注入锚点 id 到编辑器 DOM，使目录跳转可用
    injectAnchorsToEditor();
  }, 200);
}

/** 给编辑器 DOM 里的目录元素注入锚点 id */
function injectAnchorsToEditor() {
  const editorEl = (editorType.value === 'quill'
    ? document.querySelector('.ql-editor')
    : document.querySelector('.w-e-text-container [contenteditable]')) as HTMLElement | null;
  if (!editorEl) return;
  const items = tocList.value;
  if (!items.length) return;
  let idx = 0;
  const headings = editorEl.querySelectorAll('h1, h2, h3');
  if (headings.length > 0) {
    headings.forEach(h => {
      if ((h.textContent ?? '').trim() && idx < items.length) {
        (h as HTMLElement).id = items[idx++].id;
      }
    });
  } else {
    const centerReg = /第[\d一二三四五六七八九十百千零〇]+(编|章|节)/;
    editorEl.querySelectorAll('p').forEach(p => {
      if (centerReg.test(p.textContent ?? '') && idx < items.length) {
        p.id = items[idx++].id;
      }
    });
  }
}
function onDrawerOpened() {
  drawerOpened = true;
  if (pendingHtml) {
    const hasMoreChunks = !!(props.formInline as any)._hasMoreChunks;
    const total = (props.formInline as any)._contentTotal || 0;
    applyContent(pendingHtml, hasMoreChunks, total);
    pendingHtml = "";
  } else {
    const id = props.formInline.id;
    if (!id) {
      contentLoaded.value = true;
    }
    // 否则等 watch 触发
  }
}

// ─── 每次打开抽屉/切换法规时重置状态 ──────────────────────────
watch(
  () => props.formInline,
  val => {
    drawerOpened = false;
    contentLoaded.value = false;
    hasMore.value = false;
    editMode.value = !!!val.id; // 新增时直接进入编辑模式
    chunks = [];
    chunkIndex = 0;
    disconnectObserver();
    // 如果正在加载全部内容，不重置（避免覆盖已追加的内容）
    if (contentLoading.value) return;
    newFormInline.value = { ...val, content: "" };
    nextTick(() => ruleFormRef.value?.clearValidate());
    attachFileList.value = [];
    showDocxPreview.value = false;
    showPdfPreview.value = false;
    showImgPreview.value = false;
    if (editorRef.value) editorRef.value.setHtml("");
    resetPreviewHtml("");
    previewChunks = [];

    if (val.content) {
      const hasMoreChunks = !!(val as any)._hasMoreChunks;
      const total = (val as any)._contentTotal || 0;
      pendingHtml = val.content;
      newFormInline.value.content = val.content;
      if (drawerOpened) {
        applyContent(val.content, hasMoreChunks, total);
        pendingHtml = "";
      }
    } else {
      pendingHtml = "";
    }
  },
  { immediate: false, deep: false }
);

// ─── 备用监听：content 单独更新时触发 ───
watch(
  () => props.formInline.content,
  html => {
    if (!html) return;
    const hasMoreChunks = !!(props.formInline as any)._hasMoreChunks;
    pendingHtml = html;
    newFormInline.value.content = html;
    if (drawerOpened) {
      applyContent(html, hasMoreChunks);
      pendingHtml = "";
    }
  }
);

// ─── 附件列表 ────────────────────────────────────────────────
const attachFileList = ref<UploadFile[]>([]);

// ─── 分类列表 ────────────────────────────────────────────────
const categories = ref<CategoryItem[]>([]);
async function loadCategories() {
  const res = await getCategoryList();
  if (res.code === 0) categories.value = res.data ?? [];
}
loadCategories();

const editorRef = shallowRef();
const editorLoading = ref(false);
const editorLoadProgress = ref(0);
const editorLoadEta = ref("");
let _editorLoadTimer: ReturnType<typeof setInterval> | null = null;

function startEditorProgress() {
  editorLoadProgress.value = 0;
  editorLoadEta.value = "";
  const start = Date.now();
  _editorLoadTimer = setInterval(() => {
    const elapsed = (Date.now() - start) / 1000;
    // 模拟进度：前 80% 较快，后 20% 慢（等待 setHtml 完成）
    const p = Math.min(90, Math.round(elapsed / 0.05));
    editorLoadProgress.value = p;
    const remaining = Math.max(0, (90 - p) * 0.05);
    editorLoadEta.value =
      remaining < 1 ? "即将完成" : `约 ${Math.ceil(remaining)} 秒`;
  }, 50);
}

function stopEditorProgress() {
  if (_editorLoadTimer) {
    clearInterval(_editorLoadTimer);
    _editorLoadTimer = null;
  }
  editorLoadProgress.value = 100;
  editorLoadEta.value = "";
}
const toolbarConfig: any = { excludeKeys: ["fullScreen", "group-video"] };
const editorConfig = { placeholder: "请输入法规正文内容...", MENU_CONF: {} };

// ⚡ debounce 300ms：停止输入后才序列化 HTML，避免击键卡顿
const syncContent = debounce((editor: any) => {
  newFormInline.value.content = editor.getHtml();
}, 300);

function handleEditorCreated(editor: any) {
  editorRef.value = editor;
  // 编辑器创建时不自动注入，由 enableEditMode / applyContent 控制时序
}
function handleEditorChange(editor: any) {
  // 只在编辑模式下同步，且不覆盖正在追加中的内容
  if (editMode.value) {
    syncContent(editor);
    // 实时更新目录（debounce 已在 syncContent 里）
    buildToc(editor.getHtml());
  }
}
onBeforeUnmount(() => {
  disconnectObserver();
  syncContent.cancel?.();
  editorRef.value?.destroy();
});

// ── Word 导入 ────────────────────────────────────────────────
const wordInputRef = ref<HTMLInputElement | null>(null);
const wordImporting = ref(false);
function triggerWordImport() {
  wordInputRef.value?.click();
}
async function handleWordFile(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (!file.name.match(/\.docx?$/i)) {
    ElMessage.warning("仅支持 .doc / .docx 格式");
    return;
  }
  wordImporting.value = true;
  try {
    const ab = await file.arrayBuffer();
    const result = await mammoth.convertToHtml(
      { arrayBuffer: ab },
      {
        styleMap: [
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          "p[style-name='标题 1'] => h1:fresh",
          "p[style-name='标题 2'] => h2:fresh",
          "p[style-name='标题 3'] => h3:fresh",
          "b => strong",
          "i => em",
          "u => u",
          "strike => s",
          "table => table",
          "tr => tr",
          "td => td",
          "th => th"
        ]
      }
    );
    const html = result.value;
    if (editorRef.value) {
      editorRef.value.setHtml(html);
      newFormInline.value.content = editorRef.value.getHtml();
    } else {
      newFormInline.value.content = html;
    }
    ElMessage.success("Word 内容导入成功");
  } catch (err: any) {
    ElMessage.error(`导入失败：${err.message}`);
  } finally {
    wordImporting.value = false;
    if (wordInputRef.value) wordInputRef.value.value = "";
  }
}

// ── 附件上传 ─────────────────────────────────────────────────
const uploadAction = "http://localhost:5320/upload/attach";
const handleAttachSuccess: UploadProps["onSuccess"] = (response: any) => {
  if (response.code === 0) {
    newFormInline.value.attachUrl = response.data.url;
    newFormInline.value.attachName = response.data.filename;
    ElMessage.success("附件上传成功");
  } else {
    ElMessage.error(response.message || "上传失败");
  }
};
const handleAttachRemove = async () => {
  const url = newFormInline.value.attachUrl;
  if (url) {
    try {
      await http.request("delete", "/upload/attach", { data: { url } });
    } catch (e) {
      // 删除失败不阻断前端流程
    }
  }
  newFormInline.value.attachUrl = "";
  newFormInline.value.attachName = "";
  attachFileList.value = [];
};
const beforeAttachUpload: UploadProps["beforeUpload"] = file => {
  const allowed = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
    "image/gif"
  ];
  if (!allowed.includes(file.type)) {
    ElMessage.warning("仅支持 PDF、Word、图片格式");
    return false;
  }
  if (file.size / 1024 / 1024 > 20) {
    ElMessage.warning("文件大小不能超过 20MB");
    return false;
  }
  return true;
};

function getRef() {
  return ruleFormRef.value;
}
function getData() {
  const data = { ...newFormInline.value };
  if (editMode.value) {
    if (editorType.value === "quill" && quillRef.value) {
      data.content = quillRef.value.getHtml();
    } else if (editorRef.value) {
      data.content = editorRef.value.getHtml();
    }
  } else {
    data.content = newFormInline.value.content || previewChunks.join("");
  }
  return data;
}
defineExpose({
  getRef,
  getData,
  onDrawerOpened,
  hasMoreContent: () => hasMore.value,
  loadAllContent,
  getLoadProgress: () => loadProgress.value,
  getLoadEta: () => loadEta.value,
  isLoading: () => contentLoading.value
});

const rules = {
  title: [{ required: true, message: "请输入法规标题", trigger: "blur" }],
  category: [{ required: true, message: "请选择分类", trigger: "change" }],
  level: [{ required: true, message: "请选择级别", trigger: "change" }]
};
</script>

<template>
  <el-form
    ref="ruleFormRef"
    :model="newFormInline"
    :rules="rules"
    label-width="90px"
    class="px-2"
  >
    <el-row :gutter="16">
      <el-col :span="24">
        <el-form-item label="法规标题" prop="title">
          <el-input
            v-model="newFormInline.title"
            placeholder="请输入法规标题"
            clearable
          />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="分类" prop="category">
          <el-select
            v-model="newFormInline.category"
            placeholder="请选择分类"
            class="w-full"
          >
            <el-option
              v-for="c in categories"
              :key="c.id"
              :label="c.name"
              :value="c.name"
            />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="级别" prop="level">
          <el-select
            v-model="newFormInline.level"
            placeholder="请选择级别"
            class="w-full"
          >
            <el-option v-for="l in LEVELS" :key="l" :label="l" :value="l" />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="文号">
          <el-input
            v-model="newFormInline.docNumber"
            placeholder="例：主席令第65号"
            clearable
          />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="状态">
          <el-select v-model="newFormInline.status" class="w-full">
            <el-option :value="1" label="有效" />
            <el-option :value="0" label="废止" />
            <el-option :value="2" label="修订中" />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="24">
        <el-form-item label="发布机构">
          <el-input
            v-model="newFormInline.issueOrg"
            placeholder="请输入发布机构"
            clearable
          />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="发布日期">
          <el-date-picker
            v-model="newFormInline.issueDate"
            type="date"
            placeholder="选择发布日期"
            value-format="YYYY-MM-DD"
            class="w-full"
          />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="生效日期">
          <el-date-picker
            v-model="newFormInline.effectDate"
            type="date"
            placeholder="选择生效日期"
            value-format="YYYY-MM-DD"
            class="w-full"
          />
        </el-form-item>
      </el-col>
      <el-col :span="24">
        <el-form-item label="简介">
          <el-input
            v-model="newFormInline.summary"
            type="textarea"
            :rows="2"
            placeholder="请输入法规简介"
          />
        </el-form-item>
      </el-col>

      <!-- WangEditor 富文本正文 -->
      <el-col :span="24">
        <el-form-item label="正文内容">
          <div class="flex items-center gap-2 mb-2">
            <el-button
              size="small"
              type="primary"
              plain
              :loading="wordImporting"
              @click="triggerWordImport"
            >
              导入 Word (.docx)
            </el-button>
            <!-- 状态标签和编辑按钮 -->
            <template v-if="props.formInline.id">
              <el-tag
                v-if="contentLoaded && !hasMore && !editMode"
                type="success"
                size="small"
                >✓ 预览已加载</el-tag
              >
              <el-tag v-else-if="!contentLoaded" type="info" size="small">
                <el-icon class="is-loading mr-1"
                  ><i class="i-ep:loading" /></el-icon
                >正文加载中…
              </el-tag>
              <el-button
                v-if="contentLoaded && !editMode"
                size="small"
                type="primary"
                :loading="contentLoading"
                @click="enableEditMode"
                >✏️ 编辑全文</el-button
              >
              <el-button
                v-if="contentLoaded && !editMode && hasMore"
                size="small"
                type="warning"
                plain
                :loading="contentLoading"
                @click="loadAllContent"
                >⬇ 加载全部</el-button
              >
              <template v-if="contentLoading && !editMode">
                <el-progress
                  :percentage="loadProgress"
                  :stroke-width="6"
                  style="width: 100px"
                />
                <span
                  class="text-xs text-(--el-text-color-secondary) whitespace-nowrap"
                  >{{ loadEta }}</span
                >
              </template>
              <!-- 编辑模式下的操作按钮 -->
              <template v-if="editMode">
                <el-tag type="warning" size="small">✏️ 编辑中</el-tag>
                <el-segmented
                  :model-value="editorType"
                  size="small"
                  :options="[
                    { label: 'WangEditor', value: 'wangeditor' },
                    { label: 'Quill（快速）', value: 'quill' }
                  ]"
                  style="margin: 0 4px"
                  @change="(v: any) => switchEditorType(v)"
                />
                <el-button
                  size="small"
                  type="info"
                  plain
                  @click="switchToPreview"
                  >👁 切换预览</el-button
                >
                <template v-if="hasMore">
                  <el-button
                    size="small"
                    type="warning"
                    plain
                    :loading="contentLoading"
                    @click="loadAllContent"
                    >⬇ 加载全部</el-button
                  >
                  <div
                    v-if="contentLoading"
                    class="flex items-center gap-1"
                    style="min-width: 160px"
                  >
                    <el-progress
                      :percentage="loadProgress"
                      :stroke-width="6"
                      style="flex: 1"
                    />
                    <span
                      class="text-xs text-(--el-text-color-secondary) whitespace-nowrap"
                      >{{ loadEta }}</span
                    >
                  </div>
                </template>
              </template>
            </template>
            <span class="text-xs text-(--el-text-color-secondary)"
              >将 Word 文档（含表格/标题/格式）导入到富文本编辑器</span
            >
            <input
              ref="wordInputRef"
              type="file"
              accept=".doc,.docx"
              class="hidden"
              @change="handleWordFile"
            />
          </div>
          <!-- 正文区域 -->
          <!-- 只读预览模式（默认，内容快速显示） -->
          <div
            v-if="!editMode"
            style="display: flex; align-items: flex-start; gap: 0;"
          >
            <!-- 目录侧边栏 -->
            <div
              v-if="tocList.length"
              class="toc-sidebar"
              :class="{ 'toc-sidebar--collapsed': !tocVisible }"
            >
              <!-- 折叠按钮 -->
              <div class="toc-collapse-btn" @click="tocVisible = !tocVisible" :title="tocVisible ? '收起目录' : '展开目录'">
                <span class="toc-collapse-icon">{{ tocVisible ? '‹' : '›' }}</span>
              </div>
              <!-- 目录内容 -->
              <div v-show="tocVisible" class="toc-sidebar-content">
                <div class="toc-title">目录</div>
                <ul class="toc-list">
                  <li
                    v-for="item in tocList"
                    :key="item.id"
                    class="toc-item"
                    :class="[`toc-level-${item.level}`, { 'toc-active': activeAnchor === item.id }]"
                    @click="scrollToAnchorForm(item.id)"
                  >{{ item.text }}</li>
                </ul>
              </div>
            </div>
            <!-- 正文容器 -->
            <div
              class="border border-(--el-border-color) rounded overflow-auto bg-(--el-fill-color-blank) prose max-w-none"
              ref="formPreviewContainerRef"
              style="flex: 1; min-width: 0; min-height: 200px; max-height: 500px; padding: 12px 16px; position: relative;"
            >
              <div
                v-if="!contentLoaded"
                style="
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  height: 120px;
                  gap: 8px;
                "
              >
                <el-icon class="is-loading" style="font-size: 20px"
                  ><i class="i-ep:loading"
                /></el-icon>
                <span class="text-sm text-(--el-text-color-secondary)"
                  >正文加载中…</span
                >
              </div>
              <div v-else ref="previewBodyRef" class="regulation-preview" />
              <!-- 哨兵：滚动到底自动追加下一段 -->
              <div
                v-if="hasMore"
                ref="sentinelRef"
                class="mt-2 border-t border-(--el-border-color) cursor-pointer"
                @click="loadMoreContent"
              >
                <div
                  class="w-full bg-(--el-fill-color) rounded-full overflow-hidden"
                  style="height: 4px"
                >
                  <div
                    class="h-full bg-(--el-color-primary) transition-all duration-300"
                    :style="{ width: loadProgress + '%' }"
                  />
                </div>
                <div
                  class="flex-c gap-2 py-2 text-sm hover:text-(--el-color-primary) transition-colors"
                >
                  <el-icon v-if="moreLoading || contentLoading" class="is-loading"
                    ><i class="i-ep:loading"
                  /></el-icon>
                  <span v-if="moreLoading"
                    >已加载 {{ loadProgress }}%{{
                      loadEta ? " · 剩余 " + loadEta : ""
                    }}</span
                  >
                  <span v-else-if="contentLoading"
                    >加载中 {{ loadProgress }}%{{
                      loadEta ? " · 剩余 " + loadEta : ""
                    }}</span
                  >
                  <span v-else
                    >▼ 滚动或点击加载更多（{{ loadProgress }}% 已加载）</span
                  >
                </div>
              </div>
            </div><!-- end formPreviewContainerRef -->
          </div><!-- end v-if="!editMode" -->
          <!-- 编辑器模式（点击「编辑全文」后显示） -->
          <div v-if="editMode" style="display: flex; align-items: flex-start; gap: 0;">
            <!-- 目录侧边栏（编辑模式） -->
            <div
              v-if="tocList.length"
              class="toc-sidebar"
              :class="{ 'toc-sidebar--collapsed': !tocVisible }"
            >
              <div class="toc-collapse-btn" @click="tocVisible = !tocVisible" :title="tocVisible ? '收起目录' : '展开目录'">
                <span class="toc-collapse-icon">{{ tocVisible ? '‹' : '›' }}</span>
              </div>
              <div v-show="tocVisible" class="toc-sidebar-content">
                <div class="toc-title">目录</div>
                <ul class="toc-list">
                  <li
                    v-for="item in tocList"
                    :key="item.id"
                    class="toc-item"
                    :class="[`toc-level-${item.level}`, { 'toc-active': activeAnchor === item.id }]"
                    @click="scrollToAnchorForm(item.id)"
                  >{{ item.text }}</li>
                </ul>
              </div>
            </div>
            <div
              class="wangeditor-wrap border border-(--el-border-color) rounded overflow-hidden"
              style="position: relative; flex: 1; min-width: 0;"
            >
            <div
              v-if="editorLoading"
              style="
                position: absolute;
                inset: 0;
                z-index: 20;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                background: rgba(255, 255, 255, 0.92);
                gap: 12px;
              "
            >
              <div class="text-sm font-medium text-(--el-text-color-primary)">
                正在载入编辑器内容…
              </div>
              <el-progress
                :percentage="editorLoadProgress"
                :stroke-width="8"
                style="width: 260px"
                :format="(p: number) => (p < 100 ? p + '%' : '完成')"
              />
              <span class="text-xs text-(--el-text-color-secondary)">{{
                editorLoadEta
              }}</span>
            </div>
            <!-- Quill 编辑器 -->
            <QuillEditor
              v-if="editorType === 'quill'"
              ref="quillRef"
              :model-value="newFormInline.content"
              @update:model-value="
                v => {
                  if (editMode) { newFormInline.content = v; buildToc(v); }
                }
              "
            />
            <!-- WangEditor -->
            <template v-if="editorType === 'wangeditor'">
              <Toolbar
                :editor="editorRef"
                :defaultConfig="toolbarConfig"
                mode="default"
                style="border-bottom: 1px solid #ccc"
              />
              <Editor
                :defaultConfig="editorConfig"
                mode="default"
                style="height: 500px; overflow-y: auto"
                @onCreated="handleEditorCreated"
                @onChange="handleEditorChange"
              />
            </template><!-- end WangEditor -->
            <!-- 哨兵元素：进入视口时自动追加下一块 -->
            <div
              v-if="hasMore"
              ref="sentinelRef"
              class="border-t border-(--el-border-color) cursor-pointer"
              @click="loadMoreContent"
            >
              <div
                class="w-full bg-(--el-fill-color) overflow-hidden"
                style="height: 4px"
              >
                <div
                  class="h-full bg-(--el-color-primary) transition-all duration-300"
                  :style="{ width: loadProgress + '%' }"
                />
              </div>
              <div
                class="flex-c gap-2 py-2 text-sm bg-(--el-fill-color-light) hover:bg-(--el-fill-color) transition-colors"
              >
                <el-icon v-if="moreLoading || contentLoading" class="is-loading"
                  ><i class="i-ep:loading"
                /></el-icon>
                <span class="text-(--el-color-primary)">
                  <template v-if="moreLoading"
                    >已加载 {{ loadProgress }}%{{
                      loadEta ? " · 剩余 " + loadEta : ""
                    }}</template
                  >
                  <template v-else
                    >▼ 滚动或点击加载剩余内容（{{ loadProgress }}%
                    已加载）</template
                  >
                </span>
              </div>
            </div>
            </div>
          </div><!-- end editMode flex -->
        </el-form-item>
      </el-col>

      <!-- 附件上传 -->
      <el-col :span="24">
        <el-form-item label="附件上传">
          <el-upload
            :action="uploadAction"
            :before-upload="beforeAttachUpload"
            :on-success="handleAttachSuccess"
            :show-file-list="false"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif"
            drag
            :disabled="!!newFormInline.attachUrl"
          >
            <el-icon class="el-icon--upload"
              ><i class="i-ep:upload-filled"
            /></el-icon>
            <div class="el-upload__text">
              <span v-if="newFormInline.attachUrl" style="color: #999"
                >已有附件，请先删除后再上传</span
              >
              <span v-else>将文件拖到此处，或<em>点击上传</em></span>
            </div>
            <template #tip>
              <div
                class="el-upload__tip text-xs text-(--el-text-color-secondary)"
              >
                支持 PDF、Word、图片，单文件不超过 20MB
              </div>
            </template>
          </el-upload>

          <!-- 附件卡片 -->
          <div v-if="newFormInline.attachUrl" class="attach-card mt-3">
            <div class="attach-card-icon">
              <span
                v-if="/\.pdf$/i.test(newFormInline.attachUrl)"
                class="i-ri:file-pdf-line"
                style="color: #e53935; font-size: 28px"
              />
              <span
                v-else-if="/\.docx?$/i.test(newFormInline.attachUrl)"
                class="i-ri:file-word-line"
                style="color: #1565c0; font-size: 28px"
              />
              <span
                v-else-if="
                  /\.(jpg|jpeg|png|gif|webp)$/i.test(newFormInline.attachUrl)
                "
                class="i-ri:image-line"
                style="color: #2e7d32; font-size: 28px"
              />
              <span
                v-else
                class="i-ri:attachment-line"
                style="color: #666; font-size: 28px"
              />
            </div>
            <div class="attach-card-info">
              <div class="attach-card-name">
                {{ newFormInline.attachName || newFormInline.attachUrl }}
              </div>
              <div class="attach-card-url">{{ newFormInline.attachUrl }}</div>
            </div>
            <div class="attach-card-actions">
              <el-button
                v-if="/\.pdf$/i.test(newFormInline.attachUrl)"
                size="small"
                type="primary"
                plain
                @click="showPdfPreview = true"
                >预览</el-button
              >
              <el-button
                v-else-if="/\.docx?$/i.test(newFormInline.attachUrl)"
                size="small"
                type="primary"
                plain
                @click="showDocxPreview = true"
                >预览</el-button
              >
              <el-button
                v-else-if="
                  /\.(jpg|jpeg|png|gif|webp)$/i.test(newFormInline.attachUrl)
                "
                size="small"
                type="primary"
                plain
                @click="showImgPreview = true"
                >预览</el-button
              >
              <el-button
                size="small"
                type="danger"
                plain
                @click="handleAttachRemove"
                >删除</el-button
              >
            </div>
          </div>

          <!-- 图片预览展开 -->
          <div v-if="showImgPreview && newFormInline.attachUrl" class="mt-2">
            <el-image
              :src="`http://localhost:5320${newFormInline.attachUrl}`"
              :preview-src-list="[
                `http://localhost:5320${newFormInline.attachUrl}`
              ]"
              fit="contain"
              style="max-height: 200px; border-radius: 6px"
            />
          </div>
        </el-form-item>
      </el-col>
    </el-row>
  </el-form>

  <!-- 附件预览弹窗（放在 el-form 外，避免破坏表单布局） -->
  <el-dialog
    v-model="showPdfPreview"
    :title="newFormInline.attachName || 'PDF 预览'"
    width="85%"
    draggable
    :append-to-body="true"
    destroy-on-close
  >
    <iframe
      :src="`http://localhost:5320${newFormInline.attachUrl}`"
      style="width: 100%; height: 70vh; border: none; border-radius: 6px"
    />
    <template #footer>
      <el-button @click="showPdfPreview = false">关闭</el-button>
      <el-button
        type="primary"
        tag="a"
        :href="`http://localhost:5320${newFormInline.attachUrl}`"
        target="_blank"
        >下载原文件</el-button
      >
    </template>
  </el-dialog>

  <el-dialog
    v-model="showDocxPreview"
    :title="newFormInline.attachName || 'Word 文档预览'"
    width="80%"
    draggable
    :append-to-body="true"
    destroy-on-close
  >
    <div style="max-height: 70vh; overflow-y: auto">
      <DocxPreview
        :url="`http://localhost:5320${newFormInline.attachUrl}`"
        :file-name="newFormInline.attachName"
      />
    </div>
    <template #footer>
      <el-button @click="showDocxPreview = false">关闭</el-button>
      <el-button
        type="primary"
        tag="a"
        :href="`http://localhost:5320${newFormInline.attachUrl}`"
        target="_blank"
        >下载原文件</el-button
      >
    </template>
  </el-dialog>
</template>

<style scoped>
.wangeditor-wrap :deep(.w-e-toolbar) {
  flex-wrap: wrap;
}
/* 附件卡片 */
.attach-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--el-fill-color-light);
  width: 100%;
}
.attach-card-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
}
.attach-card-info {
  flex: 1;
  min-width: 0;
}
.attach-card-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.attach-card-url {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.attach-card-actions {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
}
/* 编辑器内容区可上下滚动 */
.wangeditor-wrap :deep(.w-e-scroll) {
  overflow-y: auto !important;
  height: 500px !important;
}
.wangeditor-wrap :deep(table) {
  border-collapse: collapse;
  width: 100%;
}
.wangeditor-wrap :deep(td),
.wangeditor-wrap :deep(th) {
  border: 1px solid #ccc;
  padding: 6px 10px;
}

/* 只读预览区域样式 */
.regulation-preview :deep(p) {
  margin: 0.5em 0;
  line-height: 1.8;
}
.regulation-preview :deep(h1),
.regulation-preview :deep(h2),
.regulation-preview :deep(h3) {
  font-weight: 600;
  margin: 1em 0 0.5em;
}
.regulation-preview :deep(h1) {
  font-size: 1.4em;
}
.regulation-preview :deep(h2) {
  font-size: 1.2em;
}
.regulation-preview :deep(h3) {
  font-size: 1.1em;
}
.regulation-preview :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 8px 0;
}
.regulation-preview :deep(td),
.regulation-preview :deep(th) {
  border: 1px solid #ccc;
  padding: 6px 10px;
}
.regulation-preview :deep(ul),
.regulation-preview :deep(ol) {
  padding-left: 1.5em;
}
.regulation-preview :deep(strong) {
  font-weight: 600;
}
.regulation-preview :deep(em) {
  font-style: italic;
}
.wangeditor-wrap :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 8px 0;
}
.wangeditor-wrap :deep(td),
.wangeditor-wrap :deep(th) {
  border: 1px solid #ccc;
  padding: 6px 10px;
  min-width: 40px;
}
.wangeditor-wrap :deep(th) {
  background: var(--el-fill-color-light);
  font-weight: 600;
}
/* 找到你的 <style scoped> 部分，添加以下代码 */

.w-e-text-container :deep(.w-e-textarea-1),
.w-e-text-container :deep(.w-e-textarea-2),
.w-e-text-container :deep(.w-e-textarea-3),
.w-e-text-container :deep(.w-e-textarea-4),
.w-e-text-container :deep(.w-e-textarea-) {
  /* 告诉浏览器：只渲染视口内的内容，大幅提升加载速度 */
  content-visibility: auto;
  /* 预估一个高度，防止滚动条抖动 */
  contain-intrinsic-size: 0 1000px;
}

/* 针对 Word 导入的表格进行性能加固 */
.wangeditor-wrap :deep(table) {
  table-layout: auto; /* 自动布局对于长表格解析更快 */
  contain: paint; /* 限制重绘范围 */
}

/* 目录侧边栏 */
.toc-sidebar {
  width: 200px;
  min-height: 200px;
  max-height: 500px;
  flex-shrink: 0;
  border: 1px solid var(--el-border-color);
  border-radius: 6px 0 0 6px;
  background: var(--el-bg-color);
  overflow: hidden;
  transition: width 0.25s ease;
  position: relative;
  display: flex;
  flex-direction: row;
}
.toc-sidebar--collapsed {
  width: 24px;
}
.toc-collapse-btn {
  width: 24px;
  min-width: 24px;
  height: 100%;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background: var(--el-fill-color-light);
  border-right: 1px solid var(--el-border-color);
  transition: background 0.15s;
  flex-shrink: 0;
}
.toc-collapse-btn:hover {
  background: var(--el-color-primary-light-9);
}
.toc-collapse-icon {
  font-size: 16px;
  font-weight: bold;
  color: var(--el-text-color-secondary);
  line-height: 1;
  user-select: none;
}
.toc-sidebar-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}
.toc-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  padding: 4px 12px 8px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  margin-bottom: 4px;
}
.toc-list { list-style: none; margin: 0; padding: 0; }
.toc-item {
  padding: 4px 12px;
  font-size: 12px;
  cursor: pointer;
  line-height: 1.4;
  color: var(--el-text-color-regular);
  border-left: 2px solid transparent;
  transition: all 0.15s;
  word-break: break-all;
}
.toc-item:hover { color: var(--el-color-primary); background: var(--el-fill-color-light); }
.toc-active { color: var(--el-color-primary) !important; border-left-color: var(--el-color-primary) !important; background: var(--el-color-primary-light-9); }
.toc-level-1 { padding-left: 12px; font-weight: 600; }
.toc-level-2 { padding-left: 20px; }
.toc-level-3 { padding-left: 28px; font-size: 11px; }
.toc-toggle-label { writing-mode: vertical-rl; font-size: 11px; letter-spacing: 2px; }
.toc-slide-enter-active, .toc-slide-leave-active { transition: transform 0.25s ease, opacity 0.25s; }
.toc-slide-enter-from, .toc-slide-leave-to { transform: translateX(-100%); opacity: 0; }
</style>
