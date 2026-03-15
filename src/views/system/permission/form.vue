<script setup lang="ts">
import { ref, reactive } from "vue";
import { message } from "@/utils/message";
import { addPermission, updatePermission, getAllPermissionList } from "@/api/system";
import { formRules } from "./utils/rule";
import { permissionTypeOptions, httpMethodOptions, statusOptions } from "./utils/enums";
import type { FormItemProps, PermissionItemProps } from "./utils/types";

const emit = defineEmits(["refresh"]);

const visible = ref(false);
const loading = ref(false);
const title = ref("");
const formRef = ref();
const parentPermissions = ref<PermissionItemProps[]>([]);

const formData = reactive<FormItemProps>({
  id: undefined,
  parentId: 0,
  name: "",
  code: "",
  type: 1,
  method: "",
  path: "",
  component: "",
  icon: "",
  sort: 0,
  status: 1,
  remark: ""
});

// 打开弹窗
async function openDialog(dialogTitle: string, row?: PermissionItemProps) {
  title.value = dialogTitle;
  visible.value = true;

  // 获取所有权限作为父权限选项
  const { data } = await getAllPermissionList();
  parentPermissions.value = [
    { id: 0, name: "顶级权限", code: "root" } as PermissionItemProps,
    ...data.filter((item: PermissionItemProps) => item.type === 1) // 只有菜单类型可以作为父权限
  ];

  if (row) {
    // 编辑
    Object.assign(formData, row);
  } else {
    // 新增
    resetForm();
  }
}

// 重置表单
function resetForm() {
  formData.id = undefined;
  formData.parentId = 0;
  formData.name = "";
  formData.code = "";
  formData.type = 1;
  formData.method = "";
  formData.path = "";
  formData.component = "";
  formData.icon = "";
  formData.sort = 0;
  formData.status = 1;
  formData.remark = "";
}

// 提交表单
async function handleSubmit() {
  formRef.value.validate(async (valid: boolean) => {
    if (valid) {
      loading.value = true;
      try {
        if (formData.id) {
          // 编辑
          await updatePermission(formData);
          message("修改成功", { type: "success" });
        } else {
          // 新增
          await addPermission(formData);
          message("新增成功", { type: "success" });
        }
        visible.value = false;
        emit("refresh");
      } finally {
        loading.value = false;
      }
    }
  });
}

// 关闭弹窗
function handleClose() {
  visible.value = false;
  formRef.value?.resetFields();
}

defineExpose({
  openDialog
});
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="title"
    width="600px"
    draggable
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <el-form
      ref="formRef"
      :model="formData"
      :rules="formRules"
      label-width="100px"
    >
      <el-form-item label="父权限" prop="parentId">
        <el-select
          v-model="formData.parentId"
          placeholder="请选择父权限"
          class="w-full"
        >
          <el-option
            v-for="item in parentPermissions"
            :key="item.id"
            :label="item.name"
            :value="item.id"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="权限名称" prop="name">
        <el-input
          v-model="formData.name"
          placeholder="请输入权限名称"
          clearable
        />
      </el-form-item>

      <el-form-item label="权限编码" prop="code">
        <el-input
          v-model="formData.code"
          placeholder="请输入权限编码，如：system:user:add"
          clearable
        />
      </el-form-item>

      <el-form-item label="权限类型" prop="type">
        <el-radio-group v-model="formData.type">
          <el-radio
            v-for="item in permissionTypeOptions"
            :key="item.value"
            :label="item.value"
          >
            {{ item.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="HTTP方法" prop="method">
        <el-select
          v-model="formData.method"
          placeholder="请选择HTTP方法"
          clearable
          class="w-full"
        >
          <el-option
            v-for="item in httpMethodOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="路径" prop="path">
        <el-input
          v-model="formData.path"
          placeholder="请输入路由路径或API路径"
          clearable
        />
      </el-form-item>

      <el-form-item label="组件路径" prop="component">
        <el-input
          v-model="formData.component"
          placeholder="请输入前端组件路径"
          clearable
        />
      </el-form-item>

      <el-form-item label="图标" prop="icon">
        <el-input
          v-model="formData.icon"
          placeholder="请输入图标名称"
          clearable
        />
      </el-form-item>

      <el-form-item label="排序" prop="sort">
        <el-input-number
          v-model="formData.sort"
          :min="0"
          :max="9999"
          controls-position="right"
          class="!w-full"
        />
      </el-form-item>

      <el-form-item label="状态" prop="status">
        <el-radio-group v-model="formData.status">
          <el-radio
            v-for="item in statusOptions"
            :key="item.value"
            :label="item.value"
          >
            {{ item.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="formData.remark"
          type="textarea"
          :rows="3"
          placeholder="请输入备注"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="handleClose">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit">
        确定
      </el-button>
    </template>
  </el-dialog>
</template>
