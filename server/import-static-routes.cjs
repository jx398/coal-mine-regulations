'use strict';

/**
 * 导入静态路由到数据库
 * 用法: node server/import-static-routes.cjs
 */

const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, 'data', 'ksFalv.db');
const db = new Database(DB_PATH);

// 静态路由数据 - 从 src/router/modules/ 提取
const staticRoutes = [
  // 表单
  {
    parentId: 0,
    menuType: 0,
    title: 'menus.pureSchemaForm',
    name: 'SchemaForm',
    path: '/form',
    component: '',
    rank: 4,
    redirect: '/form/index',
    icon: 'ri:edit-box-line',
    showLink: 1
  },
  {
    parentId: null, // 将在插入后更新
    menuType: 0,
    title: 'menus.pureSchemaForm',
    name: 'SchemaForm',
    path: '/form/index',
    component: 'schema-form/index',
    rank: null,
    showLink: 1
  },

  // 表格
  {
    parentId: 0,
    menuType: 0,
    title: 'menus.pureTable',
    name: 'PureTable',
    path: '/table',
    component: '',
    rank: 5,
    redirect: '/table/index',
    icon: 'ri:table-line',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureTableBase',
    name: 'PureTable',
    path: '/table/index',
    component: 'table/index',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureTableHigh',
    name: 'PureTableHigh',
    path: '/table/high',
    component: 'table/high',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureTableEdit',
    name: 'PureTableEdit',
    path: '/table/edit',
    component: 'table/edit',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureVxeTable',
    name: 'VxeTable',
    path: '/table/virtual',
    component: 'table/virtual',
    showLink: 1
  },

  // 多级菜单
  {
    parentId: 0,
    menuType: 0,
    title: 'menus.pureMenus',
    name: 'PureNested',
    path: '/nested',
    component: '',
    rank: 6,
    redirect: '/nested/menu1/menu1-1',
    icon: 'ep:histogram',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureMenu1',
    name: 'Menu1',
    path: '/nested/menu1',
    component: '',
    redirect: '/nested/menu1/menu1-1',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureMenu1-1',
    name: 'Menu1-1',
    path: '/nested/menu1/menu1-1',
    component: 'nested/menu1/menu1-1/index',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureMenu1-2',
    name: 'Menu1-2',
    path: '/nested/menu1/menu1-2',
    component: '',
    redirect: '/nested/menu1/menu1-2/menu1-2-1',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureMenu1-2-1',
    name: 'Menu1-2-1',
    path: '/nested/menu1/menu1-2/menu1-2-1',
    component: 'nested/menu1/menu1-2/menu1-2-1/index',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureMenu1-2-2',
    name: 'Menu1-2-2',
    path: '/nested/menu1/menu1-2/menu1-2-2',
    component: 'nested/menu1/menu1-2/menu1-2-2/index',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureMenu1-3',
    name: 'Menu1-3',
    path: '/nested/menu1/menu1-3',
    component: 'nested/menu1/menu1-3/index',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureMenu2',
    name: 'Menu2',
    path: '/nested/menu2',
    component: 'nested/menu2/index',
    showLink: 1
  },

  // 关于
  {
    parentId: 0,
    menuType: 0,
    title: 'menus.pureAbout',
    name: 'About',
    path: '/about',
    component: '',
    rank: 13,
    redirect: '/about/index',
    icon: 'ri:file-info-line',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureAbout',
    name: 'About',
    path: '/about/index',
    component: 'about/index',
    showLink: 1
  },

  // 代码编辑器
  {
    parentId: 0,
    menuType: 0,
    title: 'menus.pureEditor',
    name: 'Editor',
    path: '/editor',
    component: '',
    rank: 8,
    redirect: '/editor/index',
    icon: 'ep:edit',
    showLink: 1
  },
  {
    parentId: null,
    menuType: 0,
    title: 'menus.pureEditor',
    name: 'Editor',
    path: '/editor/index',
    component: 'editor/index',
    showLink: 1
  }
];

function importRoutes() {
  console.log('开始导入静态路由到数据库...\n');

  const insertStmt = db.prepare(`
    INSERT INTO menus (
      parentId, menuType, title, name, path, component, rank,
      redirect, icon, extraIcon, enterTransition, leaveTransition,
      activePath, auths, frameSrc, frameLoading, keepAlive,
      hiddenTag, fixedTag, showLink, showParent
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?
    )
  `);

  const parentMap = {}; // 存储父级路由的ID映射
  let imported = 0;
  let skipped = 0;

  for (const route of staticRoutes) {
    // 检查是否已存在
    const existing = db.prepare('SELECT id FROM menus WHERE path = ?').get(route.path);
    if (existing) {
      console.log(`⏭️  跳过已存在: ${route.path}`);
      if (route.parentId === 0) {
        parentMap[route.path] = existing.id;
      }
      skipped++;
      continue;
    }

    // 如果parentId为null,需要从parentMap中查找
    let actualParentId = route.parentId;
    if (route.parentId === null) {
      // 根据path找到父级
      const pathParts = route.path.split('/').filter(p => p);
      if (pathParts.length > 1) {
        const parentPath = '/' + pathParts[0];
        actualParentId = parentMap[parentPath] || 0;
      } else {
        actualParentId = 0;
      }
    }

    try {
      const result = insertStmt.run(
        actualParentId,
        route.menuType || 0,
        route.title || '',
        route.name || '',
        route.path || '',
        route.component || '',
        route.rank || null,
        route.redirect || '',
        route.icon || '',
        route.extraIcon || '',
        route.enterTransition || '',
        route.leaveTransition || '',
        route.activePath || '',
        route.auths || '',
        route.frameSrc || '',
        route.frameLoading !== undefined ? (route.frameLoading ? 1 : 0) : 1,
        route.keepAlive !== undefined ? (route.keepAlive ? 1 : 0) : 0,
        route.hiddenTag !== undefined ? (route.hiddenTag ? 1 : 0) : 0,
        route.fixedTag !== undefined ? (route.fixedTag ? 1 : 0) : 0,
        route.showLink !== undefined ? (route.showLink ? 1 : 0) : 1,
        route.showParent !== undefined ? (route.showParent ? 1 : 0) : 0
      );

      // 如果是顶级路由,保存ID映射
      if (actualParentId === 0) {
        parentMap[route.path] = result.lastInsertRowid;
      }

      console.log(`✅ 导入成功: ${route.path} (ID: ${result.lastInsertRowid})`);
      imported++;
    } catch (err) {
      console.error(`❌ 导入失败: ${route.path}`, err.message);
    }
  }

  console.log(`\n导入完成!`);
  console.log(`✅ 成功导入: ${imported} 条`);
  console.log(`⏭️  跳过已存在: ${skipped} 条`);
  console.log(`📊 数据库中总菜单数: ${db.prepare('SELECT COUNT(*) as count FROM menus').get().count}`);
}

try {
  importRoutes();
} catch (err) {
  console.error('导入失败:', err);
  process.exit(1);
} finally {
  db.close();
}
