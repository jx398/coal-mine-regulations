<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getKbResourceDetail, convertToPdf } from "@/api/knowledge";
import type { KbResourceType, KbResourceItem } from "@/api/knowledge";
import dayjs from "dayjs";
import DocxPreview from "@/components/DocxPreview/index.vue";

defineOptions({ name: "KbResourceDetailPage" });

const route = useRoute();
const router = useRouter();

const TYPE_LABEL: Record<string, string> = {
  books: "书籍（PDF）",
  courseware: "课件",
  videos: "视频",
  audios: "音频"
};

const type = route.params.type as KbResourceType;
const id = Number(route.params.id);
const typeName = TYPE_LABEL[type] ?? type;

const loading = ref(true);
const row = ref<KbResourceItem | null>(null);

// 动态获取服务器 IP，手机端通过局域网访问时 hostname 即为电脑 IP
const apiBase = computed(() => `http://${window.location.hostname}:5320`);
const pptistBase = computed(() => `http://${window.location.hostname}:5555`);

const fileUrl = computed(() => {
  if (!row.value?.fileUrl) return "";
  return row.value.fileUrl.startsWith("http")
    ? row.value.fileUrl
    : `${apiBase.value}${row.value.fileUrl}`;
});

const isPdf = computed(() => fileUrl.value.toLowerCase().includes(".pdf"));
const isVideo = computed(() => /\.(mp4|webm|ogg|mov)$/i.test(fileUrl.value));
const isAudio = computed(() =>
  /\.(mp3|wav|ogg|flac|aac)$/i.test(fileUrl.value)
);
const isImage = computed(() =>
  /\.(jpg|jpeg|png|gif|webp)$/i.test(fileUrl.value)
);
const isDocx = computed(() => /\.docx$/i.test(fileUrl.value));
const isPpt = computed(() => /\.(ppt|pptx)$/i.test(fileUrl.value));
const isOffice = computed(() => /\.(doc|docx|xls|xlsx)$/i.test(fileUrl.value));

// PPT 转 PDF 预览
const convertedPdfUrl = ref("");
const converting = ref(false);
const convertError = ref("");

async function doConvertPpt() {
  if (!fileUrl.value || convertedPdfUrl.value) return;
  converting.value = true;
  convertError.value = "";
  try {
    const relUrl = row.value?.fileUrl ?? "";
    const res = await convertToPdf(relUrl);
    if (res.code === 0 && res.data?.url) {
      convertedPdfUrl.value = `${apiBase.value}${res.data.url}`;
    } else {
      convertError.value = res.message ?? "转换失败";
    }
  } catch (e: any) {
    convertError.value = e.message ?? "转换失败";
  } finally {
    converting.value = false;
  }
}

const officePreviewUrl = computed(() => {
  if (!isOffice.value || !fileUrl.value) return "";
  return `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(fileUrl.value)}`;
});

