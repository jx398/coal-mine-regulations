'use strict';

/**
 * 权限管理模块
 * 包括：权限列表、按钮权限、数据权限、API权限等
 */

module.exports = function registerPermissionRoutes(app, db) {

  // ========== 权限管理 ==========

  /**
   * 查询权限列表（支持分页和筛选）
   * POST /permission
   */
  app.post('/permission', (req, res) => {
    try {
      const {
        name = '',
        code = '',
        type,
        status,
        pageSize = 10,
        currentPage = 1
      } = req.body || {};

      const conditions = [];
      const params = [];

      if (name) {
        conditions.push("name LIKE ?");
        params.push(`%${name}%`);
      }
      if (code) {
        conditions.push("code LIKE ?");
        params.push(`%${code}%`);
      }
      if (type !== undefined && type !== '') {
        conditions.push('type = ?');
        params.push(Number(type));
      }
      if (status !== undefined && status !== '') {
        conditions.push('status = ?');
        params.push(Number(status));
      }

      const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM permissions ${where}`).get(...params).cnt;
      const offset = (currentPage - 1) * pageSize;

      const list = db.prepare(`
        SELECT * FROM permissions ${where}
        ORDER BY sort ASC, id ASC
        LIMIT ? OFFSET ?
      `).all(...params, pageSize, offset);

      res.json({
        code: 0,
        message: '操作成功',
        data: { list, total, pageSize, currentPage }
      });
    } catch (err) {
      console.error('[permission]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 获取所有权限（树形结构）
   * GET /permission/tree
   */
  app.get('/permission/tree', (_req, res) => {
    try {
      const permissions = db.prepare('SELECT * FROM permissions ORDER BY sort ASC, id ASC').all();

      // 构建树形结构
      const tree = buildTree(permissions, 0);

      res.json({ code: 0, message: '操作成功', data: tree });
    } catch (err) {
      console.error('[permission/tree]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 获取所有权限（扁平列表）
   * GET /permission/list-all
   */
  app.get('/permission/list-all', (_req, res) => {
    try {
      const list = db.prepare('SELECT * FROM permissions ORDER BY sort ASC, id ASC').all();
      res.json({ code: 0, message: '操作成功', data: list });
    } catch (err) {
      console.error('[permission/list-all]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 新增权限
   * POST /permission/add
   */
  app.post('/permission/add', (req, res) => {
    try {
      const {
        parentId = 0,
        name,
        code,
        type = 1,
        method = '',
        path = '',
        component = '',
        icon = '',
        sort = 0,
        status = 1,
        remark = ''
      } = req.body || {};

      if (!name) {
        return res.json({ code: 10001, message: '权限名称不能为空', data: {} });
      }
      if (!code) {
        return res.json({ code: 10001, message: '权限编码不能为空', data: {} });
      }

      // 检查编码是否已存在
      const exists = db.prepare('SELECT id FROM permissions WHERE code = ?').get(code);
      if (exists) {
        return res.json({ code: 10002, message: '权限编码已存在', data: {} });
      }

      const now = Date.now();
      const result = db.prepare(`
        INSERT INTO permissions (
          parentId, name, code, type, method, path, component,
          icon, sort, status, remark, createTime, updateTime
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        parentId, name, code, type, method, path, component,
        icon, sort, status, remark, now, now
      );

      // 记录操作日志
      if (req.app.locals.logUtils) {
        const currentUser = getCurrentUser(req, db);
        req.app.locals.logUtils.recordOperationLog(
          currentUser?.username || 'admin',
          '权限管理',
          `新增权限：${name}`,
          1,
          req
        );
      }

      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) {
      console.error('[permission/add]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 修改权限
   * POST /permission/update
   */
  app.post('/permission/update', (req, res) => {
    try {
      const {
        id,
        parentId,
        name,
        code,
        type,
        method,
        path,
        component,
        icon,
        sort,
        status,
        remark
      } = req.body || {};

      if (!id) {
        return res.json({ code: 10001, message: 'id不能为空', data: {} });
      }

      // 检查编码是否与其他权限冲突
      if (code) {
        const exists = db.prepare('SELECT id FROM permissions WHERE code = ? AND id != ?').get(code, id);
        if (exists) {
          return res.json({ code: 10002, message: '权限编码已存在', data: {} });
        }
      }

      const now = Date.now();
      db.prepare(`
        UPDATE permissions SET
          parentId = ?, name = ?, code = ?, type = ?, method = ?,
          path = ?, component = ?, icon = ?, sort = ?, status = ?,
          remark = ?, updateTime = ?
        WHERE id = ?
      `).run(
        parentId, name, code, type, method, path, component,
        icon, sort, status, remark, now, id
      );

      // 记录操作日志
      if (req.app.locals.logUtils) {
        const currentUser = getCurrentUser(req, db);
        req.app.locals.logUtils.recordOperationLog(
          currentUser?.username || 'admin',
          '权限管理',
          `修改权限：${name}`,
          1,
          req
        );
      }

      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) {
      console.error('[permission/update]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 删除权限
   * POST /permission/delete
   */
  app.post('/permission/delete', (req, res) => {
    try {
      const { id } = req.body || {};
      if (!id) {
        return res.json({ code: 10001, message: 'id不能为空', data: {} });
      }

      // 检查是否有子权限
      const children = db.prepare('SELECT COUNT(*) AS cnt FROM permissions WHERE parentId = ?').get(id);
      if (children.cnt > 0) {
        return res.json({ code: 10003, message: '该权限下有子权限，无法删除', data: {} });
      }

      const permission = db.prepare('SELECT name FROM permissions WHERE id = ?').get(id);
      db.prepare('DELETE FROM permissions WHERE id = ?').run(id);

      // 记录操作日志
      if (req.app.locals.logUtils && permission) {
        const currentUser = getCurrentUser(req, db);
        req.app.locals.logUtils.recordOperationLog(
          currentUser?.username || 'admin',
          '权限管理',
          `删除权限：${permission.name}`,
          1,
          req
        );
      }

      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) {
      console.error('[permission/delete]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 批量删除权限
   * POST /permission/batch-delete
   */
  app.post('/permission/batch-delete', (req, res) => {
    try {
      const { ids } = req.body || {};
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.json({ code: 10001, message: 'ids不能为空', data: {} });
      }

      // 检查是否有子权限
      const placeholders = ids.map(() => '?').join(',');
      const children = db.prepare(
        `SELECT COUNT(*) AS cnt FROM permissions WHERE parentId IN (${placeholders})`
      ).get(...ids);

      if (children.cnt > 0) {
        return res.json({ code: 10003, message: '选中的权限中有子权限，无法删除', data: {} });
      }

      db.prepare(`DELETE FROM permissions WHERE id IN (${placeholders})`).run(...ids);

      // 记录操作日志
      if (req.app.locals.logUtils) {
        const currentUser = getCurrentUser(req, db);
        req.app.locals.logUtils.recordOperationLog(
          currentUser?.username || 'admin',
          '权限管理',
          `批量删除权限：${ids.length}个`,
          1,
          req
        );
      }

      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) {
      console.error('[permission/batch-delete]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  // ========== 角色权限关联 ==========

  /**
   * 获取角色的权限列表
   * POST /role-permissions
   */
  app.post('/role-permissions', (req, res) => {
    try {
      const { roleId } = req.body || {};
      if (!roleId) {
        return res.json({ code: 10001, message: 'roleId不能为空', data: {} });
      }

      const role = db.prepare('SELECT permissionIds FROM roles WHERE id = ?').get(roleId);
      if (!role) {
        return res.json({ code: 10002, message: '角色不存在', data: {} });
      }

      const permissionIds = JSON.parse(role.permissionIds || '[]');
      res.json({ code: 0, message: '操作成功', data: permissionIds });
    } catch (err) {
      console.error('[role-permissions]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 为角色分配权限
   * POST /role/assign-permissions
   */
  app.post('/role/assign-permissions', (req, res) => {
    try {
      const { roleId, permissionIds } = req.body || {};
      if (!roleId) {
        return res.json({ code: 10001, message: 'roleId不能为空', data: {} });
      }

      const ids = Array.isArray(permissionIds) ? permissionIds : [];
      const now = Date.now();

      db.prepare('UPDATE roles SET permissionIds = ?, updateTime = ? WHERE id = ?')
        .run(JSON.stringify(ids), now, roleId);

      // 记录操作日志
      if (req.app.locals.logUtils) {
        const currentUser = getCurrentUser(req, db);
        req.app.locals.logUtils.recordOperationLog(
          currentUser?.username || 'admin',
          '权限管理',
          `为角色分配权限：${ids.length}个`,
          1,
          req
        );
      }

      res.json({ code: 0, message: '分配成功', data: {} });
    } catch (err) {
      console.error('[role/assign-permissions]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 获取用户的所有权限（通过角色）
   * POST /user-permissions
   */
  app.post('/user-permissions', (req, res) => {
    try {
      const { userId } = req.body || {};
      if (!userId) {
        return res.json({ code: 10001, message: 'userId不能为空', data: {} });
      }

      const user = db.prepare('SELECT roles FROM users WHERE id = ?').get(userId);
      if (!user) {
        return res.json({ code: 10002, message: '用户不存在', data: {} });
      }

      const roleCodes = JSON.parse(user.roles || '[]');
      if (roleCodes.length === 0) {
        return res.json({ code: 0, message: '操作成功', data: [] });
      }

      // 获取用户所有角色的权限
      const placeholders = roleCodes.map(() => '?').join(',');
      const roles = db.prepare(
        `SELECT permissionIds FROM roles WHERE code IN (${placeholders}) AND status = 1`
      ).all(...roleCodes);

      // 合并所有权限ID
      const allPermissionIds = new Set();
      roles.forEach(role => {
        const ids = JSON.parse(role.permissionIds || '[]');
        ids.forEach(id => allPermissionIds.add(id));
      });

      // 获取权限详情
      if (allPermissionIds.size === 0) {
        return res.json({ code: 0, message: '操作成功', data: [] });
      }

      const permissionIdsArray = Array.from(allPermissionIds);
      const permPlaceholders = permissionIdsArray.map(() => '?').join(',');
      const permissions = db.prepare(
        `SELECT * FROM permissions WHERE id IN (${permPlaceholders}) AND status = 1 ORDER BY sort ASC`
      ).all(...permissionIdsArray);

      res.json({ code: 0, message: '操作成功', data: permissions });
    } catch (err) {
      console.error('[user-permissions]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 检查用户是否有某个权限
   * POST /check-permission
   */
  app.post('/check-permission', (req, res) => {
    try {
      const { permissionCode } = req.body || {};
      const currentUser = getCurrentUser(req, db);

      if (!currentUser) {
        return res.json({ code: 401, message: '未授权', data: { hasPermission: false } });
      }

      // 超级管理员拥有所有权限
      const roles = JSON.parse(currentUser.roles || '[]');
      if (roles.includes('admin')) {
        return res.json({ code: 0, message: '操作成功', data: { hasPermission: true } });
      }

      // 检查用户权限
      const hasPermission = checkUserPermission(db, currentUser.id, permissionCode);
      res.json({ code: 0, message: '操作成功', data: { hasPermission } });
    } catch (err) {
      console.error('[check-permission]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  // ========== 工具函数 ==========

  /**
   * 构建树形结构
   */
  function buildTree(items, parentId) {
    const tree = [];
    items.forEach(item => {
      if (item.parentId === parentId) {
        const children = buildTree(items, item.id);
        if (children.length > 0) {
          item.children = children;
        }
        tree.push(item);
      }
    });
    return tree;
  }

  /**
   * 获取当前登录用户
   */
  function getCurrentUser(req, db) {
    const token = (req.headers.authorization || '').replace('Bearer ', '').trim();
    if (!token) return null;
    const user = db.prepare('SELECT * FROM users WHERE accessToken = ?').get(token);
    return user;
  }

  /**
   * 检查用户是否有某个权限
   */
  function checkUserPermission(db, userId, permissionCode) {
    const user = db.prepare('SELECT roles FROM users WHERE id = ?').get(userId);
    if (!user) return false;

    const roleCodes = JSON.parse(user.roles || '[]');
    if (roleCodes.length === 0) return false;

    // 获取用户所有角色的权限
    const placeholders = roleCodes.map(() => '?').join(',');
    const roles = db.prepare(
      `SELECT permissionIds FROM roles WHERE code IN (${placeholders}) AND status = 1`
    ).all(...roleCodes);

    // 合并所有权限ID
    const allPermissionIds = new Set();
    roles.forEach(role => {
      const ids = JSON.parse(role.permissionIds || '[]');
      ids.forEach(id => allPermissionIds.add(id));
    });

    if (allPermissionIds.size === 0) return false;

    // 检查是否有该权限
    const permissionIdsArray = Array.from(allPermissionIds);
    const permPlaceholders = permissionIdsArray.map(() => '?').join(',');
    const permission = db.prepare(
      `SELECT id FROM permissions WHERE id IN (${permPlaceholders}) AND code = ? AND status = 1`
    ).get(...permissionIdsArray, permissionCode);

    return !!permission;
  }
};
