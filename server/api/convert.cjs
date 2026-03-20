'use strict';

const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

module.exports = function registerConvertRoutes(app, db) {
  const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
  const SOFFICE = '/Applications/LibreOffice.app/Contents/MacOS/soffice';

  /**
   * POST /convert/pdf
   * body: { fileUrl: '/uploads/xxx.pptx' }
   * 将 ppt/pptx/doc/docx/xls/xlsx 转换为 PDF，返回 PDF 的 /uploads/xxx.pdf URL
   */
  app.post('/convert/pdf', (req, res) => {
    const { fileUrl } = req.body || {};
    if (!fileUrl) return res.json({ code: 400, message: '缺少 fileUrl 参数', data: {} });

    // 解析本地文件路径
    const filename = path.basename(fileUrl);
    const inputPath = path.join(UPLOAD_DIR, filename);

    if (!fs.existsSync(inputPath)) {
      return res.json({ code: 404, message: '文件不存在', data: {} });
    }

    // 检查是否已有转换好的 PDF（缓存）
    const pdfFilename = filename.replace(/\.[^.]+$/, '') + '.pdf';
    const pdfPath = path.join(UPLOAD_DIR, pdfFilename);
    if (fs.existsSync(pdfPath)) {
      return res.json({ code: 0, message: '转换成功（缓存）', data: { url: `/uploads/${pdfFilename}` } });
    }

    // 调用 LibreOffice 转换
    const args = [
      '--headless',
      '--convert-to', 'pdf',
      '--outdir', UPLOAD_DIR,
      inputPath
    ];

    console.log(`[convert] 开始转换: ${filename}`);
    execFile(SOFFICE, args, { timeout: 60000 }, (err, stdout, stderr) => {
      if (err) {
        console.error('[convert] 转换失败:', err.message, stderr);
        return res.json({ code: 500, message: '转换失败：' + err.message, data: {} });
      }
      if (!fs.existsSync(pdfPath)) {
        return res.json({ code: 500, message: 'PDF 文件未生成', data: {} });
      }
      console.log(`[convert] 转换成功: ${pdfFilename}`);
      res.json({ code: 0, message: '转换成功', data: { url: `/uploads/${pdfFilename}` } });
    });
  });
};
