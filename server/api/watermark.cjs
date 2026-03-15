'use strict';

/**
 * watermark.cjs — 水印配置接口
 * GET  /watermark-config        获取水印配置
 * POST /watermark-config/save   保存水印配置
 */
module.exports = function registerWatermarkRoutes(app, db) {
  // 确保配置表存在
  db.exec(`
    CREATE TABLE IF NOT EXISTS watermark_config (
      id      INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 1,
      text    TEXT    NOT NULL DEFAULT '内部文件 请勿外传',
      color   TEXT    NOT NULL DEFAULT 'rgba(0,0,0,0.12)',
      fontSize INTEGER NOT NULL DEFAULT 16,
      rotate  INTEGER NOT NULL DEFAULT -25,
      opacity REAL    NOT NULL DEFAULT 0.15,
      width   INTEGER NOT NULL DEFAULT 200,
      height  INTEGER NOT NULL DEFAULT 100
    );
    INSERT OR IGNORE INTO watermark_config (id) VALUES (1);
  `);

  // GET /watermark-config
  app.get('/watermark-config', (_req, res) => {
    try {
      const cfg = db.prepare('SELECT * FROM watermark_config WHERE id = 1').get();
      res.json({ code: 0, message: '操作成功', data: { ...cfg, enabled: cfg.enabled === 1 } });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: null });
    }
  });

  // POST /watermark-config/save
  app.post('/watermark-config/save', (req, res) => {
    try {
      const { enabled, text, color, fontSize, rotate, opacity, width, height } = req.body || {};
      db.prepare(`
        UPDATE watermark_config
        SET enabled=?, text=?, color=?, fontSize=?, rotate=?, opacity=?, width=?, height=?
        WHERE id = 1
      `).run(
        enabled ? 1 : 0,
        text   ?? '内部文件 请勿外传',
        color  ?? 'rgba(0,0,0,0.12)',
        fontSize ?? 16,
        rotate   ?? -25,
        opacity  ?? 0.15,
        width    ?? 200,
        height   ?? 100
      );
      res.json({ code: 0, message: '保存成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });
};
