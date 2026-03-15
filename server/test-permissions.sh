#!/bin/bash

BASE_URL="http://localhost:5320"
ADMIN_TOKEN="eyJhbGciOiJIUzUxMiJ9.admin"
COMMON_TOKEN="eyJhbGciOiJIUzUxMiJ9.common"

echo "========================================="
echo "权限管理功能测试"
echo "========================================="
echo ""

echo "【1. 查询权限列表】"
curl -s "$BASE_URL/permission" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"pageSize":5,"currentPage":1}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ 总权限数: {d['data']['total']}\"); print(f\"✅ 当前页数据: {len(d['data']['list'])}条\")"

echo ""
echo "【2. 获取权限树】"
curl -s "$BASE_URL/permission/tree" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ 顶级权限数: {len(d['data'])}\")"

echo ""
echo "【3. 新增权限】"
curl -s "$BASE_URL/permission/add" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"parentId":29,"name":"批量导入法规","code":"regulation:import","type":2,"method":"POST","path":"/regulations/import","sort":6,"status":1,"remark":"批量导入法规"}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ {d['message']}\")"

echo ""
echo "【4. 为角色分配权限】"
curl -s "$BASE_URL/role/assign-permissions" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"roleId":1,"permissionIds":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39]}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ {d['message']}\")"

echo ""
echo "【5. 获取角色权限】"
curl -s "$BASE_URL/role-permissions" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"roleId":2}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ Common角色权限数: {len(d['data'])}\")"

echo ""
echo "【6. 获取用户权限】"
curl -s "$BASE_URL/user-permissions" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"userId":1}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ Admin用户权限数: {len(d['data'])}\")"

echo ""
echo "【7. 权限验证 - Admin用户】"
curl -s "$BASE_URL/check-permission" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"permissionCode":"system:user:delete"}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ 删除用户权限: {d['data']['hasPermission']}\")"

echo ""
echo "【8. 权限验证 - Common用户】"
curl -s "$BASE_URL/check-permission" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $COMMON_TOKEN" \
  -d '{"permissionCode":"system:user:delete"}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ 删除用户权限: {d['data']['hasPermission']}\")"

curl -s "$BASE_URL/check-permission" -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $COMMON_TOKEN" \
  -d '{"permissionCode":"regulation:view"}' | python3 -c "import sys, json; d=json.load(sys.stdin); print(f\"✅ 查看法规权限: {d['data']['hasPermission']}\")"

echo ""
echo "========================================="
echo "测试完成！"
echo "========================================="
