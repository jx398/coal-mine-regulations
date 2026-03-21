'use strict';

/**
 * kb-categories.cjs — 知识库资源分类 CRUD
 * 支持 type: books | courseware | videos | audios | regulations
 * regulations 类型支持 parentId 二级结构
 */
module.exports = function registerKbCategoryRoutes(app, db) {

  const VALID_TYPES = ['books', 'courseware', 'videos', 'audios', 'regulations'];

  /* ── GET /kb-categories — 列表，支持按 type 过滤，regulations 支持树形 ── */
  app.get('/kb-categories', (req, res) => {
    try {
      const { type, tree } = req.query;
      let sql = 'SELECT * FROM kb_categories';
      const params = [];
      if (type) { sql += ' WHERE type = ?'; params.push(type); }
      sql += ' ORDER BY type ASC, sort ASC, id ASC';
      const list = db.prepare(sql).all(...params);

      if (tree === '1') {
        const map = {};
        list.forEach(r => { map[r.id] = { ...r, children: [] }; });
        const roots = [];
        list.forEach(r => {
          if (r.parentId && r.parentId !== 0 && map[r.parentId]) {
            map[r.parentId].children.push(map[r.id]);
          } else {
            roots.push(map[r.id]);
          }
        });
        function clean(nodes) {
          nodes.forEach(n => {
            if (!n.children.length) delete n.children;
            else clean(n.children);
          });
        }
        clean(roots);
        res.json({ code: 0, message: '操作成功', data: roots });
      } else {
        res.json({ code: 0, message: '操作成功', data: list });
      }
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: [] });
    }
  });

  /* ── POST /kb-categories — 新增 ── */
  app.post('/kb-categories', (req, res) => {
    try {
      const { type, name, sort = 0, remark = '', parentId = 0 } = req.body || {};
      if (!type || !VALID_TYPES.includes(type))
        return res.json({ code: 10001, message: '资源类型不合法', data: {} });
      if (!name)
        return res.json({ code: 10001, message: '分类名称不能为空', data: {} });
      const exists = db.prepare('SELECT id FROM kb_categories WHERE type = ? AND name = ? AND (parentId = ? OR (parentId IS NULL AND ? = 0))').get(type, name, Number(parentId), Number(parentId));
      if (exists)
        return res.json({ code: 10002, message: '该类型下分类名称已存在', data: {} });
      const now = Date.now();
      const result = db.prepare(
        'INSERT INTO kb_categories (type, name, sort, remark, parentId, createTime) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(type, name, Number(sort), remark, Number(parentId) || 0, now);
      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── PUT /kb-categories/:id — 修改 ── */
  app.put('/kb-categories/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      const row = db.prepare('SELECT id FROM kb_categories WHERE id = ?').get(id);
      if (!row) return res.json({ code: 10002, message: '分类不存在', data: {} });
      const { name, sort, remark, type, parentId } = req.body || {};
      const sets = []; const params = [];
      if (name !== undefined) { sets.push('name = ?'); params.push(name); }
      if (sort !== undefined) { sets.push('sort = ?'); params.push(Number(sort)); }
      if (remark !== undefined) { sets.push('remark = ?'); params.push(remark); }
      if (type !== undefined) { sets.push('type = ?'); params.push(type); }
      if (parentId !== undefined) { sets.push('parentId = ?'); params.push(Number(parentId) || 0); }
      if (!sets.length) return res.json({ code: 10001, message: '无可更新字段', data: {} });
      params.push(id);
      db.prepare(`UPDATE kb_categories SET ${sets.join(', ')} WHERE id = ?`).run(...params);
      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── DELETE /kb-categories/:id — 删除 ── */
  app.delete('/kb-categories/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      const row = db.prepare('SELECT id, type, name FROM kb_categories WHERE id = ?').get(id);
      if (!row) return res.json({ code: 10002, message: '分类不存在', data: {} });
      // 检查是否有子分类
      const hasChildren = db.prepare('SELECT id FROM kb_categories WHERE parentId = ? LIMIT 1').get(id);
      if (hasChildren) return res.json({ code: 10003, message: '该分类下有子分类，请先删除子分类', data: {} });
      // 检查是否有资源使用该分类
      const TABLE_MAP = { books: 'kb_books', courseware: 'kb_courseware', videos: 'kb_videos', audios: 'kb_audios' };
      const table = TABLE_MAP[row.type];
      if (table) {
        const used = db.prepare(`SELECT id FROM ${table} WHERE category = ? LIMIT 1`).get(row.name);
        if (used) return res.json({ code: 10003, message: '该分类下有资源记录，无法删除', data: {} });
      }
      if (row.type === 'regulations') {
        const used = db.prepare('SELECT id FROM falv_regulations WHERE category = ? LIMIT 1').get(row.name);
        if (used) return res.json({ code: 10003, message: '该分类下有法规记录，无法删除', data: {} });
      }
      db.prepare('DELETE FROM kb_categories WHERE id = ?').run(id);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });
};
