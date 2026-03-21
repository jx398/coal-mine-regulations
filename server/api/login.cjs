'use strict';

module.exports = function registerLoginRoutes(app, db) {

  // POST /login
  app.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    if (!username) return res.json({ code: 10001, message: '请求参数缺失', data: {} });

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);

    // 记录登录失败日志
    if (!user || user.password !== password) {
      if (app.locals.logUtils) {
        app.locals.logUtils.recordLoginLog(username || '未知用户', 0, '登录失败', req);
      }
      return res.json({ code: 10002, message: '用户名或密码错误', data: {} });
    }

    // 记录登录成功日志
    if (app.locals.logUtils) {
      app.locals.logUtils.recordLoginLog(username, 1, '登录成功', req);
    }

    // 记录在线用户
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim()
      || req.headers['x-real-ip']
      || req.connection?.remoteAddress
      || '127.0.0.1';
    const ua = req.headers['user-agent'] || '';
    const { system, browser } = app.locals.logUtils
      ? { system: '未知', browser: '未知' }
      : (() => {
          const s = /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'MacOS' : /Linux/.test(ua) ? 'Linux' : '未知';
          const b = /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'Firefox' : '未知';
          return { system: s, browser: b };
        })();
    const address = ip === '127.0.0.1' || ip === '::1' ? '本地' : '未知地区';

    try {
      // 删除该用户之前的在线记录
      db.prepare('DELETE FROM online_logs WHERE username = ?').run(username);
      // 插入新的在线记录
      db.prepare(`
        INSERT INTO online_logs (username, ip, address, system, browser, loginTime)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(username, ip, address, system, browser, Date.now());
    } catch (err) {
      console.error('[在线用户记录失败]', err.message);
    }

    res.json({
      code: 0, message: '操作成功',
      data: {
        avatar:       user.avatar,
        username:     user.username,
        nickname:     user.nickname,
        roles:        JSON.parse(user.roles),
        permissions:  JSON.parse(user.permissions),
        accessToken:  user.accessToken,
        refreshToken: user.refreshToken,
        expires:      user.expires,
        deptId:       user.dept_id ?? 0,
        deptName:     user.dept_name ?? ''
      }
    });
  });

  // POST /register — 用户注册
  app.post('/register', (req, res) => {
    const { username, password, nickname = '' } = req.body || {};
    if (!username || !password)
      return res.json({ code: 10001, message: '用户名和密码不能为空', data: {} });
    if (username.length < 3 || username.length > 20)
      return res.json({ code: 10001, message: '用户名长度应为3-20位', data: {} });
    if (password.length < 6)
      return res.json({ code: 10001, message: '密码长度不能少于6位', data: {} });
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (exists)
      return res.json({ code: 10002, message: '用户名已存在', data: {} });
    const now = Date.now();
    const token = `token_${username}_${now}`;
    const refreshToken = `refresh_${username}_${now}`;
    db.prepare(`INSERT INTO users
      (username, password, nickname, avatar, roles, permissions, status,
       accessToken, refreshToken, expires, createTime)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    ).run(
      username, password,
      nickname || username,
      '',
      JSON.stringify(['common']),
      JSON.stringify([]),
      1,
      token, refreshToken,
      '2030/10/30 23:59:59',
      now
    );
    if (app.locals.logUtils) {
      app.locals.logUtils.recordOperationLog(username, '用户管理', `注册新用户：${username}`, 1, req);
    }
    res.json({ code: 0, message: '注册成功', data: {} });
  });

  // POST /reset-password — 忘记密码（通过用户名重置）
  app.post('/reset-password', (req, res) => {
    const { username, newPassword } = req.body || {};
    if (!username || !newPassword)
      return res.json({ code: 10001, message: '用户名和新密码不能为空', data: {} });
    if (newPassword.length < 6)
      return res.json({ code: 10001, message: '密码长度不能少于6位', data: {} });
    const user = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (!user)
      return res.json({ code: 10002, message: '用户名不存在', data: {} });
    db.prepare('UPDATE users SET password = ? WHERE username = ?').run(newPassword, username);
    if (app.locals.logUtils) {
      app.locals.logUtils.recordOperationLog(username, '用户管理', `重置密码：${username}`, 1, req);
    }
    res.json({ code: 0, message: '密码重置成功，请重新登录', data: {} });
  });

  // POST /refresh-token
  app.post('/refresh-token', (req, res) => {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return res.json({ code: 10001, message: '请求参数缺失', data: {} });

    const user = db.prepare('SELECT * FROM users WHERE refreshToken = ?').get(refreshToken);
    if (!user) return res.json({ code: 10002, message: 'refreshToken 无效', data: {} });

    res.json({
      code: 0, message: '操作成功',
      data: {
        accessToken:  user.accessToken,
        refreshToken: user.refreshToken,
        expires:      '2030/10/30 23:59:59'
      }
    });
  });
};
