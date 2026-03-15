<script setup lang="ts">
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { getLogin } from '@/api/user';
import { setToken } from '@/utils/auth';
import { initRouter } from '@/router/utils';

defineOptions({ name: 'MobileLogin' });

const router = useRouter();
const loading = ref(false);
const errMsg = ref('');
const form = reactive({ username: '', password: '' });

async function onLogin() {
  if (!form.username || !form.password) { errMsg.value = '请输入用户名和密码'; return; }
  loading.value = true; errMsg.value = '';
  try {
    const res = await getLogin({ username: form.username, password: form.password });
    if (res.code === 0 && res.data?.accessToken) {
      setToken(res.data as any);
      await initRouter();
      const redirect = (router.currentRoute.value.query.redirect as string) || '/mobile/regulations';
      router.replace(redirect);
    } else {
      errMsg.value = res.message || '用户名或密码错误';
    }
  } catch (e: any) {
    errMsg.value = e.message || '登录失败';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="ml-page">
    <div class="ml-card">
      <div class="ml-logo">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="#1a3a5c"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>
        <h1>煤矿法律法规</h1>
        <p>请登录以继续</p>
      </div>
      <div class="ml-form">
        <div class="ml-field">
          <label>用户名</label>
          <input v-model="form.username" type="text" placeholder="请输入用户名" class="ml-input" @keyup.enter="onLogin" />
        </div>
        <div class="ml-field">
          <label>密码</label>
          <input v-model="form.password" type="password" placeholder="请输入密码" class="ml-input" @keyup.enter="onLogin" />
        </div>
        <div v-if="errMsg" class="ml-error">{{ errMsg }}</div>
        <button class="ml-btn" :class="{ loading }" @click="onLogin" :disabled="loading">
          {{ loading ? '登录中…' : '登 录' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
*{box-sizing:border-box}
.ml-page{
  min-height:100vh;display:flex;align-items:center;justify-content:center;
  background:linear-gradient(135deg,#1a3a5c 0%,#2a6496 100%);
  padding:24px;
}
.ml-card{
  width:100%;max-width:380px;background:#fff;border-radius:16px;
  padding:32px 24px;box-shadow:0 8px 32px rgba(0,0,0,.2);
}
.ml-logo{
  text-align:center;margin-bottom:28px;
}
.ml-logo h1{font-size:20px;font-weight:700;color:#1a3a5c;margin:12px 0 4px}
.ml-logo p{font-size:13px;color:#888;margin:0}
.ml-form{display:flex;flex-direction:column;gap:16px}
.ml-field{display:flex;flex-direction:column;gap:6px}
.ml-field label{font-size:13px;color:#555;font-weight:500}
.ml-input{
  height:44px;border:1px solid #ddd;border-radius:10px;
  padding:0 14px;font-size:15px;outline:none;transition:border .2s;
}
.ml-input:focus{border-color:#1a3a5c}
.ml-error{font-size:13px;color:#e53935;background:#fce4ec;padding:8px 12px;border-radius:8px}
.ml-btn{
  height:48px;background:#1a3a5c;color:#fff;border:none;border-radius:12px;
  font-size:16px;font-weight:600;cursor:pointer;transition:opacity .2s;margin-top:4px;
}
.ml-btn:active{opacity:.85}
.ml-btn:disabled{opacity:.6;cursor:not-allowed}
</style>
