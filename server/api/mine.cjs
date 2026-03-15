'use strict';

module.exports = function registerMineRoutes(app, db) {

  // GET /mine
  app.get('/mine', (req, res) => {
    const token = (req.headers.authorization || '').replace('Bearer ', '').trim();
    if (!token) return res.json({ code: 10001, message: '未携带认证 token', data: {} });

    const user = db.prepare('SELECT * FROM users WHERE accessToken = ?').get(token);
    if (!user) return res.json({ code: 10002, message: 'token 无效', data: {} });

    res.json({
      code: 0, message: '操作成功',
      data: {
        avatar:      user.avatar,
        username:    user.username,
        nickname:    user.nickname,
        email:       user.email,
        phone:       user.phone,
        description: user.description
      }
    });
  });

  // GET /mine-logs
  app.get('/mine-logs', (_req, res) => {
    try {
      const list = db.prepare('SELECT * FROM mine_logs ORDER BY id').all();
      res.json({
        code: 0, message: '操作成功',
        data: { list, total: list.length, pageSize: 10, currentPage: 1 }
      });
    } catch (err) {
      console.error('[mine-logs]', err.message);
      res.status(500).json({ code: 500, message: '服务器内部错误', data: {} });
    }
  });
};
