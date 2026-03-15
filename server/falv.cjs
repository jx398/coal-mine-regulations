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
      showParent      INTEGER DEFAULT 0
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

  console.log('[seed] 全部初始化完成');
}

// ─── 初始化 ───────────────────────────────────────────────────────────────────
createTables();
seedData();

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
require('./api/watermark.cjs')(app, db);

app.get('/health', (_req, res) => {
  const info = db.prepare('SELECT sqlite_version() AS ver').get();
  res.json({ status: 'ok', sqlite: info.ver, db: DB_PATH, time: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`[falv] SQLite 数据库：${DB_PATH}`);
  console.log(`[falv] Mock API 已启动：http://localhost:${PORT}`);
});