function formatSize(bytes?: number) {
  if (!bytes) return "-";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

function formatTime(ts?: number) {
  return ts ? dayjs(ts).format("YYYY-MM-DD") : "-";
}

function openInPptist() {
  if (!row.value?.fileUrl) return;
  const url = `${pptistBase.value}/?fileUrl=${encodeURIComponent(row.value.fileUrl)}`;
  window.open(url, "_blank");
}

onMounted(async () => {
  try {
    const res = await getKbResourceDetail(type, id);
    if (res.code === 0 && res.data) {
      row.value = res.data as KbResourceItem;
      // PPT 自动触发转换
      if (isPpt.value) doConvertPpt();
    }
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="px-6 py-4">
    <!-- 顶部操作栏 -->
    <div class="top-bar">
      <div class="flex items-center gap-2">
        <el-button @click="router.back()">
          <el-icon><i class="i-ep:arrow-left" /></el-icon> 返回
        </el-button>
        <span
          class="text-base font-semibold truncate max-w-lg"
          :title="row?.title"
        >
          {{ row?.title ?? typeName + "详情" }}
        </span>
      </div>
      <div class="flex items-center gap-2" style="margin-left: auto">
        <el-button
          v-if="row && /\.(ppt|pptx)$/i.test(row.fileUrl ?? '')"
          type="warning"
          plain
          size="small"
          @click="openInPptist()"
          ><i class="i-ri:slideshow-line mr-1" />在 PPTist 中打开</el-button
        >
        <el-button
          v-if="fileUrl"
          type="primary"
          plain
          size="small"
          @click="window.open(fileUrl, '_blank')"
          >下载原文件</el-button
        >
      </div>
    </div>

    <!-- 加载中 -->
    <div v-if="loading" class="flex-c py-20">
      <el-icon class="is-loading text-4xl text-(--el-color-primary)"
        ><i class="i-ep:loading"
      /></el-icon>
    </div>

    <template v-else-if="row">
      <!-- 元信息 -->
      <el-card shadow="never" class="mb-4">
        <div class="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div v-if="row.author">
            <span class="text-(--el-text-color-secondary)">作者：</span
            >{{ row.author }}
          </div>
          <div v-if="row.category">
            <span class="text-(--el-text-color-secondary)">分类：</span
            >{{ row.category }}
          </div>
          <div v-if="row.fileName">
            <span class="text-(--el-text-color-secondary)">文件名：</span
            >{{ row.fileName }}
          </div>
          <div v-if="row.fileSize">
            <span class="text-(--el-text-color-secondary)">大小：</span
            >{{ formatSize(row.fileSize) }}
          </div>
          <div>
            <span class="text-(--el-text-color-secondary)">上传时间：</span
            >{{ formatTime(row.createTime) }}
          </div>
          <div v-if="row.description" class="w-full">
            <span class="text-(--el-text-color-secondary)">简介：</span
            >{{ row.description }}
          </div>
        </div>
      </el-card>

      <!-- PDF 预览 -->
      <el-card v-if="isPdf" shadow="never" class="mb-4">
        <template #header
          ><span class="font-medium">📄 PDF 预览</span></template
        >
        <iframe
          :src="fileUrl"
          class="w-full rounded"
          style="height: calc(100vh - 320px); min-height: 400px; border: none"
        />
      </el-card>

      <!-- PPT/PPTX 预览（PPTist 嵌入）-->
      <el-card v-else-if="isPpt" shadow="never" class="mb-4">
        <template #header><span class="font-medium">📊 PPT 预览</span></template>
        <iframe
          :src="`${pptistBase}/?fileUrl=${encodeURIComponent(row.fileUrl ?? '')}`"
          class="w-full rounded"
          style="height: calc(100vh - 320px); min-height: 500px; border: none;"
          allow="fullscreen"
        />
      </el-card>

      <!-- 视频预览 -->
      <el-card v-else-if="isVideo" shadow="never" class="mb-4">
        <template #header
          ><span class="font-medium">🎬 视频播放</span></template
        >
        <video
          :src="fileUrl"
          controls
          class="w-full rounded"
          style="max-height: calc(100vh - 320px); background: #000"
        >
          您的浏览器不支持视频播放
        </video>
      </el-card>

      <!-- 音频预览 -->
      <el-card v-else-if="isAudio" shadow="never" class="mb-4">
        <template #header
          ><span class="font-medium">🎵 音频播放</span></template
        >
        <div class="flex flex-col items-center py-8 gap-4">
          <i
            class="i-ri:music-line text-6xl text-(--el-color-primary-light-3)"
          />
          <p class="text-lg font-semibold">{{ row.title }}</p>
          <audio :src="fileUrl" controls class="w-full max-w-lg" />
        </div>
      </el-card>

      <!-- 图片预览 -->
      <el-card v-else-if="isImage" shadow="never" class="mb-4">
        <template #header
          ><span class="font-medium">🖼️ 图片预览</span></template
        >
        <el-image
          :src="fileUrl"
          :preview-src-list="[fileUrl]"
          fit="contain"
          class="w-full max-h-96 rounded"
        />
      </el-card>

      <!-- DOCX 预览（前端解析，不依赖 Office Online） -->
      <el-card v-else-if="isDocx" shadow="never" class="mb-4">
        <template #header
          ><span class="font-medium">📝 DOCX 预览</span></template
        >
        <DocxPreview :url="fileUrl" :file-name="row.fileName" />
      </el-card>

      <!-- Office 文档（Word/PPT/Excel） -->
      <el-card v-else-if="isOffice" shadow="never" class="mb-4">
        <template #header
          ><span class="font-medium">📝 文档预览</span></template
        >
        <iframe
          :src="officePreviewUrl"
          class="w-full rounded"
          style="height: calc(100vh - 320px); min-height: 400px; border: none"
        />
      </el-card>

      <!-- 其他文件 -->
      <el-card v-else-if="fileUrl" shadow="never" class="mb-4">
        <div class="flex flex-col items-center py-12 gap-4">
          <i class="i-ep:document text-6xl text-(--el-text-color-secondary)" />
          <p class="text-(--el-text-color-secondary)">
            该文件类型暂不支持在线预览
          </p>
          <el-button
            type="primary"
            @click="() => window.open(fileUrl, '_blank')"
            >下载文件</el-button
          >
        </div>
      </el-card>

      <el-card v-else shadow="never">
        <div class="flex flex-col items-center py-12 gap-4">
          <i
            class="i-ep:warning-filled text-6xl text-(--el-text-color-placeholder)"
          />
          <p class="text-(--el-text-color-secondary)">该资源暂无可预览的文件</p>
        </div>
      </el-card>
    </template>

    <!-- 未找到 -->
    <div v-else class="flex-c flex-col py-20 gap-4">
      <i class="i-ep:warning text-6xl text-(--el-text-color-placeholder)" />
      <p class="text-(--el-text-color-secondary)">资源不存在或已删除</p>
      <el-button @click="router.back()">返回</el-button>
    </div>
  </div>
</template>

<style scoped>
.top-bar {
  position: sticky;
  top: 0;
  width: 100%;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0 16px;
  background: var(--el-bg-color-page, #f5f5f5);
  margin-bottom: 8px;
}
</style>
