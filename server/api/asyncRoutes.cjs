'use strict';

/**
 * asyncRoutes.cjs — 动态路由接口
 *
 * /get-async-routes 直接从 menus 表生成前端路由树，彻底废弃 async_routes 表。
 * 这样菜单管理的任何修改（showLink、rank、title 等）刷新后立即生效，无需同步两张表。
 */

module.exports = function registerAsyncRoutesRoutes(app, db) {

  /**
   * 将 menus 表的扁平数据转换为前端路由树格式
   * 只返回 menuType != 3（排除按钮权限）且有 path 的菜单
   */
  function buildRouteTree(rows) {
    // menuType: 0=菜单, 1=iframe, 2=外链, 3=按钮
    // 按钮不作为路由返回
    const routeRows = rows.filter(r => r.menuType !== 3 && r.path);

    // 构建 id -> node 映射
    const map = {};
    routeRows.forEach(r => {
      const node = buildRouteNode(r);
      map[r.id] = node;
    });

    // 组装树
    const roots = [];
    routeRows.forEach(r => {
      const node = map[r.id];
      if (r.parentId && map[r.parentId]) {
        const parent = map[r.parentId];
        if (!parent.children) parent.children = [];
        parent.children.push(node);
      } else {
        roots.push(node);
      }
    });

    // 按 rank 升序排序（顶级和每层子菜单）
    function sortByRank(list) {
      list.sort((a, b) => {
        const ra = a.meta?.rank ?? 9999;
        const rb = b.meta?.rank ?? 9999;
        return ra - rb;
      });
      list.forEach(n => n.children && sortByRank(n.children));
    }
    sortByRank(roots);

    return roots;
  }

  /** 将 menus 表中的一行转换为前端路由节点格式 */
  function buildRouteNode(r) {
    const meta = {
      title: r.title || '',
      icon: r.icon || undefined,
      rank: r.rank ?? undefined,
      auths: r.auths || undefined,
      showLink: r.showLink === 0 || r.showLink === false ? false : undefined,
      showParent: r.showParent === 1 || r.showParent === true ? true : undefined,
      keepAlive: r.keepAlive === 1 || r.keepAlive === true ? true : undefined,
      hiddenTag: r.hiddenTag === 1 || r.hiddenTag === true ? true : undefined,
      fixedTag: r.fixedTag === 1 || r.fixedTag === true ? true : undefined,
      frameSrc: r.frameSrc || undefined,
      frameLoading: (r.frameLoading === 0 || r.frameLoading === false) ? false : undefined,
      extraIcon: r.extraIcon || undefined,
      activePath: r.activePath || undefined,
      transition: (r.enterTransition || r.leaveTransition) ? {
        enterTransition: r.enterTransition || undefined,
        leaveTransition: r.leaveTransition || undefined,
      } : undefined,
    };

    // 清理 undefined 字段
    Object.keys(meta).forEach(k => meta[k] === undefined && delete meta[k]);

    const node = { path: r.path, meta };
    if (r.name) node.name = r.name;
    if (r.component) node.component = r.component;
    if (r.redirect) node.redirect = r.redirect;
    return node;
  }

  // ── GET /get-async-routes ────────────────────────────────────────────────────
  // 只返回动态路由（非静态路由模块管理的路由），避免与前端静态路由重复注册
  // 静态路由的 showLink 通过 /menu/showlink-map 接口单独获取
  const STATIC_ROUTE_PATHS = new Set([
    '/chatai', '/vue-flow', '/ganttastic', '/able', '/components', '/table',
    '/form', '/list', '/result', '/error', '/nested', '/codemirror',
    '/markdown', '/editor', '/flow-chart', '/form-design', '/board',
    '/ppt', '/mind-map', '/guide', '/menuoverflow', '/about', '/permission'
  ]);

  app.get('/get-async-routes', (req, res) => {
    try {
      // 从 token 获取当前用户，过滤菜单
      const token = (req.headers.authorization || '').replace('Bearer ', '').trim();
      let allowedMenuIds = null; // null 表示不限制（admin）

      if (token) {
        const user = db.prepare('SELECT roles FROM users WHERE accessToken = ?').get(token);
        if (user) {
          const roleCodes = JSON.parse(user.roles || '[]');
          // admin/superAdmin 不限制
          if (!roleCodes.includes('admin') && !roleCodes.includes('superAdmin')) {
            // 合并该用户所有角色的 menuIds
            const allMenuIds = new Set();
            if (roleCodes.length > 0) {
              const placeholders = roleCodes.map(() => '?').join(',');
              const roleRows = db.prepare(
                `SELECT menuIds FROM roles WHERE code IN (${placeholders}) AND status = 1`
              ).all(...roleCodes);
              roleRows.forEach(r => {
                const ids = JSON.parse(r.menuIds || '[]');
                ids.forEach(id => allMenuIds.add(Number(id)));
              });
            }
            allowedMenuIds = allMenuIds;
          }
        }
      }

      const rows = db.prepare(
        `SELECT id, parentId, menuType, title, name, path, component, rank, redirect,
                icon, extraIcon, enterTransition, leaveTransition, activePath,
                auths, frameSrc, frameLoading, keepAlive, hiddenTag, fixedTag,
                showLink, showParent
         FROM menus
         ORDER BY rank ASC, id ASC`
      ).all();

      // 过滤掉静态路由模块已管理的顶级路由
      const dynamicRootIds = new Set(
        rows.filter(r => !r.parentId && !STATIC_ROUTE_PATHS.has(r.path)).map(r => r.id)
      );
      function collectDescendants(parentIds) {
        const children = rows.filter(r => parentIds.has(r.parentId));
        if (!children.length) return;
        children.forEach(r => dynamicRootIds.add(r.id));
        collectDescendants(new Set(children.map(r => r.id)));
      }
      collectDescendants(dynamicRootIds);

      let filteredRows = rows.filter(r => dynamicRootIds.has(r.id));

      // 按角色 menuIds 过滤
      if (allowedMenuIds !== null) {
        // 先收集允许的节点（含所有祖先，保证树结构完整）
        const allowedSet = new Set(allowedMenuIds);
        // 向上补全父节点
        function addAncestors(id) {
          const row = rows.find(r => r.id === id);
          if (!row || !row.parentId) return;
          allowedSet.add(row.parentId);
          addAncestors(row.parentId);
        }
        for (const id of [...allowedMenuIds]) addAncestors(id);
        filteredRows = filteredRows.filter(r => allowedSet.has(r.id));
      }

      const data = buildRouteTree(filteredRows);
      res.json({ code: 0, message: '操作成功', data });
    } catch (err) {
      console.error('[get-async-routes]', err.message);
      res.status(500).json({ code: 500, message: '服务器内部错误', data: [] });
    }
  });

  // ── GET /menu/showlink-map ─ 返回所有菜单 path -> showLink 的映射 ──────────
  // 前端用此接口在 initRouter 后同步静态路由的显示/隐藏状态
  app.get('/menu/showlink-map', (req, res) => {
    try {
      // 按角色过滤（admin 不限制）
      const token = (req.headers.authorization || '').replace('Bearer ', '').trim();
      let allowedMenuIds = null;
      if (token) {
        const user = db.prepare('SELECT roles FROM users WHERE accessToken = ?').get(token);
        if (user) {
          const roleCodes = JSON.parse(user.roles || '[]');
          if (!roleCodes.includes('admin') && !roleCodes.includes('superAdmin')) {
            const allMenuIds = new Set();
            if (roleCodes.length > 0) {
              const placeholders = roleCodes.map(() => '?').join(',');
              const roleRows = db.prepare(
                `SELECT menuIds FROM roles WHERE code IN (${placeholders}) AND status = 1`
              ).all(...roleCodes);
              roleRows.forEach(r => {
                JSON.parse(r.menuIds || '[]').forEach(id => allMenuIds.add(Number(id)));
              });
            }
            allowedMenuIds = allMenuIds;
          }
        }
      }
      const rows = db.prepare("SELECT id, path, showLink FROM menus WHERE path != ''").all();
      const map = {};
      rows.forEach(r => {
        if (allowedMenuIds === null || allowedMenuIds.has(r.id)) {
          map[r.path] = r.showLink === 1;
        } else {
          map[r.path] = false; // 无权限的菜单隐藏
        }
      });
      res.json({ code: 0, message: '操作成功', data: map });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  // ── POST /async-routes/list ─ 获取扁平化路由列表（菜单管理页使用）──────────
  // 直接返回 menus 表数据即可，与 POST /menu 接口一致
  app.post('/async-routes/list', (_req, res) => {
    try {
      const rows = db.prepare(
        `SELECT id, parentId, menuType, title, name, path, component, rank,
                icon, showLink, auths
         FROM menus ORDER BY rank ASC, id ASC`
      ).all();
      res.json({ code: 0, message: '操作成功', data: rows });
    } catch (err) {
      console.error('[async-routes/list]', err.message);
      res.status(500).json({ code: 500, message: '服务器内部错误', data: [] });
    }
  });

  // ── POST /async-routes/update-visibility ─ 保留接口兼容性，实际写 menus 表 ──
  app.post('/async-routes/update-visibility', (req, res) => {
    try {
      const { path, showLink } = req.body || {};
      if (!path) return res.json({ code: 10001, message: 'path不能为空', data: {} });

      const row = db.prepare('SELECT id FROM menus WHERE path = ?').get(path);
      if (!row) return res.json({ code: 10002, message: '未找到对应菜单', data: {} });

      db.prepare('UPDATE menus SET showLink = ? WHERE path = ?')
        .run(showLink ? 1 : 0, path);

      res.json({ code: 0, message: '更新成功', data: {} });
    } catch (err) {
      console.error('[async-routes/update-visibility]', err.message);
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });
};
