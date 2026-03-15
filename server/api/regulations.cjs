"use strict";

/**
 * 煤矿法律法规 CRUD 接口
 * 权限说明：
 *   - 查询：所有登录用户
 *   - 新增/修改：admin 角色 或 本部门用户（dept_id 匹配）
 *   - 删除：仅 admin 角色
 */

/** 从 Authorization header 解析当前用户 */
function getCurrentUser(req, db) {
  const token = (req.headers.authorization || "").replace("Bearer ", "").trim();
  if (!token) return null;
  const user = db
    .prepare("SELECT * FROM users WHERE accessToken = ?")
    .get(token);
  if (!user) return null;
  return { ...user, roles: JSON.parse(user.roles || "[]") };
}

/** 解析 User-Agent 获取操作系统和浏览器 */
function parseUA(ua = "") {
  let system = "未知";
  let browser = "未知";
  if (/Windows/i.test(ua)) system = "Windows";
  else if (/Mac OS X/i.test(ua)) system = "macOS";
  else if (/Linux/i.test(ua)) system = "Linux";
  else if (/Android/i.test(ua)) system = "Android";
  else if (/iOS|iPhone|iPad/i.test(ua)) system = "iOS";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome/i.test(ua)) browser = "Chrome";
  else if (/Firefox/i.test(ua)) browser = "Firefox";
  else if (/Safari/i.test(ua)) browser = "Safari";
  return { system, browser };
}

