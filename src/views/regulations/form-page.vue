<script setup lang="ts">
import { ref, onMounted, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { message } from "@/utils/message";
import FormDialog from "./form.vue";
import {
  getRegulationDetail,
  getRegulationContentChunk,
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
  // 先让组件渲染出来
  pageReady.value = true;
  if (!isEdit) return;

  await nextTick(); // 等 FormDialog 挂载完成

  try {
    const res = await getRegulationDetail(id!);
    if (res.code === 0 && res.data) {
      const row = res.data as any;
      const chunkRes = await getRegulationContentChunk(id!, 0);
      formInline.value = {
        ...row,
        content: chunkRes.code === 0 ? (chunkRes.data?.chunk ?? "") : "",
        _hasMoreChunks: chunkRes.code === 0 ? chunkRes.data?.hasMore : false,
        _contentTotal: chunkRes.code === 0 ? chunkRes.data?.total : 0
      } as any;
      // 等 watch 触发后再调用 onDrawerOpened
      await nextTick();
      formRef.value?.onDrawerOpened?.();
    }
  } catch (e: any) {
    message("加载失败：" + e.message, { type: "error" });
  }
});

async function handleSave() {
  const formEl = formRef.value?.getRef();
  if (!formEl) return;

  let valid = false;
  try {
    valid = await formEl.validate();
  } catch {
    return; // 校验失败
  }
  if (!valid) return;

  saving.value = true;
  startProgressPolling();
  try {
    // 如果还有未加载内容，先加载全部再保存
    if (formRef.value?.hasMoreContent?.()) {
      message("正文内容未完整加载，正在加载全部内容…", { type: "warning" });
      await formRef.value?.loadAllContent?.();
    }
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

    <el-card v-if="pageReady" shadow="never">
      <FormDialog
        ref="formRef"
        :form-inline="formInline"
        :is-admin="true"
        :dept-id="0"
      />
    </el-card>
  </div>
</template>
