'use strict';

module.exports = function registerMapRoutes(app, db) {

  // GET /get-map-info
  app.get('/get-map-info', (_req, res) => {
    try {
      const data = db.prepare('SELECT plateNumber, driver, orientation, lng, lat FROM map_info').all();
      res.json({ code: 0, message: '操作成功', data });
    } catch (err) {
      console.error('[get-map-info]', err.message);
      res.status(500).json({ code: 500, message: '服务器内部错误', data: [] });
    }
  });
};