/** 获取客户端 IP */
function getIp(req) {
  return (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1').split(',')[0].trim();
}

/** 写入操作日志 */
function writeOperationLog(db, req, user, module, summary, status = 1) {
  try {
    const { system, browser } = parseUA(req.headers['user-agent']);
    const ip = getIp(req);
    const timestamp = new Date().toISOString();
    db.prepare(`INSERT INTO operation_logs (username,ip,address,system,browser,status,summary,module,operatingTime) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(user?.username || 'anonymous', ip, '内网', system, browser, status, summary, module, Date.now());
    // 同时输出到控制台便于调试
    console.log(`[操作日志] ${timestamp} | 用户: ${user?.username} | 模块: ${module} | 操作: ${summary} | IP: ${ip} | 系统: ${system} | 浏览器: ${browser}`);
  } catch(e) { console.error('[operation_log]', e.message); }
}

/** 写入系统日志 */
function writeSystemLog(db, req, module, takesTime) {
  try {
    const { system, browser } = parseUA(req.headers['user-agent']);
    const ip = getIp(req);
    const timestamp = new Date().toISOString();
    db.prepare(`INSERT INTO system_logs (module,url,method,ip,address,system,browser,takesTime,requestTime) VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(module, req.originalUrl || req.url, req.method, ip, '内网', system, browser, takesTime, Date.now());
    // 同时输出到控制台便于调试
    console.log(`[系统日志] ${timestamp} | 模块: ${module} | 方法: ${req.method} | URL: ${req.originalUrl || req.url} | 耗时: ${takesTime}ms | IP: ${ip}`);
  } catch(e) { console.error('[system_log]', e.message); }
}

module.exports = function registerRegulationsRoutes(app, db) {
  /* ── GET /regulations — 列表查询（支持分页+多条件筛选） ── */
  app.get("/regulations", (req, res) => {
    try {
      const {
        title = "",
        keyword = "",
        category = "",
        level = "",
        status,
        dept_id,
        pageSize = 10,
        currentPage = 1
      } = req.query;

      const conditions = [];
      const params = [];

      // keyword 全文搜索（title + summary + content）
      if (keyword) {
        conditions.push("(title LIKE ? OR summary LIKE ? OR content LIKE ?)");
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
      } else if (title) {
        conditions.push("title LIKE ?");
        params.push(`%${title}%`);
      }
      if (category) {
        conditions.push("category LIKE ?");
        params.push(`%${category}%`);
      }
      if (level) {
        conditions.push("level = ?");
        params.push(level);
      }
      if (status !== undefined && status !== "") {
        conditions.push("status = ?");
        params.push(Number(status));
      }
      if (dept_id) {
        conditions.push("dept_id = ?");
        params.push(Number(dept_id));
      }

      const where = conditions.length
        ? "WHERE " + conditions.join(" AND ")
        : "";
      const ps = Number(pageSize);
      const cp = Number(currentPage);
      const offset = (cp - 1) * ps;

      const total = db
        .prepare(`SELECT COUNT(*) AS cnt FROM falv_regulations ${where}`)
        .get(...params).cnt;
      const rows = db
        .prepare(
          `SELECT id,title,category,level,docNumber,issueOrg,issueDate,effectDate,status,summary,content,attachUrl,attachName,dept_id,dept_name,createdBy,createTime,updateTime FROM falv_regulations ${where} ORDER BY createTime DESC LIMIT ? OFFSET ?`
        )
        .all(...params, ps, offset);

      // 若有全文 keyword，生成所有命中摘要片段
      const kw = (keyword || title || "").toLowerCase();
      const SNIPPET_CTX = 80; // 片段前后字符数
      const MAX_SNIPPETS = 5; // 最多返回片段数
      const list = rows.map(row => {
        if (!kw || !row.content)
          return {
            ...row,
            content: undefined,
            contentSnippet: "",
            contentMatchCount: 0
          };
        const plain = row.content.replace(/<[^>]+>/g, ""); // 去 HTML 标签
        const lowerPlain = plain.toLowerCase();
        // 统计全部匹配次数
        let matchCount = 0;
        let pos = 0;
        const snippets = [];
        while (true) {
          const idx = lowerPlain.indexOf(kw, pos);
          if (idx === -1) break;
          matchCount++;
          if (snippets.length < MAX_SNIPPETS) {
            const start = Math.max(0, idx - SNIPPET_CTX);
            const end = Math.min(plain.length, idx + kw.length + SNIPPET_CTX);
            snippets.push(
              (start > 0 ? "…" : "") +
                plain.slice(start, end) +
                (end < plain.length ? "…" : "")
            );
          }
          pos = idx + kw.length;
        }
        return {
          ...row,
          content: undefined,
          contentSnippet: snippets.join(" ┊ "),
          contentMatchCount: matchCount
        };
      });

      res.json({
        code: 0,
        message: "操作成功",
        data: { list, total, pageSize: ps, currentPage: cp }
      });
    } catch (err) {
      console.error("[regulations GET]", err.message);
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });

  /* ── GET /regulations/:id/content — 分段获取正文 ── */
  app.get("/regulations/:id/content", (req, res) => {
    try {
      const row = db
        .prepare("SELECT content FROM falv_regulations WHERE id = ?")
        .get(Number(req.params.id));
      if (!row)
        return res.json({ code: 10002, message: "记录不存在", data: {} });
      const content = row.content || "";
      const CHUNK = 5000; // 每段字符数
      const page = Math.max(0, parseInt(req.query.page) || 0);
      const chunk = content.slice(page * CHUNK, (page + 1) * CHUNK);
      res.json({
        code: 0,
        message: "操作成功",
        data: {
          chunk,
          page,
          total: content.length,
          hasMore: (page + 1) * CHUNK < content.length
        }
      });
    } catch (err) {
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });

  /* ── GET /regulations/:id — 详情 ── */
  app.get("/regulations/:id", (req, res) => {
    try {
      const row = db
        .prepare("SELECT * FROM falv_regulations WHERE id = ?")
        .get(Number(req.params.id));
      if (!row)
        return res.json({ code: 10002, message: "记录不存在", data: {} });
      res.json({ code: 0, message: "操作成功", data: row });
    } catch (err) {
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });

  /* ── POST /regulations — 新增 ── */
  app.post("/regulations", (req, res) => {
    try {
      const user = getCurrentUser(req, db);
      if (!user)
        return res.json({
          code: 401,
          message: "未登录或 token 无效",
          data: {}
        });

      // 权限：admin 或 本部门（dept_id 匹配）
      const isAdmin = user.roles.includes("admin");
      const body = req.body || {};
      const deptId = body.dept_id ? Number(body.dept_id) : user.dept_id;

      if (!isAdmin && user.dept_id !== deptId) {
        return res.json({
          code: 403,
          message: "无权限：只能为本部门新增记录",
          data: {}
        });
      }

      const {
        title,
        category = "安全生产",
        level = "国家级",
        docNumber = "",
        issueOrg = "",
        issueDate = "",
        effectDate = "",
        status = 1,
        summary = "",
        content = "",
        attachUrl = "",
        attachName = ""
      } = body;

      if (!title)
        return res.json({ code: 10001, message: "标题不能为空", data: {} });

      const t0 = Date.now();
      const result = db
        .prepare(
          `
        INSERT INTO falv_regulations
          (title,category,level,docNumber,issueOrg,issueDate,effectDate,status,summary,content,attachUrl,attachName,dept_id,dept_name,createdBy,createTime,updateTime)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `
        )
        .run(
          title,
          category,
          level,
          docNumber,
          issueOrg,
          issueDate,
          effectDate,
          Number(status),
          summary,
          content,
          attachUrl,
          attachName,
          deptId,
          user.dept_name,
          user.username,
          t0,
          t0
        );

      const t1 = Date.now();
      const details = `分类: ${category}, 级别: ${level}, 状态: ${status}`;
      writeOperationLog(db, req, user, '法律法规', `新增法规：${title} (${details})`, 1);
      writeSystemLog(db, req, '法律法规', t1 - t0);
      res.json({
        code: 0,
        message: "新增成功",
        data: { id: result.lastInsertRowid }
      });
    } catch (err) {
      console.error("[regulations POST]", err.message);
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });

  /* ── PUT /regulations/:id — 修改 ── */
  app.put("/regulations/:id", (req, res) => {
    try {
      const user = getCurrentUser(req, db);
      if (!user)
        return res.json({
          code: 401,
          message: "未登录或 token 无效",
          data: {}
        });

      const id = Number(req.params.id);
      const oldRow = db
        .prepare("SELECT * FROM falv_regulations WHERE id = ?")
        .get(id);
      if (!oldRow)
        return res.json({ code: 10002, message: "记录不存在", data: {} });

      const isAdmin = user.roles.includes("admin");
      if (!isAdmin && user.dept_id !== oldRow.dept_id) {
        return res.json({
          code: 403,
          message: "无权限：只能修改本部门的记录",
          data: {}
        });
      }

      const body = req.body || {};
      const fields = [
        "title",
        "category",
        "level",
        "docNumber",
        "issueOrg",
        "issueDate",
        "effectDate",
        "status",
        "summary",
        "content",
        "attachUrl",
        "attachName"
      ];
      const setClauses = [];
      const params = [];
      const changes = []; // 记录变化的字段
      for (const f of fields) {
        if (body[f] !== undefined) {
          setClauses.push(`${f} = ?`);
          params.push(body[f]);
          // 只记录实际发生变化的字段
          if (oldRow[f] !== body[f]) {
            changes.push(`${f}: ${oldRow[f]} → ${body[f]}`);
          }
        }
      }
      if (!setClauses.length)
        return res.json({ code: 10001, message: "无可更新字段", data: {} });
      setClauses.push("updateTime = ?");
      const now = Date.now();
      params.push(now, id);

      const t0 = Date.now();
      db.prepare(
        `UPDATE falv_regulations SET ${setClauses.join(", ")} WHERE id = ?`
      ).run(...params);
      const t1 = Date.now();

      // 记录操作日志，包含变化的字段信息
      const changesSummary = changes.length > 0 ? `(${changes.join("; ")})` : "";
      writeOperationLog(db, req, user, '法律法规', `修改法规：${oldRow.title} ${changesSummary}`, 1);
      writeSystemLog(db, req, '法律法规', t1 - t0);
      res.json({ code: 0, message: "修改成功", data: {} });
    } catch (err) {
      console.error("[regulations PUT]", err.message);
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });

  /* ── DELETE /regulations/:id — 删除（仅 admin） ── */
  app.delete("/regulations/:id", (req, res) => {
    try {
      const user = getCurrentUser(req, db);
      if (!user)
        return res.json({
          code: 401,
          message: "未登录或 token 无效",
          data: {}
        });

      const isAdmin = user.roles.includes("admin");
      if (!isAdmin)
        return res.json({
          code: 403,
          message: "无权限：仅管理员可删除",
          data: {}
        });

      const id = Number(req.params.id);
      const row = db
        .prepare("SELECT * FROM falv_regulations WHERE id = ?")
        .get(id);
      if (!row)
        return res.json({ code: 10002, message: "记录不存在", data: {} });

      const t0 = Date.now();
      db.prepare("DELETE FROM falv_regulations WHERE id = ?").run(id);
      const t1 = Date.now();

      writeOperationLog(db, req, user, '法律法规', `删除法规：${row.title}`, 1);
      writeSystemLog(db, req, '法律法规', t1 - t0);

      res.json({ code: 0, message: "删除成功", data: {} });
    } catch (err) {
      console.error("[regulations DELETE]", err.message);
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });

  /* ── GET /regulations-categories — 获取分类枚举 ── */
  app.get("/regulations-categories", (_req, res) => {
    res.json({
      code: 0,
      message: "操作成功",
      data: [
        "安全生产",
        "瓦斯防治",
        "顶板管理",
        "防治水",
        "通风管理",
        "机电管理",
        "运输管理",
        "应急救援",
        "事故预防",
        "职业健康",
        "其他"
      ]
    });
  });

  /* ── GET /operation-logs — 获取操作日志（分页） ── */
  app.get("/operation-logs", (req, res) => {
    try {
      const {
        module = "",
        username = "",
        pageSize = 20,
        currentPage = 1,
        startTime = 0,
        endTime = Date.now()
      } = req.query;

      const conditions = [];
      const params = [];

      if (module) {
        conditions.push("module LIKE ?");
        params.push(`%${module}%`);
      }
      if (username) {
        conditions.push("username LIKE ?");
        params.push(`%${username}%`);
      }
      if (startTime) {
        conditions.push("operatingTime >= ?");
        params.push(Number(startTime));
      }
      if (endTime) {
        conditions.push("operatingTime <= ?");
        params.push(Number(endTime));
      }

      const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
      const ps = Number(pageSize);
      const cp = Number(currentPage);
      const offset = (cp - 1) * ps;

      const total = db
        .prepare(`SELECT COUNT(*) AS cnt FROM operation_logs ${where}`)
        .get(...params).cnt;
      const rows = db
        .prepare(
          `SELECT id,username,ip,address,system,browser,status,summary,module,operatingTime FROM operation_logs ${where} ORDER BY operatingTime DESC LIMIT ? OFFSET ?`
        )
        .all(...params, ps, offset);

      res.json({
        code: 0,
        message: "操作成功",
        data: { list: rows, total, pageSize: ps, currentPage: cp }
      });
    } catch (err) {
      console.error("[operation-logs GET]", err.message);
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });

  /* ── GET /system-logs — 获取系统日志（分页） ── */
  app.get("/system-logs", (req, res) => {
    try {
      const {
        module = "",
        method = "",
        pageSize = 20,
        currentPage = 1,
        startTime = 0,
        endTime = Date.now()
      } = req.query;

      const conditions = [];
      const params = [];

      if (module) {
        conditions.push("module LIKE ?");
        params.push(`%${module}%`);
      }
      if (method) {
        conditions.push("method = ?");
        params.push(method);
      }
      if (startTime) {
        conditions.push("requestTime >= ?");
        params.push(Number(startTime));
      }
      if (endTime) {
        conditions.push("requestTime <= ?");
        params.push(Number(endTime));
      }

      const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
      const ps = Number(pageSize);
      const cp = Number(currentPage);
      const offset = (cp - 1) * ps;

      const total = db
        .prepare(`SELECT COUNT(*) AS cnt FROM system_logs ${where}`)
        .get(...params).cnt;
      const rows = db
        .prepare(
          `SELECT id,module,url,method,ip,address,system,browser,takesTime,requestTime FROM system_logs ${where} ORDER BY requestTime DESC LIMIT ? OFFSET ?`
        )
        .all(...params, ps, offset);

      res.json({
        code: 0,
        message: "操作成功",
        data: { list: rows, total, pageSize: ps, currentPage: cp }
      });
    } catch (err) {
      console.error("[system-logs GET]", err.message);
      res.status(500).json({ code: 500, message: "服务器内部错误", data: {} });
    }
  });
};
