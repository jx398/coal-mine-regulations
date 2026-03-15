'use strict';

/**
 * AI 法规问答接口
 * POST /ai/ask        — SSE 流式问答
 * GET  /ai/status     — 检测 Ollama 是否在线
 * GET  /ai/providers  — 获取所有可用提供商
 * GET  /ai/search     — 仅检索相关法规
 *
 * 支持的 AI 提供商：
 *   - ollama   本地 Ollama（默认）
 *   - deepseek DeepSeek API（需配置 DEEPSEEK_API_KEY）
 */

const http  = require('http');
const https = require('https');

// ── Ollama ────────────────────────────────────────────────
const OLLAMA_HOST    = process.env.OLLAMA_HOST  || 'http://127.0.0.1:11434';
const DEFAULT_MODEL  = process.env.OLLAMA_MODEL || 'qwen3.5:0.8b';

// ── DeepSeek ──────────────────────────────────────────────
const DEEPSEEK_API_KEY    = process.env.DEEPSEEK_API_KEY || '';
const DEEPSEEK_BASE_URL   = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
const DEEPSEEK_DEFAULT_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

// ── RAG 参数 ──────────────────────────────────────────────
const CONTEXT_CHARS = 3000;
const TOP_K = 3;

// ──────────────────────────────────────────────────────────
// Ollama 流式调用
// ──────────────────────────────────────────────────────────
function ollamaStream(model, messages, onChunk, onDone, onError) {
  const body = JSON.stringify({ model, messages, stream: true });
  const url  = new URL(`${OLLAMA_HOST}/api/chat`);

  const options = {
    hostname: url.hostname,
    port:     url.port || 11434,
    path:     url.pathname,
    method:   'POST',
    headers:  {
      'Content-Type':   'application/json',
      'Content-Length': Buffer.byteLength(body)
    }
  };

  const req = http.request(options, (res) => {
    let buf = '';
    res.on('data', (chunk) => {
      buf += chunk.toString();
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const json = JSON.parse(line);
          if (json.message?.content) onChunk(json.message.content);
          if (json.done) onDone();
        } catch (_) {}
      }
    });
    res.on('end', () => {
      if (buf.trim()) {
        try { const json = JSON.parse(buf); if (json.message?.content) onChunk(json.message.content); } catch (_) {}
      }
      onDone();
    });
    res.on('error', onError);
  });
  req.on('error', onError);
  req.write(body);
  req.end();
}

// ──────────────────────────────────────────────────────────
// DeepSeek / OpenAI 兼容流式调用
// ──────────────────────────────────────────────────────────
function deepseekStream(model, messages, onChunk, onDone, onError) {
  if (!DEEPSEEK_API_KEY) {
    return onError(new Error('未配置 DEEPSEEK_API_KEY，请在环境变量中设置'));
  }

  const body = JSON.stringify({ model, messages, stream: true });
  const url  = new URL(`${DEEPSEEK_BASE_URL}/v1/chat/completions`);
  const isHttps = url.protocol === 'https:';
  const lib = isHttps ? https : http;

  const options = {
    hostname: url.hostname,
    port:     url.port || (isHttps ? 443 : 80),
    path:     url.pathname,
    method:   'POST',
    headers:  {
      'Content-Type':   'application/json',
      'Content-Length': Buffer.byteLength(body),
      'Authorization':  `Bearer ${DEEPSEEK_API_KEY}`
    }
  };

  const req = lib.request(options, (res) => {
    let buf = '';
    res.on('data', (chunk) => {
      buf += chunk.toString();
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === 'data: [DONE]') {
          if (trimmed === 'data: [DONE]') onDone();
          continue;
        }
        if (!trimmed.startsWith('data: ')) continue;
        try {
          const json = JSON.parse(trimmed.slice(6));
          const content = json.choices?.[0]?.delta?.content;
          if (content) onChunk(content);
          if (json.choices?.[0]?.finish_reason === 'stop') onDone();
        } catch (_) {}
      }
    });
    res.on('end', () => onDone());
    res.on('error', onError);
  });
  req.on('error', onError);
  req.write(body);
  req.end();
}

// ──────────────────────────────────────────────────────────
// RAG：检索相关法规
// ──────────────────────────────────────────────────────────
function searchRegulations(db, question, topK = TOP_K) {
  const stopWords = new Set(['的', '了', '是', '在', '有', '和', '与', '或', '对', '为', '等', '中', '上', '下', '如何', '怎么', '什么', '请问', '帮我', '告诉我', '关于']);
  const words = question.replace(/[\s，。？！、；：""''（）【】《》]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2 && !stopWords.has(w));

  if (words.length === 0) {
    return db.prepare(
      `SELECT id, title, category, level, summary, content FROM falv_regulations WHERE status = 1 ORDER BY createTime DESC LIMIT ?`
    ).all(topK);
  }

  const all = db.prepare(
    `SELECT id, title, category, level, issueOrg, summary, content FROM falv_regulations WHERE status = 1`
  ).all();

  const scored = all.map(row => {
    let score = 0;
    const titleLow   = (row.title   || '').toLowerCase();
    const summaryLow = (row.summary || '').toLowerCase();
    const contentLow = (row.content || '').replace(/<[^>]+>/g, '').toLowerCase();
    for (const word of words) {
      const w = word.toLowerCase();
      if (titleLow.includes(w))   score += 10;
      if (summaryLow.includes(w)) score += 5;
      let pos = 0, cnt = 0;
      while (true) {
        const idx = contentLow.indexOf(w, pos);
        if (idx === -1) break;
        cnt++; pos = idx + w.length;
      }
      score += Math.min(cnt, 5) * 2;
    }
    return { ...row, score };
  });

  return scored.filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, topK);
}

