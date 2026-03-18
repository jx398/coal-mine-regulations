<script setup lang="ts">
import { ref, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "@/utils/message";
import FormDialog from "./form.vue";
import {
  getRegulationDetail,
  addRegulation,
  updateRegulation
} from "@/api/regulations";
import type { RegulationFormProps } from "./utils/types";

defineOptions({ name: "RegulationFormPage" });

const route = useRoute();
const router = useRouter();
const id = route.params.id ? Number(route.params.id) : null;
const isEdit = !!id;

const formRef = ref<any>(null);
const pageReady = ref(false);
const saving = ref(false);
const dataLoading = ref(false);
const dataLoadingText = ref("加载中…");
const loadingProgress = ref(0);
const loadingEta = ref("");
let progressTimer: ReturnType<typeof setInterval> | null = null;

function startProgressPolling() {
  progressTimer = setInterval(() => {
    loadingProgress.value = formRef.value?.getLoadProgress?.() ?? 0;
    loadingEta.value = formRef.value?.getLoadEta?.() ?? "";
  }, 200);
}
function stopProgressPolling() {
  if (progressTimer) { clearInterval(progressTimer); progressTimer = null; }
  loadingProgress.value = 0;
  loadingEta.value = "";
}
const formInline = ref<RegulationFormProps>({
  title: "", category: "安全生产", level: "国家级",
  docNumber: "", issueOrg: "", issueDate: "", effectDate: "",
  status: 1, summary: "", content: "", attachUrl: "", attachName: ""
});

onMounted(async () => {
  pageReady.value = true;
  if (!isEdit) return;

  await nextTick();
  dataLoading.value = true;
  dataLoadingText.value = "正在获取法规数据…";

  try {
    const res = await getRegulationDetail(id!);
    if (res.code === 0 && res.data) {
      const row = res.data as any;
      dataLoadingText.value = "正在渲染正文内容…";
      formInline.value = {
        ...row,
        content: row.content || "",
        _hasMoreChunks: false,
        _contentTotal: (row.content || "").length
      } as any;
      await nextTick();
      formRef.value?.onDrawerOpened?.();
      // 等待渲染完成
      await new Promise<void>(resolve => setTimeout(resolve, 100));
    }
  } catch (e: any) {
    message("加载失败：" + e.message, { type: "error" });
  } finally {
    dataLoading.value = false;
    dataLoadingText.value = "";
  }
});

async function handleSave() {
  const formEl = formRef.value?.getRef();
  if (!formEl) return;

  let valid = false;
  try {
    valid = await formEl.validate();
  } catch {
    return;
  }
  if (!valid) return;

  saving.value = true;
  startProgressPolling();
  try {
    const data: RegulationFormProps = formRef.value?.getData?.() ?? formInline.value;
    const res = isEdit
      ? await updateRegulation(id!, data)
      : await addRegulation(data);
    if (res.code === 0) {
      message(`${isEdit ? "修改" : "新增"}成功`, { type: "success" });
      router.push("/regulations/list");
    } else {
      message(res.message, { type: "error" });
    }
  } finally {
    saving.value = false;
    stopProgressPolling();
  }
}
</script>

<template>
  <div class="px-6 py-4">
    <!-- 顶部操作栏 -->
    <div class="flex items-center justify-between mb-4">
      <div class="flex items-center gap-2">
        <el-button @click="router.back()"><el-icon><i class="i-ep:arrow-left" /></el-icon> 返回</el-button>
        <span class="text-lg font-semibold">{{ isEdit ? '编辑法规' : '新增法规' }}</span>
      </div>
      <div class="flex items-center gap-2">
        <el-button @click="router.back()">取消</el-button>
        <template v-if="saving">
          <el-progress
            :percentage="loadingProgress"
            :stroke-width="6"
            style="width:120px"
          />
          <span class="text-xs text-(--el-text-color-secondary) whitespace-nowrap">{{ loadingEta || '保存中…' }}</span>
        </template>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </div>
    </div>

    <!-- 加载遮罩 -->
    <div v-if="dataLoading" class="flex flex-col items-center justify-center py-20 gap-4">
      <el-icon class="is-loading text-4xl text-(--el-color-primary)"><i class="i-ep:loading" /></el-icon>
      <span class="text-sm text-(--el-text-color-secondary)">{{ dataLoadingText }}</span>
    </div>

    <el-card v-if="pageReady" v-show="!dataLoading" shadow="never">
      <FormDialog
        ref="formRef"
        :form-inline="formInline"
        :is-admin="true"
        :dept-id="0"
      />
    </el-card>
  </div>
</template>
