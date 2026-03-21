'use strict';

// 加载 server/.env 环境变量（如果存在）
const path     = require('path');
const fs       = require('fs');
const envPath  = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf-8').split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx < 1) return;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !process.env[key]) process.env[key] = val;
  });
}
const Database = require('better-sqlite3');
const express  = require('express');
const cors     = require('cors');

const PORT     = Number(process.env.PORT) || 5320;
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH  = path.join(DATA_DIR, 'ksFalv.db');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── 建表 ─────────────────────────────────────────────────────────────────────
function createTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id           INTEGER PRIMARY KEY,
      username     TEXT    NOT NULL UNIQUE,
      password     TEXT    NOT NULL,
      nickname     TEXT,
      avatar       TEXT,
      phone        TEXT,
      email        TEXT,
      sex          INTEGER DEFAULT 0,
      status       INTEGER DEFAULT 1,
      roles        TEXT    DEFAULT '[]',
      permissions  TEXT    DEFAULT '[]',
      accessToken  TEXT,
      refreshToken TEXT,
      expires      TEXT,
      dept_id      INTEGER,
      dept_name    TEXT,
      remark       TEXT,
      description  TEXT,
      createTime   INTEGER
    );
    CREATE TABLE IF NOT EXISTS roles (
      id            INTEGER PRIMARY KEY,
      name          TEXT NOT NULL,
      code          TEXT NOT NULL UNIQUE,
      status        INTEGER DEFAULT 1,
      remark        TEXT,
      menuIds       TEXT DEFAULT '[]',
      permissionIds TEXT DEFAULT '[]',
      createTime    INTEGER,
      updateTime    INTEGER
    );
    CREATE TABLE IF NOT EXISTS depts (
      id         INTEGER PRIMARY KEY,
      name       TEXT NOT NULL,
      parentId   INTEGER DEFAULT 0,
      sort       INTEGER DEFAULT 0,
      phone      TEXT,
      principal  TEXT,
      email      TEXT,
      status     INTEGER DEFAULT 1,
      type       INTEGER DEFAULT 3,
      remark     TEXT,
      createTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS menus (
      id              INTEGER PRIMARY KEY,
      parentId        INTEGER DEFAULT 0,
      menuType        INTEGER DEFAULT 0,
      title           TEXT,
      name            TEXT,
      path            TEXT,
      component       TEXT,
      rank            INTEGER,
      redirect        TEXT,
      icon            TEXT,
      extraIcon       TEXT,
      enterTransition TEXT,
      leaveTransition TEXT,
      activePath      TEXT,
      auths           TEXT,
      frameSrc        TEXT,
      frameLoading    INTEGER DEFAULT 1,
      keepAlive       INTEGER DEFAULT 0,
      hiddenTag       INTEGER DEFAULT 0,
      fixedTag        INTEGER DEFAULT 0,
      showLink        INTEGER DEFAULT 1,
      showParent      INTEGER DEFAULT 0,
      roles           TEXT    DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS async_routes (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS card_list (
      idx         INTEGER PRIMARY KEY,
      isSetup     INTEGER DEFAULT 0,
      type        INTEGER,
      banner      TEXT,
      name        TEXT,
      description TEXT
    );
    CREATE TABLE IF NOT EXISTS map_info (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      plateNumber TEXT,
      driver      TEXT,
      orientation INTEGER,
      lng         REAL,
      lat         REAL
    );
    CREATE TABLE IF NOT EXISTS mine_logs (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      ip            TEXT,
      address       TEXT,
      system        TEXT,
      browser       TEXT,
      summary       TEXT,
      operatingTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS online_logs (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      username  TEXT,
      ip        TEXT,
      address   TEXT,
      system    TEXT,
      browser   TEXT,
      loginTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS login_logs (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      username  TEXT,
      ip        TEXT,
      address   TEXT,
      system    TEXT,
      browser   TEXT,
      status    INTEGER DEFAULT 1,
      behavior  TEXT,
      loginTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS operation_logs (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT,
      ip            TEXT,
      address       TEXT,
      system        TEXT,
      browser       TEXT,
      status        INTEGER DEFAULT 1,
      summary       TEXT,
      module        TEXT,
      operatingTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS system_logs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      level       INTEGER DEFAULT 1,
      module      TEXT,
      url         TEXT,
      method      TEXT,
      ip          TEXT,
      address     TEXT,
      system      TEXT,
      browser     TEXT,
      takesTime   INTEGER,
      requestTime INTEGER
    );

    /* ── 权限表 ── */
    CREATE TABLE IF NOT EXISTS permissions (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      parentId   INTEGER DEFAULT 0,
      name       TEXT    NOT NULL,
      code       TEXT    NOT NULL UNIQUE,
      type       INTEGER DEFAULT 1,
      method     TEXT,
      path       TEXT,
      component  TEXT,
      icon       TEXT,
      sort       INTEGER DEFAULT 0,
      status     INTEGER DEFAULT 1,
      remark     TEXT,
      createTime INTEGER,
      updateTime INTEGER
    );

    /* ── 法规分类表 ── */
    CREATE TABLE IF NOT EXISTS regulation_categories (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL UNIQUE,
      sort       INTEGER DEFAULT 0,
      remark     TEXT,
      createTime INTEGER
    );

    /* ── 煤矿法律法规表 ── */
    CREATE TABLE IF NOT EXISTS falv_regulations (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      title        TEXT    NOT NULL,
      category     TEXT    NOT NULL DEFAULT '安全生产',
      level        TEXT    NOT NULL DEFAULT '国家级',
      docNumber    TEXT,
      issueOrg     TEXT,
      issueDate    TEXT,
      effectDate   TEXT,
      status       INTEGER NOT NULL DEFAULT 1,
      summary      TEXT,
      content      TEXT,
      attachUrl    TEXT,
      attachName   TEXT,
      dept_id      INTEGER,
      dept_name    TEXT,
      createdBy    TEXT,
      createTime   INTEGER,
      updateTime   INTEGER
    );

    /* ── 知识库资源分类表 ── */
    CREATE TABLE IF NOT EXISTS kb_categories (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      type       TEXT    NOT NULL,
      name       TEXT    NOT NULL,
      sort       INTEGER DEFAULT 0,
      remark     TEXT,
      createTime INTEGER
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_kb_cat_type_name ON kb_categories(type, name);

    /* ── 知识库表 ── */
    CREATE TABLE IF NOT EXISTS kb_books (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT, category TEXT,
      description TEXT, fileUrl TEXT, fileName TEXT, fileSize INTEGER, coverUrl TEXT,
      sort INTEGER DEFAULT 0, status INTEGER DEFAULT 1, createdBy TEXT, createTime INTEGER, updateTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS kb_courseware (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT, category TEXT,
      description TEXT, fileUrl TEXT, fileName TEXT, fileSize INTEGER, coverUrl TEXT,
      sort INTEGER DEFAULT 0, status INTEGER DEFAULT 1, createdBy TEXT, createTime INTEGER, updateTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS kb_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT, category TEXT,
      description TEXT, fileUrl TEXT, fileName TEXT, fileSize INTEGER, duration INTEGER, coverUrl TEXT,
      sort INTEGER DEFAULT 0, status INTEGER DEFAULT 1, createdBy TEXT, createTime INTEGER, updateTime INTEGER
    );
    CREATE TABLE IF NOT EXISTS kb_audios (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT, category TEXT,
      description TEXT, fileUrl TEXT, fileName TEXT, fileSize INTEGER, duration INTEGER, coverUrl TEXT,
      sort INTEGER DEFAULT 0, status INTEGER DEFAULT 1, createdBy TEXT, createTime INTEGER, updateTime INTEGER
    );
  `);
  console.log('[db] 所有数据表创建完成');
}

function readJSON(filename) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, filename), 'utf-8'));
}

function generateMapData(count) {
  const provinces = ['豫','粤','京','沪','苏','浙','鄂'];
  const names = ['张伟','王芳','李明','刘洋','陈静','赵磊','孙婷','周杰','吴鹏','郑红'];
  const rows = [];
  for (let i = 0; i < count; i++) {
    const prov  = provinces[Math.floor(Math.random() * provinces.length)];
    const num   = String(Math.floor(Math.random() * 90000) + 10000);
    const alpha = String.fromCharCode(65 + Math.floor(Math.random() * 26));
    rows.push({
      plateNumber: `${prov}A${num}${alpha}`,
      driver:      names[Math.floor(Math.random() * names.length)],
      orientation: Math.floor(Math.random() * 360) + 1,
      lng: +(113 + Math.random() * 1.1).toFixed(4),
      lat: +(34  + Math.random() * 1.1).toFixed(4)
    });
  }
  return rows;
}

// ─── 种子数据 ────────────────────────────────────────────────────────────────
function seedData() {
  // users
  if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) {
    const ins = db.prepare(`
      INSERT INTO users (id,username,password,nickname,avatar,phone,email,sex,status,
        roles,permissions,accessToken,refreshToken,expires,dept_id,dept_name,remark,description,createTime)
      VALUES (@id,@username,@password,@nickname,@avatar,@phone,@email,@sex,@status,
        @roles,@permissions,@accessToken,@refreshToken,@expires,@dept_id,@dept_name,@remark,@description,@createTime)
    `);
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(readJSON('users.json').map(u => ({
      ...u, roles: JSON.stringify(u.roles), permissions: JSON.stringify(u.permissions),
      dept_id: u.dept?.id ?? null, dept_name: u.dept?.name ?? null
    })));
    console.log('[seed] users 完成');
  }

  // roles
  if (!db.prepare('SELECT 1 FROM roles LIMIT 1').get()) {
    const ins = db.prepare(`
      INSERT INTO roles (id,name,code,status,remark,menuIds,createTime,updateTime)
      VALUES (@id,@name,@code,@status,@remark,@menuIds,@createTime,@updateTime)
    `);
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(readJSON('roles.json').map(r => ({ ...r, menuIds: JSON.stringify(r.menuIds) })));
    console.log('[seed] roles 完成');
  }

  // depts
  if (!db.prepare('SELECT 1 FROM depts LIMIT 1').get()) {
    const ins = db.prepare(`
      INSERT INTO depts (id,name,parentId,sort,phone,principal,email,status,type,remark,createTime)
      VALUES (@id,@name,@parentId,@sort,@phone,@principal,@email,@status,@type,@remark,@createTime)
    `);
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(readJSON('depts.json'));
    console.log('[seed] depts 完成');
  }

  // menus
  if (!db.prepare('SELECT 1 FROM menus LIMIT 1').get()) {
    const ins = db.prepare(`
      INSERT INTO menus (id,parentId,menuType,title,name,path,component,rank,redirect,
        icon,extraIcon,enterTransition,leaveTransition,activePath,auths,frameSrc,
        frameLoading,keepAlive,hiddenTag,fixedTag,showLink,showParent)
      VALUES (@id,@parentId,@menuType,@title,@name,@path,@component,@rank,@redirect,
        @icon,@extraIcon,@enterTransition,@leaveTransition,@activePath,@auths,@frameSrc,
        @frameLoading,@keepAlive,@hiddenTag,@fixedTag,@showLink,@showParent)
    `);
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(readJSON('menus.json').map(m => ({
      ...m, rank: m.rank ?? null,
      frameLoading: m.frameLoading ? 1 : 0, keepAlive: m.keepAlive ? 1 : 0,
      hiddenTag: m.hiddenTag ? 1 : 0, fixedTag: m.fixedTag ? 1 : 0,
      showLink: m.showLink ? 1 : 0, showParent: m.showParent ? 1 : 0
    })));
    console.log('[seed] menus 完成');
  }

  // async_routes
  if (!db.prepare('SELECT 1 FROM async_routes LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO async_routes (data) VALUES (@data)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(readJSON('async_routes.json').map(r => ({ data: JSON.stringify(r) })));
    console.log('[seed] async_routes 完成');
  }

  // card_list
  if (!db.prepare('SELECT 1 FROM card_list LIMIT 1').get()) {
    const ins = db.prepare(`
      INSERT INTO card_list (idx,isSetup,type,banner,name,description)
      VALUES (@idx,@isSetup,@type,@banner,@name,@description)
    `);
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(readJSON('card_list.json').map(c => ({
      idx: c.index, isSetup: c.isSetup ? 1 : 0,
      type: c.type, banner: c.banner, name: c.name, description: c.description
    })));
    console.log('[seed] card_list 完成');
  }

  // map_info
  if (!db.prepare('SELECT 1 FROM map_info LIMIT 1').get()) {
    const ins = db.prepare(`
      INSERT INTO map_info (plateNumber,driver,orientation,lng,lat)
      VALUES (@plateNumber,@driver,@orientation,@lng,@lat)
    `);
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(generateMapData(200));
    console.log('[seed] map_info 200 条完成');
  }

  // logs
  const L = readJSON('logs.json');
  if (!db.prepare('SELECT 1 FROM mine_logs LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO mine_logs (ip,address,system,browser,summary,operatingTime) VALUES (@ip,@address,@system,@browser,@summary,@operatingTime)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(L.mineLogs || []);
    console.log('[seed] mine_logs 完成');
  }
  if (!db.prepare('SELECT 1 FROM online_logs LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO online_logs (username,ip,address,system,browser,loginTime) VALUES (@username,@ip,@address,@system,@browser,@loginTime)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(L.onlineLogs || []);
    console.log('[seed] online_logs 完成');
  }
  if (!db.prepare('SELECT 1 FROM login_logs LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO login_logs (username,ip,address,system,browser,status,behavior,loginTime) VALUES (@username,@ip,@address,@system,@browser,@status,@behavior,@loginTime)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(L.loginLogs || []);
    console.log('[seed] login_logs 完成');
  }
  if (!db.prepare('SELECT 1 FROM operation_logs LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO operation_logs (username,ip,address,system,browser,status,summary,module,operatingTime) VALUES (@username,@ip,@address,@system,@browser,@status,@summary,@module,@operatingTime)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(L.operationLogs || []);
    console.log('[seed] operation_logs 完成');
  }
  if (!db.prepare('SELECT 1 FROM system_logs LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO system_logs (level,module,url,method,ip,address,system,browser,takesTime,requestTime) VALUES (@level,@module,@url,@method,@ip,@address,@system,@browser,@takesTime,@requestTime)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    t(L.systemLogs || []);
    console.log('[seed] system_logs 完成');
  }
  // permissions 种子数据
  if (!db.prepare('SELECT 1 FROM permissions LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO permissions (parentId,name,code,type,method,path,component,icon,sort,status,remark,createTime,updateTime) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r.parentId,r.name,r.code,r.type,r.method,r.path,r.component,r.icon,r.sort,r.status,r.remark,Date.now(),Date.now()); });
    const now = Date.now();
    t([
      // 系统管理模块
      { parentId: 0, name: '系统管理', code: 'system', type: 1, method: '', path: '/system', component: '', icon: 'setting', sort: 1, status: 1, remark: '系统管理模块' },
      { parentId: 1, name: '用户管理', code: 'system:user', type: 1, method: '', path: '/system/user', component: '', icon: 'user', sort: 1, status: 1, remark: '用户管理页面' },
      { parentId: 2, name: '查看用户', code: 'system:user:view', type: 2, method: 'POST', path: '/user', component: '', icon: '', sort: 1, status: 1, remark: '查看用户列表' },
      { parentId: 2, name: '新增用户', code: 'system:user:add', type: 2, method: 'POST', path: '/user/add', component: '', icon: '', sort: 2, status: 1, remark: '新增用户' },
      { parentId: 2, name: '编辑用户', code: 'system:user:edit', type: 2, method: 'POST', path: '/user/update', component: '', icon: '', sort: 3, status: 1, remark: '编辑用户' },
      { parentId: 2, name: '删除用户', code: 'system:user:delete', type: 2, method: 'POST', path: '/user/delete', component: '', icon: '', sort: 4, status: 1, remark: '删除用户' },
      { parentId: 2, name: '重置密码', code: 'system:user:reset', type: 2, method: 'POST', path: '/user/reset-password', component: '', icon: '', sort: 5, status: 1, remark: '重置用户密码' },

      { parentId: 1, name: '角色管理', code: 'system:role', type: 1, method: '', path: '/system/role', component: '', icon: 'role', sort: 2, status: 1, remark: '角色管理页面' },
      { parentId: 8, name: '查看角色', code: 'system:role:view', type: 2, method: 'POST', path: '/role', component: '', icon: '', sort: 1, status: 1, remark: '查看角色列表' },
      { parentId: 8, name: '新增角色', code: 'system:role:add', type: 2, method: 'POST', path: '/role/add', component: '', icon: '', sort: 2, status: 1, remark: '新增角色' },
      { parentId: 8, name: '编辑角色', code: 'system:role:edit', type: 2, method: 'POST', path: '/role/update', component: '', icon: '', sort: 3, status: 1, remark: '编辑角色' },
      { parentId: 8, name: '删除角色', code: 'system:role:delete', type: 2, method: 'POST', path: '/role/delete', component: '', icon: '', sort: 4, status: 1, remark: '删除角色' },
      { parentId: 8, name: '分配权限', code: 'system:role:assign', type: 2, method: 'POST', path: '/role/assign-permissions', component: '', icon: '', sort: 5, status: 1, remark: '为角色分配权限' },

      { parentId: 1, name: '菜单管理', code: 'system:menu', type: 1, method: '', path: '/system/menu', component: '', icon: 'menu', sort: 3, status: 1, remark: '菜单管理页面' },
      { parentId: 14, name: '查看菜单', code: 'system:menu:view', type: 2, method: 'POST', path: '/menu', component: '', icon: '', sort: 1, status: 1, remark: '查看菜单列表' },
      { parentId: 14, name: '新增菜单', code: 'system:menu:add', type: 2, method: 'POST', path: '/menu/add', component: '', icon: '', sort: 2, status: 1, remark: '新增菜单' },
      { parentId: 14, name: '编辑菜单', code: 'system:menu:edit', type: 2, method: 'POST', path: '/menu/update', component: '', icon: '', sort: 3, status: 1, remark: '编辑菜单' },
      { parentId: 14, name: '删除菜单', code: 'system:menu:delete', type: 2, method: 'POST', path: '/menu/delete', component: '', icon: '', sort: 4, status: 1, remark: '删除菜单' },

      { parentId: 1, name: '部门管理', code: 'system:dept', type: 1, method: '', path: '/system/dept', component: '', icon: 'dept', sort: 4, status: 1, remark: '部门管理页面' },
      { parentId: 19, name: '查看部门', code: 'system:dept:view', type: 2, method: 'POST', path: '/dept', component: '', icon: '', sort: 1, status: 1, remark: '查看部门列表' },
      { parentId: 19, name: '新增部门', code: 'system:dept:add', type: 2, method: 'POST', path: '/dept/add', component: '', icon: '', sort: 2, status: 1, remark: '新增部门' },
      { parentId: 19, name: '编辑部门', code: 'system:dept:edit', type: 2, method: 'POST', path: '/dept/update', component: '', icon: '', sort: 3, status: 1, remark: '编辑部门' },
      { parentId: 19, name: '删除部门', code: 'system:dept:delete', type: 2, method: 'POST', path: '/dept/delete', component: '', icon: '', sort: 4, status: 1, remark: '删除部门' },

      { parentId: 1, name: '权限管理', code: 'system:permission', type: 1, method: '', path: '/system/permission', component: '', icon: 'permission', sort: 5, status: 1, remark: '权限管理页面' },
      { parentId: 24, name: '查看权限', code: 'system:permission:view', type: 2, method: 'POST', path: '/permission', component: '', icon: '', sort: 1, status: 1, remark: '查看权限列表' },
      { parentId: 24, name: '新增权限', code: 'system:permission:add', type: 2, method: 'POST', path: '/permission/add', component: '', icon: '', sort: 2, status: 1, remark: '新增权限' },
      { parentId: 24, name: '编辑权限', code: 'system:permission:edit', type: 2, method: 'POST', path: '/permission/update', component: '', icon: '', sort: 3, status: 1, remark: '编辑权限' },
      { parentId: 24, name: '删除权限', code: 'system:permission:delete', type: 2, method: 'POST', path: '/permission/delete', component: '', icon: '', sort: 4, status: 1, remark: '删除权限' },

      // 法规管理模块
      { parentId: 0, name: '法规管理', code: 'regulation', type: 1, method: '', path: '/regulation', component: '', icon: 'document', sort: 2, status: 1, remark: '法规管理模块' },
      { parentId: 29, name: '查看法规', code: 'regulation:view', type: 2, method: 'POST', path: '/regulations', component: '', icon: '', sort: 1, status: 1, remark: '查看法规列表' },
      { parentId: 29, name: '新增法规', code: 'regulation:add', type: 2, method: 'POST', path: '/regulations/add', component: '', icon: '', sort: 2, status: 1, remark: '新增法规' },
      { parentId: 29, name: '编辑法规', code: 'regulation:edit', type: 2, method: 'POST', path: '/regulations/update', component: '', icon: '', sort: 3, status: 1, remark: '编辑法规' },
      { parentId: 29, name: '删除法规', code: 'regulation:delete', type: 2, method: 'POST', path: '/regulations/delete', component: '', icon: '', sort: 4, status: 1, remark: '删除法规' },
      { parentId: 29, name: '导出法规', code: 'regulation:export', type: 2, method: 'POST', path: '/regulations/export', component: '', icon: '', sort: 5, status: 1, remark: '导出法规' },

      // 监控管理模块
      { parentId: 0, name: '系统监控', code: 'monitor', type: 1, method: '', path: '/monitor', component: '', icon: 'monitor', sort: 3, status: 1, remark: '系统监控模块' },
      { parentId: 35, name: '在线用户', code: 'monitor:online', type: 1, method: '', path: '/monitor/online', component: '', icon: '', sort: 1, status: 1, remark: '在线用户监控' },
      { parentId: 35, name: '登录日志', code: 'monitor:loginlog', type: 1, method: '', path: '/monitor/logs/login', component: '', icon: '', sort: 2, status: 1, remark: '登录日志' },
      { parentId: 35, name: '操作日志', code: 'monitor:operlog', type: 1, method: '', path: '/monitor/logs/operation', component: '', icon: '', sort: 3, status: 1, remark: '操作日志' },
      { parentId: 35, name: '系统日志', code: 'monitor:syslog', type: 1, method: '', path: '/monitor/logs/system', component: '', icon: '', sort: 4, status: 1, remark: '系统日志' }
    ]);
    console.log('[seed] permissions 完成');
  }

  // regulation_categories 种子数据
  if (!db.prepare('SELECT 1 FROM regulation_categories LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO regulation_categories (name, sort, remark, createTime) VALUES (?, ?, ?, ?)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r.name, r.sort, r.remark, Date.now()); });
    t([
      { name: '安全生产', sort: 1, remark: '安全生产相关法律法规' },
      { name: '瓦斯防治', sort: 2, remark: '瓦斯防治相关规程' },
      { name: '顶板管理', sort: 3, remark: '顶板支护管理规定' },
      { name: '防治水',   sort: 4, remark: '矿井防治水相关规定' },
      { name: '通风管理', sort: 5, remark: '矿井通风管理规定' },
      { name: '机电管理', sort: 6, remark: '机电设备管理规定' },
      { name: '运输管理', sort: 7, remark: '矿山运输管理规定' },
      { name: '应急救援', sort: 8, remark: '应急救援相关规程' },
      { name: '事故预防', sort: 9, remark: '事故隐患排查治理' },
      { name: '职业健康', sort: 10, remark: '职业病防治相关规定' },
      { name: '其他',     sort: 11, remark: '其他法律法规' }
    ]);
    console.log('[seed] regulation_categories 完成');
  }

  // kb_categories 种子数据
  if (!db.prepare('SELECT 1 FROM kb_categories LIMIT 1').get()) {
    const ins = db.prepare('INSERT INTO kb_categories (type, name, sort, remark, createTime) VALUES (?, ?, ?, ?, ?)');
    const t = db.transaction(rows => { for (const r of rows) ins.run(r.type, r.name, r.sort, r.remark, Date.now()); });
    t([
      // 书籍分类
      { type: 'books', name: '专业技术', sort: 1, remark: '' },
      { type: 'books', name: '安全管理', sort: 2, remark: '' },
      { type: 'books', name: '操作规程', sort: 3, remark: '' },
      { type: 'books', name: '培训教材', sort: 4, remark: '' },
      { type: 'books', name: '法律法规', sort: 5, remark: '' },
      { type: 'books', name: '其他',     sort: 6, remark: '' },
      // 课件分类
      { type: 'courseware', name: '安全培训', sort: 1, remark: '' },
      { type: 'courseware', name: '技术培训', sort: 2, remark: '' },
      { type: 'courseware', name: '操作规程', sort: 3, remark: '' },
      { type: 'courseware', name: '应急演练', sort: 4, remark: '' },
      { type: 'courseware', name: '其他',     sort: 5, remark: '' },
      // 视频分类
      { type: 'videos', name: '安全教育', sort: 1, remark: '' },
      { type: 'videos', name: '操作示范', sort: 2, remark: '' },
      { type: 'videos', name: '应急演练', sort: 3, remark: '' },
      { type: 'videos', name: '事故案例', sort: 4, remark: '' },
      { type: 'videos', name: '其他',     sort: 5, remark: '' },
      // 音频分类
      { type: 'audios', name: '安全广播', sort: 1, remark: '' },
      { type: 'audios', name: '培训音频', sort: 2, remark: '' },
      { type: 'audios', name: '应急通知', sort: 3, remark: '' },
      { type: 'audios', name: '其他',     sort: 4, remark: '' },
    ]);
    console.log('[seed] kb_categories 完成');
  }

  // falv_regulations 种子数据
  if (!db.prepare('SELECT 1 FROM falv_regulations LIMIT 1').get()) {
    const ins = db.prepare(`
      INSERT INTO falv_regulations (title,category,level,docNumber,issueOrg,issueDate,effectDate,status,summary,content,dept_id,dept_name,createdBy,createTime,updateTime)
      VALUES (@title,@category,@level,@docNumber,@issueOrg,@issueDate,@effectDate,@status,@summary,@content,@dept_id,@dept_name,@createdBy,@createTime,@updateTime)
    `);
    const t = db.transaction(rows => { for (const r of rows) ins.run(r); });
    const now = Date.now();
    t([
      { title:'中华人民共和国矿山安全法', category:'安全生产', level:'国家级', docNumber:'主席令第65号', issueOrg:'全国人民代表大会常务委员会', issueDate:'2023-07-20', effectDate:'2023-07-20', status:1, summary:'规范矿山安全生产，保障从业人员生命安全', content:'第一章 总则\n第一条 为了保障矿山安全生产，防止矿山事故，保护从业人员生命安全和健康，促进矿业持续健康发展，制定本法。', dept_id:103, dept_name:'研发部门', createdBy:'admin', createTime:now, updateTime:now },
      { title:'煤矿安全规程', category:'安全生产', level:'部门规章', docNumber:'应急管理部令第8号', issueOrg:'应急管理部', issueDate:'2022-01-01', effectDate:'2022-04-01', status:1, summary:'规范煤矿安全生产操作规程，防止煤矿事故', content:'第一编 总则\n第一条 为了保障煤矿安全生产和从业人员的人身安全与健康，防止煤矿事故与职业病危害，根据《中华人民共和国矿山安全法》等法律法规制定本规程。', dept_id:103, dept_name:'研发部门', createdBy:'admin', createTime:now, updateTime:now },
      { title:'煤矿重大事故隐患判定标准', category:'事故预防', level:'部门规章', docNumber:'应急〔2021〕86号', issueOrg:'应急管理部', issueDate:'2021-10-14', effectDate:'2021-10-14', status:1, summary:'明确煤矿重大事故隐患的判定标准和处理程序', content:'一、适用范围\n本标准适用于全国煤矿（含露天煤矿）重大事故隐患的判定。', dept_id:104, dept_name:'市场部门', createdBy:'admin', createTime:now, updateTime:now },
      { title:'煤矿瓦斯防治管理办法', category:'瓦斯防治', level:'企业标准', docNumber:'KS-WS-2023-001', issueOrg:'生产安全部', issueDate:'2023-03-01', effectDate:'2023-04-01', status:1, summary:'规范瓦斯抽采、监测和防治工作流程', content:'第一章 总则\n本办法依据国家相关法规，结合矿井实际情况制定，适用于本矿所有生产区域的瓦斯防治工作。', dept_id:106, dept_name:'财务部门', createdBy:'common', createTime:now, updateTime:now },
      { title:'煤矿顶板管理规定', category:'顶板管理', level:'企业标准', docNumber:'KS-DB-2023-002', issueOrg:'生产安全部', issueDate:'2023-05-01', effectDate:'2023-06-01', status:1, summary:'规范煤矿顶板支护和管理，防止顶板事故', content:'第一章 总则\n为加强顶板管理，防止冒顶事故发生，依据煤矿安全规程和相关标准，结合本矿实际，制定本规定。', dept_id:103, dept_name:'研发部门', createdBy:'admin', createTime:now, updateTime:now },
      { title:'矿山救护规程', category:'应急救援', level:'国家标准', docNumber:'AQ 1008-2007', issueOrg:'国家安全生产监督管理总局', issueDate:'2007-08-01', effectDate:'2007-10-01', status:1, summary:'规定矿山救护队的建设、装备和救护操作规程', content:'1 范围\n本标准规定了矿山救护工作的基本要求、救护队的组建、培训、装备及救护指挥等内容。', dept_id:107, dept_name:'运维部门', createdBy:'admin', createTime:now, updateTime:now }
    ]);
    console.log('[seed] falv_regulations 完成');
  }

  // 修复知识库菜单的组件路径（从通用组件改为特定类型组件）
  try {
    const updates = [
      { id: 7051, component: 'views/knowledge/books-manage' },
      { id: 7052, component: 'views/knowledge/books-browse' },
      { id: 7061, component: 'views/knowledge/courseware-manage' },
      { id: 7062, component: 'views/knowledge/courseware-browse' },
      { id: 7071, component: 'views/knowledge/videos-manage' },
      { id: 7072, component: 'views/knowledge/videos-browse' },
      { id: 7081, component: 'views/knowledge/audios-manage' },
      { id: 7082, component: 'views/knowledge/audios-browse' }
    ];
    const updateStmt = db.prepare('UPDATE menus SET component = ? WHERE id = ?');
    for (const u of updates) {
      updateStmt.run(u.component, u.id);
    }
    console.log('[seed] 知识库菜单组件路径已修复');
  } catch (err) {
    console.log('[seed] 知识库菜单组件路径修复失败:', err.message);
  }

  console.log('[seed] 全部初始化完成');
}

// ─── 初始化 ───────────────────────────────────────────────────────────────────
createTables();
// 迁移：给 menus 表加 roles 列（已有数据库兼容）
try { db.prepare("ALTER TABLE menus ADD COLUMN roles TEXT DEFAULT ''").run(); } catch(e) {}
// 迁移：给 kb_books 表加 duration 列（已有数据库兼容）
try { db.prepare('ALTER TABLE kb_books ADD COLUMN duration INTEGER DEFAULT 0').run(); } catch(e) {}
// 迁移：给 kb_categories 表加 parentId 列（已有数据库兼容）
try { db.prepare('ALTER TABLE kb_categories ADD COLUMN parentId INTEGER DEFAULT 0').run(); } catch(e) {}
// 迁移：将 regulation_categories 数据迁移到 kb_categories（type='regulations'）
try {
  const migrated = db.prepare("SELECT 1 FROM kb_categories WHERE type = 'regulations' LIMIT 1").get();
  if (!migrated) {
    const regCats = db.prepare('SELECT * FROM regulation_categories ORDER BY sort ASC, id ASC').all();
    if (regCats.length) {
      const ins = db.prepare('INSERT OR IGNORE INTO kb_categories (type, name, sort, remark, parentId, createTime) VALUES (?, ?, ?, ?, ?, ?)');
      // 先插入一级分类，建立 id 映射
      const idMap = {};
      const roots = regCats.filter(r => !r.parentId || r.parentId === 0);
      const children = regCats.filter(r => r.parentId && r.parentId !== 0);
      for (const r of roots) {
        const result = ins.run('regulations', r.name, r.sort ?? 0, r.remark ?? '', 0, r.createTime ?? Date.now());
        idMap[r.id] = result.lastInsertRowid;
      }
      for (const r of children) {
        const newParentId = idMap[r.parentId] ?? 0;
        ins.run('regulations', r.name, r.sort ?? 0, r.remark ?? '', newParentId, r.createTime ?? Date.now());
      }
      console.log(`[migrate] regulation_categories -> kb_categories: ${regCats.length} 条已迁移`);
    }
  }
} catch(e) { console.warn('[migrate] 法规分类迁移失败:', e.message); }
seedData();

// ─── 自动迁移：知识库菜单（仅首次初始化，之后完全不干预用户操作） ──────────
try {
  // 静态路由顶级菜单（rank 1-27）
  const staticMenus = [
    { id: 1,  parentId: null, name: 'ChatAi',          title: 'chat-ai',      path: '/chatai',      component: '', icon: 'ri:chat-search-line',   rank: 1  },
    { id: 2,  parentId: null, name: 'VueFlow',         title: '流程图',       path: '/vue-flow',    component: '', icon: 'ri:mind-map',           rank: 2  },
    { id: 3,  parentId: null, name: 'Ganttastic',      title: '甘特图',       path: '/ganttastic',  component: '', icon: 'ep:calendar',           rank: 3  },
    { id: 4,  parentId: null, name: 'PureComponents',  title: '组件',         path: '/components',  component: '', icon: 'ep:menu',               rank: 4  },
    { id: 5,  parentId: null, name: 'PureAble',        title: '功能',         path: '/able',        component: '', icon: 'ri:ubuntu-fill',        rank: 5  },
    { id: 6,  parentId: null, name: 'PureTable',       title: '表格',         path: '/table',       component: '', icon: 'ri:table-line',         rank: 6  },
    { id: 7,  parentId: null, name: 'PureForm',        title: '表单',         path: '/form',        component: '', icon: 'ri:file-list-2-line',   rank: 7  },
    { id: 8,  parentId: null, name: 'PureList',        title: '列表',         path: '/list',        component: '', icon: 'ri:list-check',         rank: 8  },
    { id: 9,  parentId: null, name: 'PureResult',      title: '结果页',       path: '/result',      component: '', icon: 'ri:checkbox-circle-line',rank: 9  },
    { id: 10, parentId: null, name: 'PureError',       title: '异常页面',     path: '/error',       component: '', icon: 'ri:information-line',   rank: 10 },
    { id: 12, parentId: null, name: 'PureNested',      title: '多级菜单',     path: '/nested',      component: '', icon: 'ep:grid',               rank: 12 },
    { id: 18, parentId: null, name: 'PureCodemirror',  title: '代码编辑器',   path: '/codemirror',  component: '', icon: 'ri:code-s-slash-line',  rank: 18 },
    { id: 19, parentId: null, name: 'PureMarkdown',    title: 'Markdown',     path: '/markdown',    component: '', icon: 'ri:markdown-line',      rank: 19 },
    { id: 20, parentId: null, name: 'PureEditor',      title: '编辑器',       path: '/editor',      component: '', icon: 'ri:edit-2-line',        rank: 20 },
    { id: 21, parentId: null, name: 'PureFlowchart',   title: '流程图',       path: '/flow-chart',  component: '', icon: 'ri:git-branch-line',    rank: 21 },
    { id: 22, parentId: null, name: 'PureFormDesign',  title: '表单设计器',   path: '/form-design', component: '', icon: 'ri:drag-move-2-line',   rank: 22 },
    { id: 23, parentId: null, name: 'PureBoard',       title: '看板',         path: '/board',       component: '', icon: 'ri:artboard-line',      rank: 23 },
    { id: 24, parentId: null, name: 'PurePpt',         title: 'PPT',          path: '/ppt',         component: '', icon: 'ri:file-ppt-line',      rank: 24 },
    { id: 25, parentId: null, name: 'PureMind',        title: '思维导图',     path: '/mind-map',    component: '', icon: 'ri:mind-map',           rank: 25 },
    { id: 26, parentId: null, name: 'PureGuide',       title: '引导页',       path: '/guide',       component: '', icon: 'ri:bookmark-line',      rank: 26 },
    { id: 27, parentId: null, name: 'PureMenuoverflow',title: '菜单溢出',     path: '/menuoverflow',component: '', icon: 'ep:menu',               rank: 27 },
    { id: 17, parentId: null, name: 'About',           title: '关于',         path: '/about',       component: '', icon: 'ri:file-info-line',     rank: 17 },
  ];
  const ins = db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank,showLink) VALUES(?,?,?,?,?,?,?,?,1)`);
  const upd = db.prepare(`UPDATE menus SET title=?, icon=?, name=? WHERE id=? AND title LIKE 'menus.%'`);
  for (const m of staticMenus) {
    // 只在不存在时插入（用户删除后不再恢复）
    if (!db.prepare('SELECT 1 FROM menus WHERE id = ? LIMIT 1').get(m.id)) {
      ins.run(m.id, m.parentId, m.name, m.title, m.path, m.component, m.icon, m.rank);
    }
    upd.run(m.title, m.icon, m.name, m.id);
  }

  // 确保知识库顶级菜单存在（仅首次：知识库根菜单不存在时才初始化）
  if (!db.prepare('SELECT 1 FROM menus WHERE id = 700 LIMIT 1').get()) {
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(700,NULL,'KnowledgeBase','知识库','/knowledge','','ri:book-2-line',29)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(705,700,'KnowledgeBooks','书籍（PDF）','/knowledge/books','views/knowledge/books-browse','ri:file-pdf-2-line',20)`).run();
    db.prepare('DELETE FROM menus WHERE id IN (7051,7052,7061,7062,7071,7072,7081,7082)').run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(706,700,'KnowledgeCourseware','课件','/knowledge/courseware','views/knowledge/courseware-browse','ri:slideshow-2-line',30)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(707,700,'KnowledgeVideos','视频','/knowledge/videos','views/knowledge/videos-browse','ri:video-line',40)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(708,700,'KnowledgeAudios','音频','/knowledge/audios','views/knowledge/audios-browse','ri:headphone-line',50)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(709,700,'KnowledgeRegulations','法律法规','/knowledge/regulations','views/knowledge/regulations-list','ri:scales-line',60)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7091,709,'KnowledgeRegulationsManage','法规管理','/knowledge/regulations/manage','views/knowledge/regulations-manage','ri:file-text-line',10)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7092,600,'KnowledgeBooksManage','书籍管理','/knowledge/books/manage','views/knowledge/books-manage','ri:file-pdf-2-line',20)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7093,600,'KnowledgeCoursewareManage','课件管理','/knowledge/courseware/manage','views/knowledge/courseware-manage','ri:slideshow-2-line',30)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7094,600,'KnowledgeVideosManage','视频管理','/knowledge/videos/manage','views/knowledge/videos-manage','ri:video-line',40)`).run();
    db.prepare(`INSERT OR IGNORE INTO menus(id,parentId,name,title,path,component,icon,rank) VALUES(7095,600,'KnowledgeAudiosManage','音频管理','/knowledge/audios/manage','views/knowledge/audios-manage','ri:headphone-line',50)`).run();
    console.log('[migrate] 知识库菜单首次初始化完成');
  } else {
    console.log('[migrate] 知识库菜单已存在，跳过初始化');
  }
  // 删除旧的资源分类管理菜单（兼容清理，只执行一次无害）
  db.prepare('DELETE FROM menus WHERE id = 7096').run();
} catch(e) { console.warn('[migrate] 知识库菜单同步失败:', e.message); }

// ─── Express ─────────────────────────────────────────────────────────────────
const compression = require('compression');
const app = express();
app.use(compression()); // ⚡ Gzip 压缩，长文 JSON 传输提速
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

require('./api/logs.cjs')(app, db);
require('./api/login.cjs')(app, db);
require('./api/asyncRoutes.cjs')(app, db);
require('./api/list.cjs')(app, db);
require('./api/map.cjs')(app, db);
require('./api/mine.cjs')(app, db);
require('./api/system.cjs')(app, db);
require('./api/regulations.cjs')(app, db);
require('./api/category.cjs')(app, db);
require('./api/upload.cjs')(app, db);
require('./api/favorites.cjs')(app, db);
require('./api/permission.cjs')(app, db);
require('./api/ai.cjs')(app, db);
require('./api/kb-resources.cjs')(app, db);
require('./api/kb-categories.cjs')(app, db);
require('./api/convert.cjs')(app, db);
require('./api/watermark.cjs')(app, db);

app.get('/health', (_req, res) => {
  const info = db.prepare('SELECT sqlite_version() AS ver').get();
  res.json({ status: 'ok', sqlite: info.ver, db: DB_PATH, time: new Date().toISOString() });
});

// PDF.js viewer 静态托管
const pdfJsDir = path.join(__dirname, 'pdfjs');
if (fs.existsSync(pdfJsDir)) {
  app.use('/pdfjs', express.static(pdfJsDir));
  console.log('[falv] PDF.js viewer 已挂载：/pdfjs/web/viewer.html');
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[falv] SQLite 数据库：${DB_PATH}`);
  console.log(`[falv] Mock API 已启动：http://0.0.0.0:${PORT}`);
  console.log(`[falv] 局域网访问：http://192.168.50.183:${PORT}`);
});
