<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount, nextTick } from "vue";
import dayjs from "dayjs";
import DocxPreview from "@/components/DocxPreview/index.vue";
import { useWatermark } from "@pureadmin/utils";
import { useWatermarkStoreHook } from "@/store/modules/watermark";

const props = defineProps<{
  visible: boolean;
  row: Record<string, any> | null;
  loading?: boolean;
}>();

const emit = defineEmits<{ "update:visible": [val: boolean] }>();

const watermarkStore = useWatermarkStoreHook();
const contentRef = ref<HTMLElement | null>(null);
const contentBodyRef = ref<HTMLElement | null>(null);
const { setWatermark, clear } = useWatermark(contentRef);
const { setWatermark: setBodyWatermark, clear: clearBody } =
  useWatermark(contentBodyRef);

function applyWatermark() {
  const cfg = watermarkStore.config;
  nextTick(() => {
    setWatermark(cfg.text, {
      color: cfg.color,
      fontSize: cfg.fontSize,
      rotate: cfg.rotate,
      globalAlpha: cfg.opacity,
      width: cfg.width,
      height: cfg.height,
      forever: true
    });
    // 正文内容区域独立水印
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

watch(
  () => props.visible,
  async val => {
    if (!val) {
      clear();
      clearBody();
      showDocxPreview.value = false;
      return;
    }
    if (!watermarkStore.loaded) await watermarkStore.fetchConfig();
    if (watermarkStore.config.enabled) applyWatermark();
  }
);

watch(
  () => watermarkStore.config,
  () => {
    if (!props.visible) return;
    if (watermarkStore.config.enabled) applyWatermark();
    else {
      clear();
      clearBody();
    }
  },
  { deep: true }
);

onBeforeUnmount(() => {
  clear();
  clearBody();
});

const statusMap: Record<number, { label: string; type: string }> = {
  1: { label: "有效", type: "success" },
  0: { label: "废止", type: "danger" },
  2: { label: "修订中", type: "warning" }
};

const statusInfo = computed(() => {
  if (!props.row) return { label: "-", type: "info" };
  return statusMap[props.row.status] ?? { label: "未知", type: "info" };
});

// 附件预览地址（后端静态服务）
const attachUrl = computed(() => {
  if (!props.row?.attachUrl) return "";
  if (props.row.attachUrl.startsWith("http")) return props.row.attachUrl;
  return `http://localhost:5320${props.row.attachUrl}`;
});

const isPdf = computed(() => attachUrl.value.toLowerCase().includes(".pdf"));
const isImage = computed(() =>
  /\.(jpg|jpeg|png|gif|webp)$/i.test(attachUrl.value)
);
const isDocx = computed(() => /\.docx?$/i.test(attachUrl.value));
const showDocxPreview = ref(false);

watch(
  () => props.visible,
  val => {
    if (!val) showDocxPreview.value = false;
  }
);

function formatTime(ts: number) {
  return ts ? dayjs(ts).format("YYYY-MM-DD") : "-";
}
</script>

<template>
  <el-dialog
    :model-value="props.visible"
    :title="props.row?.title ?? '法规详情'"
    width="70%"
    draggable
    :destroy-on-close="true"
    :close-on-click-modal="false"
    @update:model-value="emit('update:visible', $event)"
  >
    <template v-if="props.loading">
      <div class="flex-c py-12 text-(--el-text-color-secondary)">
        <span class="i-ri:loader-4-line animate-spin mr-2 text-lg" /> 加载中…
      </div>
    </template>
    <template v-else-if="props.row">
      <div ref="contentRef" style="position: relative">
        <el-descriptions :column="2" border class="mb-4">
          <el-descriptions-item label="分类">{{
            props.row.category
          }}</el-descriptions-item>
          <el-descriptions-item label="级别">{{
            props.row.level
          }}</el-descriptions-item>
          <el-descriptions-item label="文号">{{
            props.row.docNumber || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusInfo.type" effect="plain">{{
              statusInfo.label
            }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="发布机构">{{
            props.row.issueOrg || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="所属部门">{{
            props.row.dept_name || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="发布日期">{{
            props.row.issueDate || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="生效日期">{{
            props.row.effectDate || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="创建人">{{
            props.row.createdBy || "-"
          }}</el-descriptions-item>
          <el-descriptions-item label="录入时间">{{
            formatTime(props.row.createTime)
          }}</el-descriptions-item>
        </el-descriptions>

        <!-- 简介 -->
        <div
          v-if="props.row.summary"
          class="mb-4 p-3 rounded bg-(--el-fill-color-light)"
        >
          <p
            class="text-sm font-semibold mb-1 text-(--el-text-color-secondary)"
          >
            📋 简介
          </p>
          <p class="text-sm/6">{{ props.row.summary }}</p>
        </div>

        <!-- 正文内容（富文本） -->
        <div v-if="props.row.content" class="mb-4">
          <p
            class="text-sm font-semibold mb-2 text-(--el-text-color-secondary)"
          >
            📄 正文内容
          </p>
          <div
            ref="contentBodyRef"
            class="regulation-content prose max-w-none p-4 rounded border border-(--el-border-color-light) text-sm/7"
            style="max-height: 400px; overflow-y: auto; position: relative"
            v-html="props.row.content"
          />
        </div>

        <!-- 附件预览 -->
        <div v-if="attachUrl" class="mb-4">
          <p
            class="text-sm font-semibold mb-2 text-(--el-text-color-secondary)"
          >
            📎 附件
          </p>
          <!-- PDF 内嵌预览 -->
          <iframe
            v-if="isPdf"
            :src="attachUrl"
            class="w-full rounded border border-(--el-border-color-light)"
            style="height: 500px"
          />
          <!-- 图片预览 -->
          <el-image
            v-else-if="isImage"
            :src="attachUrl"
            :preview-src-list="[attachUrl]"
            fit="contain"
            class="max-h-80 rounded"
          />
          <!-- Word 文档预览 -->
          <div v-else-if="isDocx">
            <el-button type="primary" plain @click="showDocxPreview = true">
              <span class="i-ri:file-word-line mr-1" />
              点击预览 Word 文档
            </el-button>
            <el-link :href="attachUrl" target="_blank" type="info" class="ml-3"
              >下载原文件</el-link
            >
          </div>
          <!-- 其他文件下载 -->
          <div v-else>
            <el-link :href="attachUrl" target="_blank" type="primary">
              <span class="i-ri:download-line mr-1" />
              点击下载附件：{{ props.row.attachName || "附件" }}
            </el-link>
          </div>
        </div>

        <!-- Word 预览弹窗（放在 v-if 链外） -->
        <el-dialog
          v-model="showDocxPreview"
          :title="props.row?.attachName || 'Word 文档预览'"
          width="80%"
          draggable
          :append-to-body="true"
          destroy-on-close
        >
          <div style="max-height: 70vh; overflow-y: auto">
            <DocxPreview :url="attachUrl" :file-name="props.row?.attachName" />
          </div>
          <template #footer>
            <el-button @click="showDocxPreview = false">关闭</el-button>
            <el-button type="primary" tag="a" :href="attachUrl" target="_blank"
              >下载原文件</el-button
            >
          </template>
        </el-dialog>
      </div>
      <!-- /contentRef -->
    </template>

    <template #footer>
      <el-button @click="emit('update:visible', false)">关闭</el-button>
    </template>
  </el-dialog>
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
  display: block;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.regulation-content :deep(td),
.regulation-content :deep(th) {
  border: 1px solid var(--el-border-color);
  padding: 6px 10px;
  white-space: nowrap;
}
.regulation-content :deep(img) {
  max-width: 100%;
  height: auto;
}
.regulation-content :deep(ul),
.regulation-content :deep(ol) {
  padding-left: 1.5em;
}
</style>
