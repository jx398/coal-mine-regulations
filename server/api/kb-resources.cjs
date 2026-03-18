'use strict';

/**
 * kb-resources.cjs — 知识库资源 CRUD（书籍/课件/视频/音频）
 * 表名通过 type 参数映射：books->kb_books, courseware->kb_courseware, videos->kb_videos, audios->kb_audios
 */
module.exports = function registerKbResourceRoutes(app, db) {
  const TABLE_MAP = {
    books:      'kb_books',
    courseware: 'kb_courseware',
    videos:     'kb_videos',
    audios:     'kb_audios'
  };

  function getTable(type) {
    return TABLE_MAP[type] || null;
  }

  /* ── GET /kb/:type — 列表 ── */
  app.get('/kb/:type', (req, res) => {
    const table = getTable(req.params.type);
    if (!table) return res.json({ code: 404, message: '资源类型不存在', data: [] });
    try {
      const { page = 1, pageSize = 15, title = '', category = '', status } = req.query;
      const conditions = [];
      const params = [];
      if (title) { conditions.push('title LIKE ?'); params.push(`%${title}%`); }
      if (category) { conditions.push('category = ?'); params.push(category); }
      if (status !== undefined && status !== '') { conditions.push('status = ?'); params.push(Number(status)); }
      const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
      const total = db.prepare(`SELECT COUNT(*) as cnt FROM ${table} ${where}`).get(...params).cnt;
      const offset = (Number(page) - 1) * Number(pageSize);
      const list = db.prepare(`SELECT * FROM ${table} ${where} ORDER BY sort ASC, id DESC LIMIT ? OFFSET ?`).all(...params, Number(pageSize), offset);
      res.json({ code: 0, message: '操作成功', data: { list, total, currentPage: Number(page), pageSize: Number(pageSize) } });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: [] });
    }
  });

  /* ── GET /kb/:type/:id — 详情 ── */
  app.get('/kb/:type/:id', (req, res) => {
    const table = getTable(req.params.type);
    if (!table) return res.json({ code: 404, message: '资源类型不存在', data: {} });
    try {
      const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(Number(req.params.id));
      if (!row) return res.json({ code: 10002, message: '记录不存在', data: {} });
      res.json({ code: 0, message: '操作成功', data: row });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── POST /kb/:type — 新增 ── */
  app.post('/kb/:type', (req, res) => {
    const type = req.params.type;
    const table = getTable(type);
    if (!table) return res.json({ code: 404, message: '资源类型不存在', data: {} });
    try {
      const { title, author, category, description, fileUrl, fileName, fileSize, duration, coverUrl, sort = 0, status = 1, createdBy } = req.body || {};
      if (!title) return res.json({ code: 10001, message: '标题不能为空', data: {} });
      const now = Date.now();
      const hasDuration = type === 'videos' || type === 'audios';
      const result = hasDuration
        ? db.prepare(
            `INSERT INTO ${table} (title,author,category,description,fileUrl,fileName,fileSize,duration,coverUrl,sort,status,createdBy,createTime,updateTime)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
          ).run(
            title,
            author || '',
            category || '',
            description || '',
            fileUrl || '',
            fileName || '',
            fileSize || 0,
            duration || 0,
            coverUrl || '',
            Number(sort),
            Number(status),
            createdBy || '',
            now,
            now
          )
        : db.prepare(
            `INSERT INTO ${table} (title,author,category,description,fileUrl,fileName,fileSize,coverUrl,sort,status,createdBy,createTime,updateTime)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
          ).run(
            title,
            author || '',
            category || '',
            description || '',
            fileUrl || '',
            fileName || '',
            fileSize || 0,
            coverUrl || '',
            Number(sort),
            Number(status),
            createdBy || '',
            now,
            now
          );
      res.json({ code: 0, message: '新增成功', data: { id: result.lastInsertRowid } });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── PUT /kb/:type/:id — 修改 ── */
  app.put('/kb/:type/:id', (req, res) => {
    const type = req.params.type;
    const table = getTable(type);
    if (!table) return res.json({ code: 404, message: '资源类型不存在', data: {} });
    try {
      const id = Number(req.params.id);
      const row = db.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(id);
      if (!row) return res.json({ code: 10002, message: '记录不存在', data: {} });
      const fields = ['title','author','category','description','fileUrl','fileName','fileSize','coverUrl','sort','status'];
      if (type === 'videos' || type === 'audios') fields.splice(7, 0, 'duration');
      const sets = []; const params = [];
      fields.forEach(f => {
        if (req.body[f] !== undefined) { sets.push(`${f} = ?`); params.push(req.body[f]); }
      });
      sets.push('updateTime = ?'); params.push(Date.now());
      params.push(id);
      db.prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`).run(...params);
      res.json({ code: 0, message: '修改成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });

  /* ── DELETE /kb/:type/:id — 删除 ── */
  app.delete('/kb/:type/:id', (req, res) => {
    const table = getTable(req.params.type);
    if (!table) return res.json({ code: 404, message: '资源类型不存在', data: {} });
    try {
      const id = Number(req.params.id);
      const row = db.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(id);
      if (!row) return res.json({ code: 10002, message: '记录不存在', data: {} });
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
      res.json({ code: 0, message: '删除成功', data: {} });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message, data: {} });
    }
  });
};
