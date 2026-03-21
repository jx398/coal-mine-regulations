'use strict';

/**
 * logs.cjs - 日志管理模块
 * 提供登录日志、操作日志、系统日志的记录和管理功能
 */

// 解析 User-Agent
function parseUserAgent(ua = '') {
  const system = /Windows/.test(ua) ? 'Windows'
    : /Mac/.test(ua) ? 'MacOS'
    : /Linux/.test(ua) ? 'Linux'
    : /Android/.test(ua) ? 'Android'
    : /iOS/.test(ua) ? 'iOS'
    : '未知';

  const browser = /Chrome/.test(ua) && !/Edge/.test(ua) ? 'Chrome'
    : /Safari/.test(ua) && !/Chrome/.test(ua) ? 'Safari'
    : /Firefox/.test(ua) ? 'Firefox'
    : /Edge/.test(ua) ? 'Edge'
    : /MSIE|Trident/.test(ua) ? 'IE'
    : '未知';

  return { system, browser };
}

// 获取 IP 地址
function getClientIP(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim()
    || req.headers['x-real-ip']
    || req.connection?.remoteAddress
    || req.socket?.remoteAddress
    || '127.0.0.1';
}

// 模拟 IP 地址解析（实际项目中应该调用 IP 地址库）
function parseIPAddress(ip) {
  if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('::ffff:127.')) {
    return '本地';
  }
  // 这里可以集成真实的 IP 地址解析服务
  return '未知地区';
}

