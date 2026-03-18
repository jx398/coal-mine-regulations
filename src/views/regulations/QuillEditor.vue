<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from "vue";
import Quill from "quill";
import "quill/dist/quill.snow.css";

const props = defineProps<{
  modelValue: string;
  readonly?: boolean;
}>();
const emit = defineEmits<{
  (e: "update:modelValue", v: string): void;
  (e: "ready"): void;
}>();

const containerRef = ref<HTMLElement | null>(null);
let quill: Quill | null = null;
let _ignoreChange = false;

const toolbarOptions = [
  [{ header: [1, 2, 3, 4, 5, 6, false] }],
  ["bold", "italic", "underline", "strike"],
  [{ color: [] }, { background: [] }],
  [{ list: "ordered" }, { list: "bullet" }],
  [{ indent: "-1" }, { indent: "+1" }],
  [{ align: [] }],
  ["blockquote", "code-block"],
  ["link", "clean"]
];

onMounted(() => {
  if (!containerRef.value) return;
  quill = new Quill(containerRef.value, {
    theme: "snow",
    readOnly: props.readonly ?? false,
    modules: { toolbar: props.readonly ? false : toolbarOptions }
  });

  // 初始内容注入：直接写 clipboard，比 setContents 快
  if (props.modelValue) {
    const delta = quill.clipboard.convert({ html: props.modelValue });
    _ignoreChange = true;
    quill.setContents(delta, "silent");
    _ignoreChange = false;
  }

  quill.on("text-change", () => {
    if (_ignoreChange) return;
    emit("update:modelValue", quill!.getSemanticHTML());
  });

  emit("ready");
});

onBeforeUnmount(() => {
  quill = null;
});

// 外部更新内容
function setHtml(html: string) {
  if (!quill) return;
  const delta = quill.clipboard.convert({ html });
  _ignoreChange = true;
  quill.setContents(delta, "silent");
  _ignoreChange = false;
}

function getHtml(): string {
  return quill?.getSemanticHTML() ?? "";
}

defineExpose({ setHtml, getHtml });
</script>

<template>
  <div ref="containerRef" class="quill-container" />
</template>

<style scoped>
.quill-container {
  /* 高度由内部 ql-container 控制 */
  height: 500px;
}
.quill-container :deep(.ql-container) {
  font-size: 14px;
  max-height: 500px;
  overflow-y: auto;
}
.quill-container :deep(.ql-toolbar) {
  border-bottom: 1px solid #ccc;
}
</style>