function buildMessages(question, regulations, history = []) {
  const contextParts = regulations.map((r, i) => {
    const plain = (r.content || '').replace(/<[^>]+>/g, '').slice(0, CONTEXT_CHARS);
    return [
      `【法规${i + 1}】${r.title}`,
      r.category  ? `分类：${r.category}`   : '',
      r.level     ? `级别：${r.level}`      : '',
      r.issueOrg  ? `发布机构：${r.issueOrg}` : '',
      r.summary   ? `简介：${r.summary}`    : '',
      plain       ? `正文节选：\n${plain}`  : ''
    ].filter(Boolean).join('\n');
  });

  const systemPrompt = regulations.length > 0
    ? `你是煤矿法律法规专业助手。请严格根据以下检索到的法规内容回答用户问题，引用具体条文时请注明来源法规名称。如果检索内容不足以回答问题，请如实说明并提示用户查阅相关原始文件。\n\n以下是与问题相关的法规内容：\n\n${contextParts.join('\n\n---\n\n')}`
    : `你是煤矿法律法规专业助手。请尽你所能回答用户关于煤矿安全、法律法规方面的问题，回答要专业、准确。`;

  return [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6),
    { role: 'user', content: question }
  ];
}

// ──────────────────────────────────────────────────────────
// Express 路由注册
// ──────────────────────────────────────────────────────────
module.exports = function registerAiRoutes(app, db) {

  /** GET /ai/providers — 返回所有可用提供商及状态 */
  app.get('/ai/providers', (req, res) => {
    res.json({
      code: 0,
      data: [
        {
          id: 'ollama',
          name: 'Ollama（本地）',
          available: true,
          defaultModel: DEFAULT_MODEL,
          models: [] // 动态从 /ai/status 获取
        },
        {
          id: 'deepseek',
          name: 'DeepSeek',
          available: !!DEEPSEEK_API_KEY,
          defaultModel: DEEPSEEK_DEFAULT_MODEL,
          models: ['deepseek-chat', 'deepseek-reasoner']
        }
      ]
    });
  });

  /** GET /ai/status — 检测 Ollama 是否在线 */
  app.get('/ai/status', (req, res) => {
    const url = new URL(`${OLLAMA_HOST}/api/tags`);
    const options = {
      hostname: url.hostname,
      port:     url.port || 11434,
      path:     url.pathname,
      method:   'GET',
      timeout:  3000
    };
    const request = http.request(options, (response) => {
      let data = '';
      response.on('data', c => data += c);
      response.on('end', () => {
        try {
          const json   = JSON.parse(data);
          const models = (json.models || []).map(m => m.name);
          res.json({ code: 0, data: { online: true, models, defaultModel: DEFAULT_MODEL } });
        } catch (_) {
          res.json({ code: 0, data: { online: true, models: [], defaultModel: DEFAULT_MODEL } });
        }
      });
    });
    request.on('error',   () => res.json({ code: 0, data: { online: false, models: [], defaultModel: DEFAULT_MODEL } }));
    request.on('timeout', () => { request.destroy(); res.json({ code: 0, data: { online: false, models: [], defaultModel: DEFAULT_MODEL } }); });
    request.end();
  });

  /** POST /ai/ask — SSE 流式问答 */
  app.post('/ai/ask', (req, res) => {
    const { question, model, history = [], provider = 'ollama' } = req.body || {};

    if (!question || !question.trim()) {
      return res.status(400).json({ code: 400, message: '问题不能为空' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const sendEvent = (event, data) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const regulations = searchRegulations(db, question.trim());
      const sources     = regulations.map(r => ({ id: r.id, title: r.title, category: r.category, level: r.level }));
      sendEvent('sources', { sources });

      const messages  = buildMessages(question.trim(), regulations, history);
      const useModel  = model || (provider === 'deepseek' ? DEEPSEEK_DEFAULT_MODEL : DEFAULT_MODEL);

      const onChunk = (chunk) => sendEvent('chunk', { text: chunk });
      const onDone  = () => { sendEvent('done', { sources }); if (!res.writableEnded) res.end(); };
      const onError = (err) => {
        console.error(`[ai/ask][${provider}] error:`, err.message);
        const hint = provider === 'deepseek'
          ? `DeepSeek 调用失败：${err.message}。请检查 DEEPSEEK_API_KEY 是否正确。`
          : `Ollama 连接失败：${err.message}。请确认 Ollama 已启动（ollama serve）并已拉取模型（ollama pull ${useModel}）`;
        sendEvent('error', { message: hint });
        if (!res.writableEnded) res.end();
      };

      if (provider === 'deepseek') {
        deepseekStream(useModel, messages, onChunk, onDone, onError);
      } else {
        ollamaStream(useModel, messages, onChunk, onDone, onError);
      }

      req.on('close', () => { if (!res.writableEnded) res.end(); });
    } catch (err) {
      console.error('[ai/ask] error:', err.message);
      sendEvent('error', { message: '服务器内部错误：' + err.message });
      if (!res.writableEnded) res.end();
    }
  });

  /** GET /ai/search — 仅检索相关法规 */
  app.get('/ai/search', (req, res) => {
    const { q = '' } = req.query;
    if (!q.trim()) return res.json({ code: 0, data: [] });
    try {
      const results = searchRegulations(db, q.trim(), 5);
      res.json({
        code: 0,
        data: results.map(r => ({
          id: r.id, title: r.title, category: r.category,
          level: r.level, summary: r.summary, score: r.score
        }))
      });
    } catch (err) {
      res.status(500).json({ code: 500, message: err.message });
    }
  });
};
