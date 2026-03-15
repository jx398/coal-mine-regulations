'use strict';

module.exports = function registerCategoryRoutes(app, db) {

  /* ── GET /regulation-categories — 列表 ── */
  app.get('/regulation-categories', (_req, res) => {
    try {
      const list = db.prepare('SELECT * FROM regulation_categories ORDER BY sort ASC, id ASC').all();
      res.json({ code: 0, message: '操作成功', data: list });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: [] });
    }
  });

  /* ── POST /regulation-categories — 新增 ── */
  app.post('/regulation-categories', (req, res) => {
    try {
      const { name, sort = 0, remark = '' } = req.body || {};
      if (!name) return res.json({ code: 10001, message: '分类名称不能为空', data: {} });
      const exists = db.prepare('SELECT id FROM regulation_categories WHERE name = ?').get(name);
      if (exists) return res.json({ code: 10002, message: '分类名称已存在', data: {} });
      const now = Date.now();
      const result = db.prepare(
        'INSERT INTO regulation_categories (name, sort, remark, createTime) VALUES (?, ?, ?, ?)'
      ).run(name, Number(sort), remark, now);
      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── PUT /regulation-categories/:id — 修改 ── */
  app.put('/regulation-categories/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      const row = db.prepare('SELECT id FROM regulation_categories WHERE id = ?').get(id);
      if (!row) return res.json({ code: 10002, message: '分类不存在', data: {} });
      const { name, sort, remark } = req.body || {};
      const sets = []; const params = [];
      if (name !== undefined) { sets.push('name = ?'); params.push(name); }
      if (sort !== undefined) { sets.push('sort = ?'); params.push(Number(sort)); }
      if (remark !== undefined) { sets.push('remark = ?'); params.push(remark); }
      if (!sets.length) return res.json({ code: 10001, message: '无可更新字段', data: {} });
      params.push(id);
      db.prepare(`UPDATE regulation_categories SET ${sets.join(', ')} WHERE id = ?`).run(...params);
      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── DELETE /regulation-categories/:id — 删除 ── */
  app.delete('/regulation-categories/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      const row = db.prepare('SELECT id FROM regulation_categories WHERE id = ?').get(id);
      if (!row) return res.json({ code: 10002, message: '分类不存在', data: {} });
      // 检查是否有法规使用该分类
      const used = db.prepare('SELECT id FROM falv_regulations WHERE category = (SELECT name FROM regulation_categories WHERE id = ?) LIMIT 1').get(id);
      if (used) return res.json({ code: 10003, message: '该分类下有法规记录，无法删除', data: {} });
      db.prepare('DELETE FROM regulation_categories WHERE id = ?').run(id);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── POST /regulation-categories/sort — 批量更新排序 ── */
  app.post('/regulation-categories/sort', (req, res) => {
    try {
      const { items } = req.body || {}; // [{ id, sort }]
      if (!Array.isArray(items) || !items.length) return res.json({ code: 10001, message: '参数不能为空', data: {} });
      const update = db.prepare('UPDATE regulation_categories SET sort = ? WHERE id = ?');
      const t = db.transaction(arr => { for (const { id, sort } of arr) update.run(Number(sort), Number(id)); });
      t(items);
      res.json({ code: 0, message: '排序保存成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });
};
