'use strict';
/**
 * 将 async_routes.json 同步到数据库的 async_routes 表
 * 用法：node server/sync-async-routes.cjs
 */
const path = require('path');
const fs   = require('fs');
const Database = require('better-sqlite3');

const DB_PATH  = path.join(__dirname, 'data', 'ksFalv.db');
const JSON_PATH = path.join(__dirname, 'data', 'async_routes.json');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

const routes = JSON.parse(fs.readFileSync(JSON_PATH, 'utf-8'));

// 清空旧数据并重新插入
const clear = db.prepare('DELETE FROM async_routes');
const insert = db.prepare('INSERT INTO async_routes (data) VALUES (?)');

const sync = db.transaction(() => {
  clear.run();
  for (const route of routes) {
    insert.run(JSON.stringify(route));
  }
});

sync();

const count = db.prepare('SELECT COUNT(*) as cnt FROM async_routes').get();
console.log(`[sync] async_routes 表已同步，共 ${count.cnt} 条顶级路由`);
db.close();
