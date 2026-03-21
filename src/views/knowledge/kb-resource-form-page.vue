<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "@/utils/message";
import {
  addKbResource,
  getKbResourceDetail,
  updateKbResource
} from "@/api/knowledge";
import type { KbResourceItem, KbResourceType } from "@/api/knowledge";
import { getKbCategories } from "@/api/kb-categories";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import DocxPreview from "@/components/DocxPreview/index.vue";
import Upload from "~icons/ep/upload";
import Delete from "~icons/ep/delete";
import View from "~icons/ep/view";

defineOptions({ name: "KbResourceFormPage" });

const route = useRoute();
const router = useRouter();

const type = route.params.type as KbResourceType;
const id = route.params.id ? Number(route.params.id) : null;
const isEdit = computed(() => !!id);

const TYPE_LABEL: Record<string, string> = {
  books: "书籍",
  courseware: "课件",
  videos: "视频",
  audios: "音频"
};
const typeName = computed(() => TYPE_LABEL[type] ?? "资源");

const ACCEPT_MAP: Record<string, string> = {
  books: ".pdf,.doc,.docx,.epub",
  courseware: ".pdf,.ppt,.pptx,.doc,.docx",
  videos: ".mp4,.avi,.mov,.mkv,.webm",
  audios: ".mp3,.wav,.flac,.aac,.m4a"
};
const acceptTypes = computed(() => ACCEPT_MAP[type] ?? "*");

const uploadUrl = computed(() =>
  ["videos", "audios"].includes(type)
    ? "http://localhost:5320/upload/resource"
    : "http://localhost:5320/upload/attach"
);

const loading = ref(false);
const saving = ref(false);
const formRef = ref();
const uploading = ref(false);
const coverUploading = ref(false);

const formData = ref<KbResourceItem>({
  title: "",
  author: "",
  category: "",
  description: "",
  fileUrl: "",
  fileName: "",
  fileSize: 0,
  duration: 0,
  coverUrl: "",
  sort: 0,
  status: 1
});

const rules = {
  title: [{ required: true, message: "请输入标题", trigger: "blur" }]
};

const formFileUrl = computed(() => {
  const url = formData.value.fileUrl ?? "";
  if (!url) return "";
  return url.startsWith("http") ? url : `http://localhost:5320${url}`;
});

const isPdf = computed(() => formFileUrl.value.toLowerCase().includes(".pdf"));
const isDocx = computed(() => /\.docx$/i.test(formFileUrl.value));

const previewVisible = ref(false);

function formatFileSize(size?: number) {
  if (!size) return "-";
  if (size < 1024) return size + " B";
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";
  return (size / 1024 / 1024).toFixed(1) + " MB";
}

function handleFileUploadSuccess(response: any, file: any) {
  if (response.code === 0) {
    formData.value.fileUrl = response.data.url;
    formData.value.fileName = file.name;
    formData.value.fileSize = response.data.size ?? file.size;
    message("文件上传成功", { type: "success" });
  } else {
    message(response.message ?? "上传失败", { type: "error" });
  }
  uploading.value = false;
}

function handleCoverUploadSuccess(response: any) {
  if (response.code === 0) {
    formData.value.coverUrl = response.data.url;
    message("封面上传成功", { type: "success" });
  } else {
    message(response.message ?? "上传失败", { type: "error" });
  }
  coverUploading.value = false;
}

function previewFormFile() {
  if (!formFileUrl.value) return;
  if (isPdf.value || isDocx.value) {
    previewVisible.value = true;
  } else {
    window.open(formFileUrl.value, "_blank");
  }
}

function clearFormFile() {
  formData.value.fileUrl = "";
  formData.value.fileName = "";
  formData.value.fileSize = 0;
}

