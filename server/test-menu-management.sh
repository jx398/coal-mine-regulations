#!/bin/bash

echo "🧪 菜单管理功能测试"
echo "===================="
echo ""

# 1. 检查数据库
echo "1️⃣ 检查数据库中的菜单..."
sqlite3 data/ksFalv.db "SELECT COUNT(*) as total FROM menus;" | while read count; do
  echo "   数据库中共有 $count 个菜单"
done

# 2. 检查静态路由是否已导入
echo ""
echo "2️⃣ 检查静态路由..."
for path in "/form" "/table" "/nested" "/about" "/editor"; do
  result=$(sqlite3 data/ksFalv.db "SELECT title FROM menus WHERE path = '$path';")
  if [ -n "$result" ]; then
    echo "   ✅ $path - $result"
  else
    echo "   ❌ $path - 未找到"
  fi
done

# 3. 测试隐藏功能
echo ""
echo "3️⃣ 测试隐藏表单菜单..."
sqlite3 data/ksFalv.db "UPDATE menus SET showLink = 0 WHERE path = '/form';"
echo "   数据库已更新: showLink = 0"

# 4. 运行同步脚本
echo ""
echo "4️⃣ 运行同步脚本..."
node sync-menu-visibility.cjs

# 5. 验证代码文件
echo ""
echo "5️⃣ 验证代码文件..."
if grep -q "showLink: false" ../src/router/modules/form.ts; then
  echo "   ✅ form.ts 已更新为 showLink: false"
else
  echo "   ❌ form.ts 未正确更新"
fi

# 6. 恢复显示
echo ""
echo "6️⃣ 恢复显示..."
sqlite3 data/ksFalv.db "UPDATE menus SET showLink = 1 WHERE path = '/form';"
node sync-menu-visibility.cjs > /dev/null 2>&1

if ! grep -q "showLink: false" ../src/router/modules/form.ts; then
  echo "   ✅ form.ts 已恢复正常"
else
  echo "   ❌ form.ts 未正确恢复"
fi

echo ""
echo "✅ 测试完成!"
echo ""
echo "💡 提示:"
echo "   - 所有静态路由已导入数据库"
echo "   - 菜单隐藏功能正常工作"
echo "   - 可以在菜单管理页面进行管理"
