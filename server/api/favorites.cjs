'use strict';

module.exports = function registerFavoritesRoutes(app, db) {
  // 确保收藏表存在
  db.prepare(`
    CREATE TABLE IF NOT EXISTS regulation_favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      regulation_id INTEGER NOT NULL,
      createTime INTEGER NOT NULL,
      UNIQUE(user_id, regulation_id)
    )
  `).run();

  function getCurrentUser(req) {
    const token = (req.headers.authorization || '').replace('Bearer ', '').trim();
    if (!token) return null;
    return db.prepare('SELECT * FROM users WHERE accessToken = ?').get(token);
  }

  /* GET /favorites — 获取当前用户收藏列表 */
  app.get('/favorites', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) return res.json({ code: 401, message: '未登录', data: [] });
    try {
      const rows = db.prepare(`
        SELECT r.id,r.title,r.category,r.level,r.status,r.issueDate,r.summary,f.createTime AS favoriteTime
        FROM regulation_favorites f
        JOIN falv_regulations r ON r.id = f.regulation_id
        WHERE f.user_id = ?
        ORDER BY f.createTime DESC
      `).all(user.id);
      res.json({ code: 0, message: '操作成功', data: rows });
    } catch (e) {
      res.status(500).json({ code: 500, message: e.message, data: [] });
    }
  });

  /* POST /favorites/:id — 收藏 */
  app.post('/favorites/:id', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) return res.json({ code: 401, message: '未登录', data: {} });
    try {
      db.prepare('INSERT OR IGNORE INTO regulation_favorites(user_id,regulation_id,createTime) VALUES(?,?,?)').run(user.id, Number(req.params.id), Date.now());
      res.json({ code: 0, message: '收藏成功', data: {} });
    } catch (e) {
      res.status(500).json({ code: 500, message: e.message, data: {} });
    }
  });

  /* DELETE /favorites/:id — 取消收藏 */
  app.delete('/favorites/:id', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) return res.json({ code: 401, message: '未登录', data: {} });
    try {
      db.prepare('DELETE FROM regulation_favorites WHERE user_id=? AND regulation_id=?').run(user.id, Number(req.params.id));
      res.json({ code: 0, message: '已取消收藏', data: {} });
    } catch (e) {
      res.status(500).json({ code: 500, message: e.message, data: {} });
    }
  });

  /* GET /favorites/check/:id — 检查是否已收藏 */
  app.get('/favorites/check/:id', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) return res.json({ code: 0, data: { favorited: false } });
    try {
      const row = db.prepare('SELECT id FROM regulation_favorites WHERE user_id=? AND regulation_id=?').get(user.id, Number(req.params.id));
      res.json({ code: 0, data: { favorited: !!row } });
    } catch (e) {
      res.status(500).json({ code: 500, message: e.message, data: { favorited: false } });
    }
  });
};