async function loadData() {
  if (!isEdit.value || !id) return;
  loading.value = true;
  try {
    const res = await getKbResourceDetail(type, id);
    if (res.code === 0 && res.data) {
      formData.value = { ...(res.data as KbResourceItem) };
    } else {
      message(res.message ?? "加载失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  const formEl = formRef.value;
  if (!formEl) return;

  let valid = false;
  try {
    valid = await formEl.validate();
  } catch {
    return;
  }
  if (!valid) return;

  saving.value = true;
  try {
    const res =
      isEdit.value && id
        ? await updateKbResource(type, id, formData.value)
        : await addKbResource(type, formData.value);
    if (res.code === 0) {
      message(`${isEdit.value ? "修改" : "新增"}成功`, { type: "success" });
      router.back();
    } else {
      message(res.message ?? "保存失败", { type: "error" });
    }
  } finally {
    saving.value = false;
  }
}

const categories = ref<string[]>([]);
async function loadCategories() {
  const res = await getKbCategories(type);
  if (res.code === 0 && res.data) categories.value = res.data.map(c => c.name);
}

onMounted(() => { loadCategories(); loadData(); });
</script>

<template>
  <div class="px-6 py-4">
    <div class="flex-bc mb-4">
      <div class="flex items-center gap-2">
        <el-button @click="router.back()">
          <el-icon><i class="i-ep:arrow-left" /></el-icon> 返回
        </el-button>
        <span class="text-lg font-semibold">
          {{ isEdit ? `编辑${typeName}` : `新增${typeName}` }}
        </span>
      </div>
      <div class="flex items-center gap-2">
        <el-button @click="router.back()">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave"
          >保存</el-button
        >
      </div>
    </div>

    <div v-if="loading" class="flex-c py-20">
      <el-icon class="is-loading text-4xl text-(--el-color-primary)"
        ><i class="i-ep:loading"
      /></el-icon>
    </div>

    <el-card v-else shadow="never">
      <el-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-width="90px"
      >
        <el-form-item label="标题" prop="title">
          <el-input v-model="formData.title" clearable />
        </el-form-item>
        <el-form-item label="作者">
          <el-input v-model="formData.author" clearable />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="formData.category" placeholder="请选择分类" clearable>
            <el-option v-for="cat in categories" :key="cat" :label="cat" :value="cat" />
          </el-select>
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="formData.description" type="textarea" :rows="3" />
        </el-form-item>

        <el-form-item label="上传文件">
          <div class="flex flex-col gap-2 w-full">
            <el-upload
              :action="uploadUrl"
              :show-file-list="false"
              :accept="acceptTypes"
              :on-success="handleFileUploadSuccess"
              :on-progress="() => (uploading = true)"
            >
              <el-button :icon="useRenderIcon(Upload)" :loading="uploading"
                >选择文件</el-button
              >
            </el-upload>

            <template v-if="formData.fileName || formData.fileUrl">
              <div
                class="flex items-center gap-2 px-3 py-2 rounded-lg border border-(--el-color-success) bg-(--el-color-success-light-9)"
              >
                <i
                  class="i-ep:document text-(--el-color-success) text-base shrink-0"
                />
                <span
                  class="text-sm text-(--el-color-success) font-medium truncate flex-1"
                  :title="formData.fileName"
                >
                  {{ formData.fileName || "已上传文件" }}
                </span>
                <span
                  class="text-xs text-(--el-text-color-secondary) shrink-0"
                  >{{ formatFileSize(formData.fileSize) }}</span
                >
                <el-button
                  v-if="formFileUrl"
                  link
                  type="primary"
                  size="small"
                  :icon="useRenderIcon(View)"
                  @click="previewFormFile"
                  >预览</el-button
                >
                <el-button
                  v-if="formData.fileUrl"
                  link
                  type="danger"
                  size="small"
                  :icon="useRenderIcon(Delete)"
                  @click="clearFormFile"
                  >删除</el-button
                >
              </div>
            </template>
            <span v-else class="text-xs text-(--el-text-color-placeholder)"
              >支持格式：{{ acceptTypes }}</span
            >
          </div>
        </el-form-item>

        <el-form-item label="封面图">
          <div class="flex items-center gap-3">
            <el-upload
              action="http://localhost:5320/upload/attach"
              :show-file-list="false"
              accept=".jpg,.jpeg,.png,.webp"
              :on-success="handleCoverUploadSuccess"
              :on-progress="() => (coverUploading = true)"
            >
              <el-button
                :icon="useRenderIcon(Upload)"
                :loading="coverUploading"
                plain
                >上传封面</el-button
              >
            </el-upload>
            <el-image
              v-if="formData.coverUrl"
              :src="'http://localhost:5320' + formData.coverUrl"
              style="width: 60px; height: 60px; border-radius: 4px"
              fit="cover"
              :preview-src-list="['http://localhost:5320' + formData.coverUrl]"
              preview-teleported
            />
          </div>
        </el-form-item>

        <el-form-item label="排序">
          <el-input-number v-model="formData.sort" :min="0" :max="999" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="formData.status">
            <el-radio :value="1">已发布</el-radio>
            <el-radio :value="0">已下架</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
    </el-card>

    <el-dialog
      v-model="previewVisible"
      :title="formData.fileName || '文件预览'"
      width="80%"
      top="5vh"
      draggable
      :close-on-click-modal="false"
    >
      <iframe
        v-if="isPdf && formFileUrl"
        :src="formFileUrl"
        style="width: 100%; height: 75vh; border: none"
      />
      <div
        v-else-if="isDocx && formFileUrl"
        style="height: 75vh; overflow: auto"
      >
        <DocxPreview :url="formFileUrl" :file-name="formData.fileName" />
      </div>
      <div v-else class="py-10 text-center text-(--el-text-color-secondary)">
        当前文件类型不支持弹窗预览，请使用新窗口打开。
      </div>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
        <el-button
          v-if="formFileUrl"
          type="primary"
          @click="() => window.open(formFileUrl, '_blank')"
          >新窗口打开</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>
