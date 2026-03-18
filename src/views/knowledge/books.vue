<script setup lang="ts">
defineOptions({ name: "KnowledgeBooks" });
</script>

<template>
  <div class="kb-resource-page">
    <div class="kb-resource-header">
      <span class="kb-resource-icon">📚</span>
      <h2>书籍（PDF）</h2>
    </div>
    <div class="kb-resource-coming">
      <i class="i-ep:reading" style="font-size:64px;color:var(--el-color-primary-light-5)" />
      <p class="kb-resource-tip">书籍资源库建设中，敬请期待</p>
      <p class="kb-resource-sub">将支持 PDF 书籍上传、在线阅读、全文检索等功能</p>
    </div>
  </div>
</template>

<style scoped>
.kb-resource-page {
  padding: 24px;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.kb-resource-header {
  display: flex;
  align-items: center;
  gap: 10px;
}
.kb-resource-icon { font-size: 28px; }
.kb-resource-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--el-text-color-primary);
}
.kb-resource-coming {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--el-fill-color-blank);
  border: 1px dashed var(--el-border-color);
  border-radius: 12px;
}
.kb-resource-tip {
  font-size: 16px;
  color: var(--el-text-color-regular);
  margin: 0;
}
.kb-resource-sub {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  margin: 0;
}
</style>
