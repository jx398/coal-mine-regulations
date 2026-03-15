# 路由问题修复总结

## 问题原因
PC 端访问 `/regulations/list` 显示 mobile 页面的原因：
1. 文件名错误：`mobile0000.vue` 应该是 `mobile.vue`
2. 路由组件路径配置需要精确匹配

## 已完成的修复

### 1. 文件重命名
- ✅ `/src/views/regulations/mobile0000.vue` → `/src/views/regulations/mobile.vue`

### 2. 路由配置修正 (`server/data/async_routes.json`)
```json
{
  "path": "/regulations/list",
  "component": "views/regulations/index",  // 匹配 /src/views/regulations/index.vue
  "name": "Regulations"
}
```

### 3. 移动端路由守卫 (`src/App.vue`)
```javascript
// 移动设备访问 PC 路由时自动跳转
if (isMobile && !to.path.startsWith('/mobile')) {
  if (to.path === '/regulations/list' || to.path.startsWith('/regulations')) {
    next('/mobile/regulations');
    return;
  }
}
```

### 4. 设备检测工具 (`src/utils/device.ts`)
- 提供 `isMobileDevice()` 函数

## 清除缓存步骤（必须执行！）

### 方法 1：使用调试工具
1. 打开 `http://127.0.0.1:8848/debug-routes.html`
2. 点击"清除路由缓存"按钮
3. 刷新主页面

### 方法 2：手动清除
1. 打开 `http://127.0.0.1:8848`
2. 按 F12 打开开发者工具
3. Application → Local Storage → http://127.0.0.1:8848
4. 删除 `async-routes` 项
5. 刷新页面（Ctrl+Shift+R 强制刷新）

### 方法 3：浏览器控制台
```javascript
localStorage.removeItem('async-routes');
location.reload();
```

## 验证步骤

### PC 端测试
1. 确保浏览器没有开启移动设备模拟
2. 访问 `http://127.0.0.1:8848/#/regulations/list`
3. 应该看到：
   - 搜索栏（标题、分类、级别、状态）
   - "新增法规"和"分类管理"按钮
   - 数据表格
   - 操作列（查看、修改、删除）

### 移动端测试
1. 打开浏览器开发者工具（F12）
2. 切换到移动设备模拟模式
3. 访问 `http://127.0.0.1:8848/#/regulations/list`
4. 应该自动跳转到 `/mobile/regulations`
5. 应该看到：
   - 顶部搜索栏（蓝色背景）
   - 分类筛选按钮
   - 卡片式列表
   - 底部导航栏

## 路由映射关系

| 设备类型 | 访问路径 | 实际组件 |
|---------|---------|---------|
| PC | `/regulations/list` | `/src/views/regulations/index.vue` |
| Mobile | `/regulations/list` | 自动跳转到 `/mobile/regulations` |
| Mobile | `/mobile/regulations` | `/src/views/mobile/regulations/index.vue` |
| PC | `/regulations/mobile/:id` | `/src/views/regulations/mobile.vue` |
| Mobile | `/mobile/regulations/:id` | `/src/views/mobile/regulations/detail.vue` |

## 如果问题仍然存在

1. 检查浏览器是否开启了移动设备模拟
2. 完全清除浏览器缓存和 Cookie
3. 重启后端服务
4. 检查控制台是否有错误信息
5. 在控制台运行：
   ```javascript
   console.log('当前路由:', window.$router?.currentRoute?.value);
   console.log('User Agent:', navigator.userAgent);
   console.log('是否移动设备:', /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent));
   ```
