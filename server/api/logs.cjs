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
   */
  function systemLogMiddleware(req, res, next) {
    const startTime = Date.now();
    const originalSend = res.send;

    res.send = function(data) {
      const takesTime = Date.now() - startTime;
      const ip = getClientIP(req);
      const { system, browser } = parseUserAgent(req.headers['user-agent']);
      const address = parseIPAddress(ip);

      // 排除不需要记录的接口
      const excludePaths = ['/health', '/system-logs', '/login-logs', '/operation-logs'];
      if (!excludePaths.some(path => req.path.includes(path))) {
        try {
          db.prepare(`
            INSERT INTO system_logs (level, module, url, method, ip, address, system, browser, takesTime, requestTime)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            1, // level: 1=info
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

    try {
      db.prepare(`
        INSERT INTO operation_logs (username, ip, address, system, browser, status, summary, module, operatingTime)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(username, ip, address, system, browser, status, summary, module, Date.now());
    } catch (err) {
      console.error('[操作日志记录失败]', err.message);
    }
  }

  // 应用系统日志中间件（可选，如果需要自动记录所有请求）
  // app.use(systemLogMiddleware);

  // 导出工具函数供其他模块使用
  app.locals.logUtils = {
    recordLoginLog,
    recordOperationLog,
    parseUserAgent,
    getClientIP,
    parseIPAddress
  };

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
