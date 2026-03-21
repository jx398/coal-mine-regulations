<script setup lang="ts">
import { useRouter } from 'vue-router';
import { storageLocal } from '@pureadmin/utils';
import { userKey } from '@/utils/auth';

defineOptions({ name: 'MobileHome' });

const router = useRouter();

const userInfo = storageLocal().getItem<any>(userKey);
const nickname = userInfo?.nickname || userInfo?.username || '用户';

const CATEGORIES = [
  {
    key: 'regulations',
    label: '法律法规',
    desc: '国家及行业法规、标准、规程',
    icon: '⚖️',
    color: '#1a3a5c',
    gradient: 'linear-gradient(135deg, #1a3a5c 0%, #2a6496 100%)',
    path: '/mobile/regulations',
  },
  {
    key: 'books',
    label: '书籍',
    desc: '专业书籍、技术手册、参考资料',
    icon: '📖',
    color: '#2563eb',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)',
    path: '/mobile/list/books',
  },
  {
    key: 'courseware',
    label: '课件',
    desc: 'PPT、PDF 课件及培训材料',
    icon: '📊',
    color: '#7c3aed',
    gradient: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)',
    path: '/mobile/list/courseware',
  },
  {
    key: 'videos',
    label: '视频',
    desc: '安全教育、操作规范视频',
    icon: '🎬',
    color: '#dc2626',
    gradient: 'linear-gradient(135deg, #b91c1c 0%, #ef4444 100%)',
    path: '/mobile/list/videos',
  },
  {
    key: 'audios',
    label: '音频',
    desc: '安全广播、培训音频资料',
    icon: '🎵',
    color: '#059669',
    gradient: 'linear-gradient(135deg, #047857 0%, #10b981 100%)',
    path: '/mobile/list/audios',
  },
];
</script>

<template>
  <div class="mh-page">
    <!-- 顶部 -->
    <div class="mh-header">
      <div class="mh-logo">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
        <div>
          <div class="mh-appname">煤矿法律法规管理系统</div>
          <div class="mh-welcome">欢迎，{{ nickname }}</div>
        </div>
      </div>
    </div>

    <!-- 分类入口 -->
    <div class="mh-body">
      <div class="mh-section-title">知识库分类</div>
      <div class="mh-grid">
        <div
          v-for="cat in CATEGORIES"
          :key="cat.key"
          class="mh-card"
          :style="{ background: cat.gradient }"
          @click="router.push(cat.path)"
        >
          <div class="mh-card-icon">{{ cat.icon }}</div>
          <div class="mh-card-label">{{ cat.label }}</div>
          <div class="mh-card-desc">{{ cat.desc }}</div>
          <div class="mh-card-arrow">›</div>
        </div>
      </div>
    </div>

    <!-- 底部导航 -->
    <div class="mh-tabbar">
      <button class="mh-tab active">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
        <span>首页</span>
      </button>
      <button class="mh-tab" @click="router.push('/mobile/regulations')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
        <span>法规</span>
      </button>
      <button class="mh-tab" @click="router.push('/mobile/knowledge')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .65.73.45.75.45C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.65 0 .5-.6.5-.65V6c-.6-.45-1.25-.75-2-1zM21 18.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z"/></svg>
        <span>知识库</span>
      </button>
      <button class="mh-tab" @click="router.push('/mobile/profile')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
        <span>我的</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
* { box-sizing: border-box; }
.mh-page {
  min-height: 100vh;
  background: #f0f2f5;
  font-family: -apple-system, 'PingFang SC', 'Hiragino Sans GB', sans-serif;
  padding-bottom: 70px;
}
.mh-header {
  background: linear-gradient(135deg, #1a3a5c 0%, #2a6496 100%);
  padding: 20px 20px 24px;
}
.mh-logo {
  display: flex; align-items: center; gap: 12px;
  color: #fff;
}
.mh-appname { font-size: 16px; font-weight: 700; }
.mh-welcome { font-size: 12px; color: rgba(255,255,255,.7); margin-top: 2px; }

.mh-body { padding: 16px; }
.mh-section-title {
  font-size: 13px; color: #888; font-weight: 500;
  margin-bottom: 12px; letter-spacing: .5px;
}
.mh-grid {
  display: flex; flex-direction: column; gap: 12px;
}
.mh-card {
  position: relative;
  border-radius: 16px;
  padding: 20px 16px;
  cursor: pointer;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0,0,0,.12);
  transition: transform .15s, box-shadow .15s;
  display: flex; flex-direction: column; gap: 4px;
}
.mh-card:active { transform: scale(.98); box-shadow: 0 2px 8px rgba(0,0,0,.15); }
.mh-card-icon {
  font-size: 32px; margin-bottom: 4px;
}
.mh-card-label {
  font-size: 20px; font-weight: 700; color: #fff;
}
.mh-card-desc {
  font-size: 12px; color: rgba(255,255,255,.75); line-height: 1.5;
}
.mh-card-arrow {
  position: absolute; right: 20px; top: 50%;
  transform: translateY(-50%);
  font-size: 32px; color: rgba(255,255,255,.4);
  font-weight: 300;
}

/* 底部导航 */
.mh-tabbar {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 20;
  display: flex; background: #fff;
  border-top: 1px solid #eee;
  box-shadow: 0 -2px 8px rgba(0,0,0,.06);
  padding-bottom: env(safe-area-inset-bottom);
}
.mh-tab {
  flex: 1; display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 3px; padding: 8px 0;
  border: none; background: none; color: #999; font-size: 11px; cursor: pointer;
}
.mh-tab.active { color: #1a3a5c; }
.mh-tab:active { opacity: .7; }
</style>
