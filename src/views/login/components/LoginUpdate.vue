<script setup lang="ts">
import { ref, reactive } from "vue";
import Motion from "../utils/motion";
import { message } from "@/utils/message";
import { http } from "@/utils/http";
import type { FormInstance, FormRules } from "element-plus";
import { useUserStoreHook } from "@/store/modules/user";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Lock from "~icons/ri/lock-fill";
import User from "~icons/ri/user-3-fill";

const loading = ref(false);
const ruleForm = reactive({
  username: "",
  newPassword: "",
  repeatPassword: ""
});
const ruleFormRef = ref<FormInstance>();

const rules = reactive<FormRules>({
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' }
  ],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '密码不能少于6位', trigger: 'blur' }
  ],
  repeatPassword: [
    {
      validator: (_rule, value, callback) => {
        if (!value) callback(new Error('请再次输入新密码'));
        else if (value !== ruleForm.newPassword) callback(new Error('两次密码不一致'));
        else callback();
      },
      trigger: 'blur'
    }
  ]
});

const onReset = async (formEl: FormInstance | undefined) => {
  if (!formEl) return;
  await formEl.validate(async valid => {
    if (!valid) return;
    loading.value = true;
    try {
      const res = await http.request<any>('post', '/reset-password', {
        data: {
          username: ruleForm.username,
          newPassword: ruleForm.newPassword
        }
      });
      if (res.code === 0) {
        message('密码重置成功，请重新登录', { type: 'success' });
        useUserStoreHook().SET_CURRENTPAGE(0);
      } else {
        message(res.message || '重置失败', { type: 'error' });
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
          placeholder="请输入用户名"
          :prefix-icon="useRenderIcon(User)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="100">
      <el-form-item prop="newPassword">
        <el-input
          v-model="ruleForm.newPassword"
          clearable
          show-password
          placeholder="请输入新密码（至少6位）"
          :prefix-icon="useRenderIcon(Lock)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="150">
      <el-form-item prop="repeatPassword">
        <el-input
          v-model="ruleForm.repeatPassword"
          clearable
          show-password
          placeholder="请再次输入新密码"
          :prefix-icon="useRenderIcon(Lock)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="200">
      <el-form-item>
        <el-button
          class="w-full"
          size="default"
          type="primary"
          :loading="loading"
          @click="onReset(ruleFormRef)"
        >重置密码</el-button>
      </el-form-item>
    </Motion>

    <Motion :delay="250">
      <el-form-item>
        <el-button class="w-full" size="default" @click="onBack">返回登录</el-button>
      </el-form-item>
    </Motion>
  </el-form>
</template>