module.exports = function registerLogsRoutes(app, db) {

  /**
   * 日志记录中间件 - 记录系统日志
   * 只记录写操作（POST/PUT/DELETE），排除高频查询接口
   */
  function systemLogMiddleware(req, res, next) {
    // 只记录写操作
    if (!['POST', 'PUT', 'DELETE'].includes(req.method)) return next();

    const excludePaths = [
      '/health', '/system-logs', '/login-logs', '/operation-logs',
      '/refresh-token', '/api/log/', '/online-users', '/get-async-routes',
      '/menu/showlink-map'
    ];
    if (excludePaths.some(p => req.path.startsWith(p))) return next();

    const startTime = Date.now();
    const originalSend = res.send;

    res.send = function(data) {
      const takesTime = Date.now() - startTime;
      const ip = getClientIP(req);
      const { system, browser } = parseUserAgent(req.headers['user-agent']);
      const address = parseIPAddress(ip);

      try {
        db.prepare(`
          INSERT INTO system_logs (level, module, url, method, ip, address, system, browser, takesTime, requestTime)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          1,
          req.path.split('/')[1] || 'system',
          req.path,
          req.method,
          ip,
          address,
          system,
          browser,
          takesTime,
          Date.now()
        );
      } catch (err) {
        console.error('[系统日志记录失败]', err.message);
      }

      originalSend.call(this, data);
    };

    next();
  }

  /**
   * 记录登录日志
   */
  function recordLoginLog(username, status, behavior = '登录', req) {
    const ip = getClientIP(req);
    const { system, browser } = parseUserAgent(req.headers['user-agent']);
    const address = parseIPAddress(ip);

    try {
      db.prepare(`
        INSERT INTO login_logs (username, ip, address, system, browser, status, behavior, loginTime)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(username, ip, address, system, browser, status, behavior, Date.now());
    } catch (err) {
      console.error('[登录日志记录失败]', err.message);
    }
  }

  /**
   * 记录操作日志
   */
  function recordOperationLog(username, module, summary, status = 1, req) {
    const ip = getClientIP(req);
    const { system, browser } = parseUserAgent(req.headers['user-agent']);
    const address = parseIPAddress(ip);
    // 摘要最多 200 字符
    const safeSummary = summary ? String(summary).slice(0, 200) : '';

    try {
      db.prepare(`
        INSERT INTO operation_logs (username, ip, address, system, browser, status, summary, module, operatingTime)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(username, ip, address, system, browser, status, safeSummary, module, Date.now());
    } catch (err) {
      console.error('[操作日志记录失败]', err.message);
    }
  }

  // 应用系统日志中间件（记录所有 API 请求）
  app.use(systemLogMiddleware);

  // 导出工具函数供其他模块使用
  app.locals.logUtils = {
    recordLoginLog,
    recordOperationLog,
    parseUserAgent,
    getClientIP,
    parseIPAddress
  };

  /**
   * 自动操作日志中间件：拦截所有写操作（POST/PUT/DELETE）自动记录
   */
  const AUTO_LOG_SKIP = [
    '/login', '/refresh-token', '/api/log/', '/operation-logs', '/login-logs',
    '/system-logs', '/health', '/online-users', '/logout'
  ];

  // 路径 -> 模块名映射
  function guessModule(path) {
    if (path.includes('menu'))        return '菜单管理';
    if (path.includes('role'))        return '角色管理';
    if (path.includes('user'))        return '用户管理';
    if (path.includes('dept'))        return '部门管理';
    if (path.includes('permission'))  return '权限管理';
    if (path.includes('regulation'))  return '法规管理';
    if (path.includes('kb-'))         return '知识库';
    if (path.includes('kb_'))         return '知识库';
    if (path.includes('book'))        return '书籍管理';
    if (path.includes('video'))       return '视频管理';
    if (path.includes('audio'))       return '音频管理';
    if (path.includes('courseware'))  return '课件管理';
    if (path.includes('category'))    return '分类管理';
    if (path.includes('dict'))        return '字典管理';
    if (path.includes('notice'))      return '通知公告';
    if (path.includes('log'))         return '日志管理';
    return '系统操作';
  }

  function guessAction(method, path) {
    if (method === 'DELETE' || path.includes('delete') || path.includes('batch-delete')) return '删除';
    if (method === 'PUT' || path.includes('update') || path.includes('edit')) return '修改';
    if (path.includes('add') || path.includes('create')) return '新增';
    if (path.includes('sort')) return '排序';
    if (path.includes('status')) return '状态变更';
    if (path.includes('assign')) return '分配';
    if (path.includes('save')) return '保存';
    if (method === 'POST') return '新增';
    return '操作';
  }

  app.use((req, res, next) => {
    if (!['POST', 'PUT', 'DELETE'].includes(req.method)) return next();
    if (AUTO_LOG_SKIP.some(p => req.path.startsWith(p))) return next();

    const originalJson = res.json.bind(res);
    res.json = function(body) {
      try {
        const token = (req.headers.authorization || '').replace('Bearer ', '').trim();
        if (token) {
          const user = db.prepare('SELECT username FROM users WHERE accessToken = ?').get(token);
          if (user) {
            const status = (body?.code === 0) ? 1 : 0;
            const module = guessModule(req.path);
            const action = guessAction(req.method, req.path);
            // 从请求体提取关键字段作为摘要
            const body2 = req.body || {};
            const name = body2.title || body2.name || body2.username || body2.nickname || body2.code || '';
            const summary = name ? `${action}：${String(name).slice(0, 50)}` : `${action} ${req.path.split('/').pop()}`;
            recordOperationLog(user.username, module, summary, status, req);
          }
        }
      } catch (e) { /* 日志失败不影响正常响应 */ }
      return originalJson(body);
    };
    next();
  });

  /**
   * 手动记录操作日志接口
   */
  app.post('/api/log/operation', (req, res) => {
    try {
      const { username, module, summary, status = 1 } = req.body || {};
      if (!username || !module || !summary) {
        return res.json({ code: 10001, message: '参数不完整', data: {} });
      }
      recordOperationLog(username, module, summary, status, req);
      res.json({ code: 0, message: '操作日志记录成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /**
   * 手动记录登录日志接口
   */
  app.post('/api/log/login', (req, res) => {
    try {
      const { username, status = 1, behavior = '登录' } = req.body || {};
      if (!username) {
        return res.json({ code: 10001, message: '用户名不能为空', data: {} });
      }
      recordLoginLog(username, status, behavior, req);
      res.json({ code: 0, message: '登录日志记录成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  console.log('[logs] 日志管理模块已加载');
};
