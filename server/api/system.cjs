'use strict';

module.exports = function registerSystemRoutes(app, db) {

  /* ── 用户管理 ── */
  app.post('/user', (req, res) => {
    try {
      const { username = '', status, phone, deptId, pageSize = 10, currentPage = 1 } = req.body || {};
      const conditions = [];
      const params = [];
      if (username) { conditions.push("username LIKE ?"); params.push(`%${username}%`); }
      if (status !== undefined && status !== '') { conditions.push('status = ?'); params.push(Number(status)); }
      if (phone) { conditions.push('phone = ?'); params.push(phone); }
      if (deptId) { conditions.push('dept_id = ?'); params.push(deptId); }
      const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM users ${where}`).get(...params).cnt;
      const offset = (currentPage - 1) * pageSize;
      const list = db.prepare(`SELECT id,username,nickname,avatar,phone,email,sex,status,roles,permissions,dept_id,dept_name,remark,createTime FROM users ${where} LIMIT ? OFFSET ?`).all(...params, pageSize, offset)
        .map(u => ({ ...u, roles: JSON.parse(u.roles), permissions: JSON.parse(u.permissions), dept: { id: u.dept_id, name: u.dept_name } }));
      res.json({ code: 0, message: '操作成功', data: { list, total, pageSize, currentPage } });
    } catch (err) { console.error('[user]', err.message); res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  app.post('/user/add', (req, res) => {
    try {
      const { username, password = '123456', nickname = '', phone = '', email = '', sex = 0, status = 1, remark = '', parentId = 0 } = req.body || {};
      if (!username) return res.json({ code: 10001, message: '用户名不能为空', data: {} });
      const exists = db.prepare('SELECT id FROM users WHERE username=?').get(username);
      if (exists) return res.json({ code: 10002, message: '用户名已存在', data: {} });
      const dept = parentId ? db.prepare('SELECT id,name FROM depts WHERE id=?').get(parentId) : null;
      const now = Date.now();
      const result = db.prepare(`INSERT INTO users (username,password,nickname,phone,email,sex,status,roles,permissions,dept_id,dept_name,remark,createTime) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(username, password, nickname, phone, email, sex, status, '[]', '[]', dept?.id ?? null, dept?.name ?? '', remark, now);

      // 记录操作日志
      if (req.app.locals.logUtils) {
        req.app.locals.logUtils.recordOperationLog('admin', '用户管理', `新增用户：${username}`, 1, req);
      }

      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/user/update', (req, res) => {
    try {
      const { id, nickname, phone, email, sex, status, remark, parentId } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      const dept = parentId ? db.prepare('SELECT id,name FROM depts WHERE id=?').get(parentId) : null;
      db.prepare(`UPDATE users SET nickname=?,phone=?,email=?,sex=?,status=?,remark=?,dept_id=?,dept_name=? WHERE id=?`)
        .run(nickname, phone, email, sex, status, remark, dept?.id ?? null, dept?.name ?? '', id);

      // 记录操作日志
      if (req.app.locals.logUtils) {
        req.app.locals.logUtils.recordOperationLog('admin', '用户管理', `修改用户信息：ID=${id}`, 1, req);
      }

      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/user/delete', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      const user = db.prepare('SELECT username FROM users WHERE id=?').get(id);
      db.prepare('DELETE FROM users WHERE id=?').run(id);

      // 记录操作日志
      if (req.app.locals.logUtils && user) {
        req.app.locals.logUtils.recordOperationLog('admin', '用户管理', `删除用户：${user.username}`, 1, req);
      }

      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/user/status', (req, res) => {
    try {
      const { id, status } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      db.prepare('UPDATE users SET status=? WHERE id=?').run(Number(status), id);
      res.json({ code: 0, message: '状态更新成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/user/reset-password', (req, res) => {
    try {
      const { id, newPwd } = req.body || {};
      if (!id || !newPwd) return res.json({ code: 10001, message: '参数不完整', data: {} });
      db.prepare('UPDATE users SET password=? WHERE id=?').run(newPwd, id);
      res.json({ code: 0, message: '密码重置成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/user/assign-role', (req, res) => {
    try {
      const { userId, roleIds } = req.body || {};
      if (!userId) return res.json({ code: 10001, message: 'userId不能为空', data: {} });
      const roleCodes = roleIds && roleIds.length
        ? db.prepare(`SELECT code FROM roles WHERE id IN (${roleIds.map(() => '?').join(',')})`).all(...roleIds).map(r => r.code)
        : [];
      db.prepare('UPDATE users SET roles=? WHERE id=?').run(JSON.stringify(roleCodes), userId);
      res.json({ code: 0, message: '角色分配成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.get('/list-all-role', (_req, res) => {
    try {
      const data = db.prepare('SELECT id, name FROM roles').all();
      res.json({ code: 0, message: '操作成功', data });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: [] }); }
  });

  app.post('/list-role-ids', (req, res) => {
    try {
      const { userId } = req.body || {};
      if (!userId) return res.json({ code: 10001, message: '请求参数缺失', data: [] });
      const user = db.prepare('SELECT roles FROM users WHERE id = ?').get(Number(userId));
      if (!user) return res.json({ code: 10002, message: '用户不存在', data: [] });
      const roleCodes = JSON.parse(user.roles);
      const placeholders = roleCodes.map(() => '?').join(',');
      const data = db.prepare(`SELECT id FROM roles WHERE code IN (${placeholders})`).all(...roleCodes).map(r => r.id);
      res.json({ code: 0, message: '操作成功', data });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: [] }); }
  });

  /* ── 角色管理 ── */
  app.post('/role', (req, res) => {
    try {
      const { name = '', status, code, pageSize = 10, currentPage = 1 } = req.body || {};
      const conditions = [];
      const params = [];
      if (name) { conditions.push("name LIKE ?"); params.push(`%${name}%`); }
      if (status !== undefined && status !== '') { conditions.push('status = ?'); params.push(Number(status)); }
      if (code) { conditions.push('code = ?'); params.push(code); }
      const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM roles ${where}`).get(...params).cnt;
      const offset = (currentPage - 1) * pageSize;
      const list = db.prepare(`SELECT * FROM roles ${where} LIMIT ? OFFSET ?`).all(...params, pageSize, offset)
        .map(r => ({ ...r, menuIds: JSON.parse(r.menuIds) }));
      res.json({ code: 0, message: '操作成功', data: { list, total, pageSize, currentPage } });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  app.post('/role/add', (req, res) => {
    try {
      const { name, code, status = 1, remark = '' } = req.body || {};
      if (!name || !code) return res.json({ code: 10001, message: '角色名称和标识不能为空', data: {} });
      const exists = db.prepare('SELECT id FROM roles WHERE code=?').get(code);
      if (exists) return res.json({ code: 10002, message: '角色标识已存在', data: {} });
      const result = db.prepare(`INSERT INTO roles (name,code,status,remark,menuIds,createTime) VALUES (?,?,?,?,?,?)`)
        .run(name, code, status, remark, '[]', Date.now());

      // 记录操作日志
      if (req.app.locals.logUtils) {
        req.app.locals.logUtils.recordOperationLog('admin', '角色管理', `新增角色：${name}`, 1, req);
      }

      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/role/update', (req, res) => {
    try {
      const { id, name, code, status, remark } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      db.prepare(`UPDATE roles SET name=?,code=?,status=?,remark=? WHERE id=?`).run(name, code, status, remark, id);
      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/role/delete', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      const role = db.prepare('SELECT name FROM roles WHERE id=?').get(id);
      db.prepare('DELETE FROM roles WHERE id=?').run(id);

      // 记录操作日志
      if (req.app.locals.logUtils && role) {
        req.app.locals.logUtils.recordOperationLog('admin', '角色管理', `删除角色：${role.name}`, 1, req);
      }

      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/role/status', (req, res) => {
    try {
      const { id, status } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      db.prepare('UPDATE roles SET status=? WHERE id=?').run(Number(status), id);
      res.json({ code: 0, message: '状态更新成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/role/save-menu', (req, res) => {
    try {
      const { id, menuIds } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      db.prepare('UPDATE roles SET menuIds=? WHERE id=?').run(JSON.stringify(menuIds || []), id);
      res.json({ code: 0, message: '菜单权限保存成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/role', (req, res) => {
    try {
      const { name = '', status, code, pageSize = 10, currentPage = 1 } = req.body || {};
      const conditions = [];
      const params = [];
      if (name) { conditions.push("name LIKE ?"); params.push(`%${name}%`); }
      if (status !== undefined && status !== '') { conditions.push('status = ?'); params.push(Number(status)); }
      if (code) { conditions.push('code = ?'); params.push(code); }
      const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM roles ${where}`).get(...params).cnt;
      const offset = (currentPage - 1) * pageSize;
      const list = db.prepare(`SELECT * FROM roles ${where} LIMIT ? OFFSET ?`).all(...params, pageSize, offset)
        .map(r => ({ ...r, menuIds: JSON.parse(r.menuIds) }));
      res.json({ code: 0, message: '操作成功', data: { list, total, pageSize, currentPage } });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  app.post('/role-menu', (_req, res) => {
    try {
      const data = db.prepare('SELECT parentId, id, menuType, title FROM menus ORDER BY id').all();
      res.json({ code: 0, message: '操作成功', data });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: [] }); }
  });

  app.post('/role-menu-ids', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: '请求参数缺失', data: [] });
      const role = db.prepare('SELECT menuIds FROM roles WHERE id = ?').get(Number(id));
      if (!role) return res.json({ code: 10002, message: '角色不存在', data: [] });
      res.json({ code: 0, message: '操作成功', data: JSON.parse(role.menuIds) });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: [] }); }
  });

  /* ── 菜单管理 ── */
  app.post('/menu', (_req, res) => {
    try {
      const data = db.prepare('SELECT * FROM menus ORDER BY id').all().map(m => ({
        ...m,
        frameLoading: m.frameLoading === 1, keepAlive: m.keepAlive === 1,
        hiddenTag: m.hiddenTag === 1, fixedTag: m.fixedTag === 1,
        showLink: m.showLink === 1, showParent: m.showParent === 1
      }));
      res.json({ code: 0, message: '操作成功', data });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: [] }); }
  });

  app.post('/menu/add', (req, res) => {
    try {
      const { parentId = 0, menuType, title, name = '', path = '', component = '', rank = 0,
        redirect = '', icon = '', extraIcon = '', enterTransition = '', leaveTransition = '',
        activePath = '', auths = '', frameSrc = '', frameLoading = 1, keepAlive = 0,
        hiddenTag = 0, fixedTag = 0, showLink = 1, showParent = 0 } = req.body || {};
      if (!title) return res.json({ code: 10001, message: '菜单标题不能为空', data: {} });
      const result = db.prepare(`INSERT INTO menus (parentId,menuType,title,name,path,component,rank,redirect,icon,extraIcon,enterTransition,leaveTransition,activePath,auths,frameSrc,frameLoading,keepAlive,hiddenTag,fixedTag,showLink,showParent) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(parentId, menuType, title, name, path, component, rank, redirect, icon, extraIcon, enterTransition, leaveTransition, activePath, auths, frameSrc, frameLoading?1:0, keepAlive?1:0, hiddenTag?1:0, fixedTag?1:0, showLink?1:0, showParent?1:0);
      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/menu/update', (req, res) => {
    try {
      const { id, parentId, menuType, title, name, path, component, rank, redirect, icon, extraIcon,
        enterTransition, leaveTransition, activePath, auths, frameSrc, frameLoading, keepAlive,
        hiddenTag, fixedTag, showLink, showParent } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      console.log(`[menu/update] id=${id} path=${path} showLink=${showLink}(${typeof showLink})`);
      const result = db.prepare(`UPDATE menus SET parentId=?,menuType=?,title=?,name=?,path=?,component=?,rank=?,redirect=?,icon=?,extraIcon=?,enterTransition=?,leaveTransition=?,activePath=?,auths=?,frameSrc=?,frameLoading=?,keepAlive=?,hiddenTag=?,fixedTag=?,showLink=?,showParent=? WHERE id=?`)
        .run(parentId, menuType, title, name, path, component, rank, redirect, icon, extraIcon, enterTransition, leaveTransition, activePath, auths, frameSrc, frameLoading?1:0, keepAlive?1:0, hiddenTag?1:0, fixedTag?1:0, showLink?1:0, showParent?1:0, id);
      console.log(`[menu/update] changes=${result.changes}`);
      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/menu/delete', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      const children = db.prepare('SELECT id FROM menus WHERE parentId=?').all(id);
      if (children.length) return res.json({ code: 10002, message: '请先删除子菜单', data: {} });
      db.prepare('DELETE FROM menus WHERE id=?').run(id);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 菜单管理（查询） ── */
  /* ── 部门管理 ── */
  app.post('/dept', (_req, res) => {
    try {
      const data = db.prepare('SELECT * FROM depts ORDER BY sort').all();
      res.json({ code: 0, message: '操作成功', data });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: [] }); }
  });

  app.post('/dept/add', (req, res) => {
    try {
      const { parentId = 0, name, principal = '', phone = '', email = '', sort = 0, status = 1, remark = '' } = req.body || {};
      if (!name) return res.json({ code: 10001, message: '部门名称不能为空', data: {} });
      const now = Date.now();
      const result = db.prepare(`INSERT INTO depts (parentId,name,principal,phone,email,sort,status,remark,createTime) VALUES (?,?,?,?,?,?,?,?,?)`).run(parentId, name, principal, phone, email, sort, status, remark, now);
      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/dept/update', (req, res) => {
    try {
      const { id, parentId, name, principal, phone, email, sort, status, remark } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      db.prepare(`UPDATE depts SET parentId=?,name=?,principal=?,phone=?,email=?,sort=?,status=?,remark=? WHERE id=?`).run(parentId, name, principal, phone, email, sort, status, remark, id);
      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/dept/delete', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      const children = db.prepare('SELECT id FROM depts WHERE parentId=?').all(id);
      if (children.length) return res.json({ code: 10002, message: '请先删除子部门', data: {} });
      db.prepare('DELETE FROM depts WHERE id=?').run(id);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 在线用户 ── */
  app.post('/online-logs', (req, res) => {
    try {
      const { username = '', pageSize = 10, currentPage = 1 } = req.body || {};
      const where = username ? "WHERE username LIKE ?" : '';
      const params = username ? [`%${username}%`] : [];
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM online_logs ${where}`).get(...params).cnt;
      const list = db.prepare(`SELECT * FROM online_logs ${where} LIMIT ? OFFSET ?`).all(...params, pageSize, (currentPage - 1) * pageSize);
      res.json({ code: 0, message: '操作成功', data: { list, total, pageSize, currentPage } });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  app.post('/online-logs/delete', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      db.prepare('DELETE FROM online_logs WHERE id=?').run(id);
      res.json({ code: 0, message: '强制下线成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/online-logs/clear', (_req, res) => {
    try {
      db.prepare('DELETE FROM online_logs').run();
      res.json({ code: 0, message: '清空成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 登录日志 ── */
  app.post('/login-logs', (req, res) => {
    try {
      const { username = '', status, pageSize = 10, currentPage = 1 } = req.body || {};
      const conditions = [];
      const params = [];
      if (username) { conditions.push("username LIKE ?"); params.push(`%${username}%`); }
      if (status !== undefined && status !== '') { conditions.push('status = ?'); params.push(Number(status)); }
      const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM login_logs ${where}`).get(...params).cnt;
      const list = db.prepare(`SELECT * FROM login_logs ${where} LIMIT ? OFFSET ?`).all(...params, pageSize, (currentPage - 1) * pageSize);
      res.json({ code: 0, message: '操作成功', data: { list, total, pageSize, currentPage } });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  app.post('/login-logs/delete', (req, res) => {
    try {
      const { ids } = req.body || {};
      if (!ids || !ids.length) return res.json({ code: 10001, message: 'ids不能为空', data: {} });
      const placeholders = ids.map(() => '?').join(',');
      db.prepare(`DELETE FROM login_logs WHERE id IN (${placeholders})`).run(...ids);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/login-logs/clear', (_req, res) => {
    try {
      db.prepare('DELETE FROM login_logs').run();
      res.json({ code: 0, message: '清空成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 操作日志 ── */
  app.post('/operation-logs', (req, res) => {
    try {
      const { module: mod = '', status, pageSize = 10, currentPage = 1 } = req.body || {};
      const conditions = [];
      const params = [];
      if (mod) { conditions.push("module LIKE ?"); params.push(`%${mod}%`); }
      if (status !== undefined && status !== '') { conditions.push('status = ?'); params.push(Number(status)); }
      const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM operation_logs ${where}`).get(...params).cnt;
      const list = db.prepare(`SELECT * FROM operation_logs ${where} LIMIT ? OFFSET ?`).all(...params, pageSize, (currentPage - 1) * pageSize);
      res.json({ code: 0, message: '操作成功', data: { list, total, pageSize, currentPage } });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  app.post('/operation-logs/delete', (req, res) => {
    try {
      const { ids } = req.body || {};
      if (!ids || !ids.length) return res.json({ code: 10001, message: 'ids不能为空', data: {} });
      const placeholders = ids.map(() => '?').join(',');
      db.prepare(`DELETE FROM operation_logs WHERE id IN (${placeholders})`).run(...ids);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/operation-logs/clear', (_req, res) => {
    try {
      db.prepare('DELETE FROM operation_logs').run();
      res.json({ code: 0, message: '清空成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 系统日志 ── */
  app.post('/system-logs', (req, res) => {
    try {
      const { module: mod = '', pageSize = 10, currentPage = 1 } = req.body || {};
      const where = mod ? "WHERE module LIKE ?" : '';
      const params = mod ? [`%${mod}%`] : [];
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM system_logs ${where}`).get(...params).cnt;
      const list = db.prepare(`SELECT * FROM system_logs ${where} LIMIT ? OFFSET ?`).all(...params, pageSize, (currentPage - 1) * pageSize);
      res.json({ code: 0, message: '操作成功', data: { list, total, pageSize, currentPage } });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  app.post('/system-logs/delete', (req, res) => {
    try {
      const { ids } = req.body || {};
      if (!ids || !ids.length) return res.json({ code: 10001, message: 'ids不能为空', data: {} });
      const placeholders = ids.map(() => '?').join(',');
      db.prepare(`DELETE FROM system_logs WHERE id IN (${placeholders})`).run(...ids);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/system-logs/clear', (_req, res) => {
    try {
      db.prepare('DELETE FROM system_logs').run();
      res.json({ code: 0, message: '清空成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  app.post('/system-logs-detail', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: '请求参数缺失', data: {} });
      const doc = db.prepare('SELECT * FROM system_logs WHERE id = ?').get(Number(id));
      if (!doc) return res.json({ code: 10002, message: '日志不存在', data: {} });
      res.json({ code: 0, message: '操作成功', data: doc });
    } catch (err) { res.status(500).json({ code: 500, message: '服务器内部错误', data: {} }); }
  });

  /* ── GET /menu/rank-map ─ 返回所有菜单 path -> rank 的映射 ── */
  app.get('/menu/rank-map', (_req, res) => {
    try {
      const rows = db.prepare("SELECT path, rank FROM menus WHERE path != ''").all();
      const map = {};
      rows.forEach(r => { if (r.rank !== null && r.rank !== undefined) map[r.path] = r.rank; });
      res.json({ code: 0, message: '操作成功', data: map });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 菜单管理 POST /menu ── */
  app.post('/menu', (req, res) => {
    try {
      const { title = '' } = req.body || {};
      let rows = db.prepare(`SELECT id, parentId, menuType, title, name, path, component, rank,
        icon, extraIcon, showLink, showParent, keepAlive, hiddenTag, fixedTag,
        frameSrc, auths, redirect, roles FROM menus ORDER BY rank ASC, id ASC`).all();
      if (title) rows = rows.filter(r => r.title && r.title.includes(title));
      // 构建树
      function buildTree(list) {
        const map = {};
        list.forEach(r => { map[r.id] = { ...r, children: [] }; });
        const roots = [];
        list.forEach(r => {
          if (r.parentId && map[r.parentId]) map[r.parentId].children.push(map[r.id]);
          else roots.push(map[r.id]);
        });
        function clean(nodes) {
          nodes.forEach(n => { if (!n.children.length) delete n.children; else clean(n.children); });
        }
        clean(roots);
        return roots;
      }
      res.json({ code: 0, message: '操作成功', data: buildTree(rows) });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: [] }); }
  });

  /* ── 新增菜单 POST /menu/add ── */
  app.post('/menu/add', (req, res) => {
    try {
      const { parentId=0, menuType=0, title, name, path, component='', rank=99,
        icon='', showLink=1, showParent=0, keepAlive=0, hiddenTag=0, fixedTag=0,
        frameSrc='', auths='', redirect='', roles='' } = req.body || {};
      if (!title) return res.json({ code: 10001, message: '菜单标题不能为空', data: {} });
      const r = db.prepare(`INSERT INTO menus (parentId,menuType,title,name,path,component,rank,
        icon,showLink,showParent,keepAlive,hiddenTag,fixedTag,frameSrc,auths,redirect,roles)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(parentId||0,menuType,title,name||'',path||'',component,rank,
          icon,showLink,showParent,keepAlive,hiddenTag,fixedTag,frameSrc,auths,redirect,roles);
      res.json({ code: 0, message: '新增成功', data: { id: r.lastInsertRowid } });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 修改菜单 POST /menu/update ── */
  app.post('/menu/update', (req, res) => {
    try {
      const { id, ...rest } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      const allowed = ['parentId','menuType','title','name','path','component','rank',
        'icon','showLink','showParent','keepAlive','hiddenTag','fixedTag','frameSrc','auths','redirect','roles'];
      const sets = []; const params = [];
      allowed.forEach(f => { if (rest[f] !== undefined) { sets.push(`${f}=?`); params.push(rest[f]); } });
      if (!sets.length) return res.json({ code: 10001, message: '没有可更新的字段', data: {} });
      params.push(id);
      db.prepare(`UPDATE menus SET ${sets.join(',')} WHERE id=?`).run(...params);
      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });

  /* ── 删除菜单 POST /menu/delete ── */
  app.post('/menu/delete', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) return res.json({ code: 10001, message: 'id不能为空', data: {} });
      db.prepare('DELETE FROM menus WHERE id=? OR parentId=?').run(Number(id), Number(id));
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) { res.status(500).json({ code: 500, message: err.message, data: {} }); }
  });
};
