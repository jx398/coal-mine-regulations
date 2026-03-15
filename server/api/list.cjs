'use strict';

module.exports = function registerListRoutes(app, db) {

  // POST /get-card-list
  app.post('/get-card-list', (_req, res) => {
    try {
      const rows = db.prepare('SELECT idx AS `index`, isSetup, type, banner, name, description FROM card_list ORDER BY idx').all();
      const list = rows.map(r => ({ ...r, isSetup: r.isSetup === 1 }));
      res.json({ code: 0, message: '操作成功', data: { list } });
    } catch (err) {
      console.error('[get-card-list]', err.message);
      res.status(500).json({ code: 500, message: '服务器内部错误', data: { list: [] } });
    }
  });
};
