#!/usr/bin/env bash
# ============================================================
#  dev.sh — 煤矿法律法规管理系统 前后端管理脚本
#  用法：./dev.sh {start|stop|restart|status|log}
# ============================================================

set -uo pipefail  # 启用严格模式，发现未定义变量即报错

# ── 路径配置 ──────────────────────────────────────────────
ROOT="$(cd "$(dirname "$0")" && pwd)"
SERVER_DIR="$ROOT/server"
PID_DIR="$ROOT/.pids"
BACKEND_PID="$PID_DIR/backend.pid"
FRONTEND_PID="$PID_DIR/frontend.pid"
PPTIST_PID="$PID_DIR/pptist.pid"
BACKEND_LOG="$SERVER_DIR/server.log"
FRONTEND_LOG="$PID_DIR/frontend.log"
PPTIST_LOG="$PID_DIR/pptist.log"
PPTIST_DIR="/Users/jx398/Downloads/PPTist"

mkdir -p "$PID_DIR"

# ── 颜色输出 ──────────────────────────────────────────────
GREEN="\033[0;32m"
YELLOW="\033[1;33m"
RED="\033[0;31m"
CYAN="\033[0;36m"
NC="\033[0m"

log()  { echo -e "${GREEN}[✓]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }
err()  { echo -e "${RED}[✗]${NC} $*" >&2; }
info() { echo -e "${CYAN}[i]${NC} $*"; }

# ── 工具函数 ──────────────────────────────────────────────

# 检查进程是否在运行
is_running() {
  local pidfile="$1"
  if [[ -f "$pidfile" ]]; then
    local pid
    pid=$(cat "$pidfile")
    kill -0 "$pid" 2>/dev/null
  else
    return 1
  fi
}

# 强制杀死占用特定端口的进程 (核心改进)
kill_port_process() {
  local port="$1"
  local proc_name="$2"
  # 使用 lsof 查找 PID
  local pid
  pid=$(lsof -t -i:"$port" 2>/dev/null) || pid=""

  if [[ -n "$pid" ]]; then
    warn "检测到端口 $port 被占用 (PID: $pid)，正在清理旧的 $proc_name..."
    kill -9 "$pid" 2>/dev/null || true
    sleep 0.5
  fi
}

# 根据 PID 文件停止进程 (修复了 name 变量未定义的问题)
kill_pid() {
  local pidfile="$1"
  local proc_name="$2"
  if is_running "$pidfile"; then
    local pid
    pid=$(cat "$pidfile")
    kill "$pid" 2>/dev/null && warn "已发送停止信号给 $proc_name (PID $pid)"

    local i=0
    while kill -0 "$pid" 2>/dev/null && (( i < 10 )); do
      sleep 0.5; (( i++ ))
    done
    kill -9 "$pid" 2>/dev/null || true
    rm -f "$pidfile"
  else
    rm -f "$pidfile" 2>/dev/null || true
  fi
}

# ── 指令实现 ──────────────────────────────────────────────

do_start() {
  info "正在预检端口占用情况..."
  kill_port_process 5320 "后端"
  kill_port_process 8848 "前端"
  kill_port_process 5555 "PPTist"

  # 启动后端
  if is_running "$BACKEND_PID"; then
    warn "后端已在运行 (PID $(cat "$BACKEND_PID"))"
  else
    info "正在启动后端服务 (node falv.cjs)..."
    cd "$SERVER_DIR"
    nohup node falv.cjs >>"$BACKEND_LOG" 2>&1 &
    echo $! > "$BACKEND_PID"
    sleep 1
    if is_running "$BACKEND_PID"; then
      log "后端启动成功 (PID $(cat "$BACKEND_PID"))，端口 5320"
    else
      err "后端启动失败，请检查日志：$BACKEND_LOG"
    fi
    cd "$ROOT"
  fi

  # 启动前端
  if is_running "$FRONTEND_PID"; then
    warn "前端已在运行 (PID $(cat "$FRONTEND_PID"))"
  else
    info "正在启动前端开发服务器 (pnpm dev)..."
    nohup pnpm dev >>"$FRONTEND_LOG" 2>&1 &
    echo $! > "$FRONTEND_PID"
    sleep 3
    if is_running "$FRONTEND_PID"; then
      log "前端启动成功 (PID $(cat "$FRONTEND_PID"))，端口 8848"
    else
      err "前端启动失败，请检查日志：$FRONTEND_LOG"
    fi
  fi

  # 启动 PPTist
  if is_running "$PPTIST_PID"; then
    warn "PPTist 已在运行 (PID $(cat "$PPTIST_PID"))"
  else
    info "正在启动 PPTist 服务 (端口 5555)..."
    cd "$PPTIST_DIR"
    nohup npm run dev >>"$PPTIST_LOG" 2>&1 &
    echo $! > "$PPTIST_PID"
    sleep 3
    if is_running "$PPTIST_PID"; then
      log "PPTist 启动成功 (PID $(cat "$PPTIST_PID"))，端口 5555"
    else
      err "PPTist 启动失败，请检查日志：$PPTIST_LOG"
    fi
    cd "$ROOT"
  fi

  echo ""
  log "所有服务已准备就绪！"
  info "前端访问：http://localhost:8848"
  info "后端 API：http://localhost:5320"
  info "PPTist：http://127.0.0.1:5555"
}

do_stop() {
  info "正在停止服务..."
  kill_pid "$FRONTEND_PID" "前端"
  kill_pid "$BACKEND_PID" "后端"
  kill_pid "$PPTIST_PID" "PPTist"
  # 二次确认：根据端口强杀残留进程
  kill_port_process 5320 "后端"
  kill_port_process 8848 "前端"
  kill_port_process 5555 "PPTist"
  log "服务已停止"
}

do_restart() {
  info "正在执行强制重启..."
  do_stop
  sleep 1
  do_start
}

do_status() {
  echo -e "\n${CYAN}═══════════════════════════════${NC}"
  echo -e "  煤矿法律法规系统 运行状态"
  echo -e "${CYAN}═══════════════════════════════${NC}"

  if lsof -i:5320 >/dev/null 2>&1; then
    echo -e "  后端服务 (5320)：${GREEN}● 运行中${NC}"
  else
    echo -e "  后端服务 (5320)：${RED}○ 已停止${NC}"
  fi

  if lsof -i:8848 >/dev/null 2>&1; then
    echo -e "  前端服务 (8848)：${GREEN}● 运行中${NC}"
  else
    echo -e "  前端服务 (8848)：${RED}○ 已停止${NC}"
  fi
  echo -e "${CYAN}═══════════════════════════════${NC}\n"
}

do_log() {
  local target="${2:-backend}"
  if [[ "$target" == "frontend" || "$target" == "front" || "$target" == "f" ]]; then
    tail -f "$FRONTEND_LOG"
  else
    tail -f "$BACKEND_LOG"
  fi
}

# ── 脚本入口 ──────────────────────────────────────────────
CMD="${1:-help}"

case "$CMD" in
  start)   do_start ;;
  stop)    do_stop ;;
  restart) do_restart ;;
  status)  do_status ;;
  log)     do_log "$@" ;;
  help|*)
    echo -e "\n用法：$0 {start|stop|restart|status|log}\n"
    ;;
esac
