#!/usr/bin/env node
'use strict';

/**
 * 同步数据库菜单状态到静态路由文件
 * 用法: node server/sync-menu-visibility.cjs
 */

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, 'data', 'ksFalv.db');
const ROUTER_DIR = path.join(__dirname, '..', 'src', 'router', 'modules');

const db = new Database(DB_PATH);

// 路由文件映射
const routeFileMap = {
  '/form': 'form.ts',
  '/table': 'table.ts',
  '/nested': 'nested.ts',
  '/about': 'about.ts',
  '/editor': 'editor.ts'
};

function syncMenuVisibility() {
  console.log('🔄 开始同步菜单显示状态...\n');

  let updated = 0;
  let skipped = 0;

  for (const [routePath, fileName] of Object.entries(routeFileMap)) {
    // 从数据库获取showLink状态
    const menu = db.prepare('SELECT showLink FROM menus WHERE path = ?').get(routePath);

    if (!menu) {
      console.log(`⚠️  数据库中未找到路由: ${routePath}`);
      skipped++;
      continue;
    }

    const showLink = menu.showLink === 1;
    const filePath = path.join(ROUTER_DIR, fileName);

    if (!fs.existsSync(filePath)) {
      console.log(`⚠️  文件不存在: ${fileName}`);
      skipped++;
      continue;
    }

    // 读取文件内容
    let content = fs.readFileSync(filePath, 'utf-8');
    const originalContent = content;

    // 检查是否已经有showLink配置
    const hasShowLink = /showLink:\s*(true|false)/.test(content);

    if (hasShowLink) {
      // 更新现有的showLink值
      if (showLink) {
        // 显示菜单 - 可以移除showLink或设置为true
        content = content.replace(/,?\s*showLink:\s*false\s*,?/g, '');
      } else {
        // 隐藏菜单 - 设置为false
        content = content.replace(/showLink:\s*true/g, 'showLink: false');
      }
    } else {
      // 添加showLink配置
      if (!showLink) {
        // 只在需要隐藏时添加showLink: false
        // 在meta对象的rank后面添加
        content = content.replace(
          /(rank:\s*\w+)(\s*)/,
          `$1,$2    showLink: false`
        );
      }
    }

    // 如果内容有变化,写入文件
    if (content !== originalContent) {
      fs.writeFileSync(filePath, content, 'utf-8');
      console.log(`✅ 更新: ${fileName} - showLink: ${showLink}`);
      updated++;
    } else {
      console.log(`⏭️  无需更新: ${fileName} - showLink: ${showLink}`);
      skipped++;
    }
  }

  console.log(`\n同步完成!`);
  console.log(`✅ 已更新: ${updated} 个文件`);
  console.log(`⏭️  跳过: ${skipped} 个文件`);
  console.log(`\n💡 提示: 请刷新浏览器查看效果`);
}

try {
  syncMenuVisibility();
} catch (err) {
  console.error('❌ 同步失败:', err);
  process.exit(1);
} finally {
  db.close();
}
