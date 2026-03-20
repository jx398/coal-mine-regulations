'use strict';

const path = require('path');
const fs   = require('fs');

module.exports = function registerUploadRoutes(app, db) {
  const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  // 动态引入 multer（安装在 server/ 下）
  let multer;
  try { multer = require('multer'); } catch(e) {
    console.warn('[upload] multer 未安装，文件上传接口不可用。请 cd server && npm install multer');
    app.post('/upload/attach', (_req, res) => res.json({ code: 500, message: 'multer 未安装' }));
    app.get('/uploads/:filename', (_req, res) => res.status(404).send('not found'));
    return;
  }

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext  = path.extname(file.originalname);
      const name = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
      cb(null, name);
    }
  });

  const upload = multer({
    storage,
    limits: { fileSize: 500 * 1024 * 1024 }, // 500MB（视频等大文件）
    fileFilter: (_req, file, cb) => {
      // 允许所有常见文件类型
      cb(null, true);
    }
  });

  const uploadDoc = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
    fileFilter: (_req, file, cb) => {
      const allowed = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/epub+zip',
        'image/jpeg', 'image/png', 'image/gif', 'image/webp'
      ];
      if (allowed.includes(file.mimetype)) cb(null, true);
      else cb(new Error('不支持的文件类型：' + file.mimetype));
    }
  });

  /* ── POST /upload/attach — 上传附件（文档/图片，20MB限制） ── */
  app.post('/upload/attach', uploadDoc.single('file'), (req, res) => {
    if (!req.file) return res.json({ code: 10001, message: '未收到文件', data: {} });
    const url = `/uploads/${req.file.filename}`;
    res.json({
      code: 0, message: '上传成功',
      data: { url, filename: req.file.originalname, size: req.file.size }
    });
  });

  /* ── POST /upload/resource — 上传知识库资源（不限类型，500MB） ── */
  app.post('/upload/resource', upload.single('file'), (req, res) => {
    if (!req.file) return res.json({ code: 10001, message: '未收到文件', data: {} });
    const url = `/uploads/${req.file.filename}`;
    res.json({
      code: 0, message: '上传成功',
      data: { url, filename: req.file.originalname, size: req.file.size }
    });
  });

  /* ── DELETE /upload/attach — 删除附件 ── */
  app.delete('/upload/attach', (req, res) => {
    const { url } = req.body;
    if (!url) return res.json({ code: 400, message: '缺少 url 参数' });
    // url 形如 /uploads/xxx.pdf
    const filename = path.basename(url);
    const filepath = path.join(UPLOAD_DIR, filename);
    if (!fs.existsSync(filepath)) return res.json({ code: 0, message: '文件不存在，忽略' });
    try {
      fs.unlinkSync(filepath);
      res.json({ code: 0, message: '删除成功' });
    } catch (e) {
      res.json({ code: 500, message: '删除失败：' + e.message });
    }
  });

  /* ── GET /uploads/:filename — 静态文件访问（支持 Range，视频/音频流式播放） ── */
  app.get('/uploads/:filename', (req, res) => {
    const filename = path.basename(req.params.filename);
    const filepath = path.join(UPLOAD_DIR, filename);
    if (!fs.existsSync(filepath)) return res.status(404).send('not found');

    const stat = fs.statSync(filepath);
    const total = stat.size;
    const range = req.headers.range;

    // 根据扩展名设置 Content-Type
    const ext = path.extname(filename).toLowerCase();
    const mimeMap = {
      '.mp4': 'video/mp4', '.webm': 'video/webm', '.ogg': 'video/ogg', '.mov': 'video/quicktime',
      '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.aac': 'audio/aac',
      '.pdf': 'application/pdf',
      '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp',
      '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      '.ppt': 'application/vnd.ms-powerpoint',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.doc': 'application/msword',
    };
    const contentType = mimeMap[ext] || 'application/octet-stream';

    if (range) {
      // 支持 Range 请求（视频/音频流式播放必须）
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
      });
      const stream = fs.createReadStream(filepath, { start, end });
      stream.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': total,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
      });
      fs.createReadStream(filepath).pipe(res);
    }
  });

  // multer 错误处理
  app.use((err, _req, res, next) => {
    if (err && err.message) return res.json({ code: 400, message: err.message, data: {} });
    next(err);
  });
};
