<script setup lang="ts">
import { ref, reactive } from "vue";
import Motion from "../utils/motion";
import { message } from "@/utils/message";
import { http } from "@/utils/http";
import type { FormInstance, FormRules } from "element-plus";
import { $t, transformI18n } from "@/plugins/i18n";
import { useUserStoreHook } from "@/store/modules/user";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Lock from "~icons/ri/lock-fill";
import User from "~icons/ri/user-3-fill";

const loading = ref(false);
const ruleForm = reactive({
  username: "",
  password: "",
  repeatPassword: "",
  nickname: ""
});
const ruleFormRef = ref<FormInstance>();

const rules = reactive<FormRules>({
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 3, max: 20, message: '用户名长度为3-20位', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码不能少于6位', trigger: 'blur' }
  ],
  repeatPassword: [
    {
      validator: (_rule, value, callback) => {
        if (!value) callback(new Error('请再次输入密码'));
        else if (value !== ruleForm.password) callback(new Error('两次密码不一致'));
        else callback();
      },
      trigger: 'blur'
    }
  ]
});

const onRegister = async (formEl: FormInstance | undefined) => {
  if (!formEl) return;
  await formEl.validate(async valid => {
    if (!valid) return;
    loading.value = true;
    try {
      const res = await http.request<any>('post', '/register', {
        data: {
          username: ruleForm.username,
          password: ruleForm.password,
          nickname: ruleForm.nickname || ruleForm.username
        }
      });
      if (res.code === 0) {
        message('注册成功，请登录', { type: 'success' });
        useUserStoreHook().SET_CURRENTPAGE(0);
      } else {
        message(res.message || '注册失败', { type: 'error' });
      }
    } catch {
      message('网络异常，请重试', { type: 'error' });
    } finally {
      loading.value = false;
    }
  });
};

function onBack() {
  useUserStoreHook().SET_CURRENTPAGE(0);
}
</script>

<template>
  <el-form ref="ruleFormRef" :model="ruleForm" :rules="rules" size="large">
    <Motion>
      <el-form-item prop="username">
        <el-input
          v-model="ruleForm.username"
          clearable
          placeholder="请输入用户名（3-20位）"
          :prefix-icon="useRenderIcon(User)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="80">
      <el-form-item prop="nickname">
        <el-input
          v-model="ruleForm.nickname"
          clearable
          placeholder="请输入昵称（可选）"
          :prefix-icon="useRenderIcon(User)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="150">
      <el-form-item prop="password">
        <el-input
          v-model="ruleForm.password"
          clearable
          show-password
          placeholder="请输入密码（至少6位）"
          :prefix-icon="useRenderIcon(Lock)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="200">
      <el-form-item prop="repeatPassword">
        <el-input
          v-model="ruleForm.repeatPassword"
          clearable
          show-password
          placeholder="请再次输入密码"
          :prefix-icon="useRenderIcon(Lock)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="250">
      <el-form-item>
        <el-button
          class="w-full"
          size="default"
          type="primary"
          :loading="loading"
          @click="onRegister(ruleFormRef)"
        >注册</el-button>
      </el-form-item>
    </Motion>

    <Motion :delay="300">
      <el-form-item>
        <el-button class="w-full" size="default" @click="onBack">返回登录</el-button>
      </el-form-item>
    </Motion>
  </el-form>
</template>
