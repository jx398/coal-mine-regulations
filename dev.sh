#!/usr/bin/env bash
# ============================================================
#  dev.sh — 煤矿法律法规管理系统 前后端管理脚本
#  用法：
#    ./dev.sh start    启动前后端
#    ./dev.sh stop     停止前后端
#    ./dev.sh restart  重启前后端
#    ./dev.sh status   查看运行状态
#    ./dev.sh log      查看后端日志（实时）
# ============================================================

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
SERVER_DIR="$ROOT/server"
PID_DIR="$ROOT/.pids"
BACKEND_PID="$PID_DIR/backend.pid"
FRONTEND_PID="$PID_DIR/frontend.pid"
BACKEND_LOG="$SERVER_DIR/server.log"
FRONTEND_LOG="$PID_DIR/frontend.log"

mkdir -p "$PID_DIR"

# ── 颜色 ──────────────────────────────────────────────────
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
is_running() {
  local pidfile="$1"
  [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null
}

kill_pid() {
  local pidfile="$1"
  local name="$2"
  if is_running "$pidfile"; then
    local pid
    pid=$(cat "$pidfile")
    kill "$pid" 2>/dev/null && warn "已停止 $name (PID $pid)"
    # 等待最多 5 秒
    local i=0
    while kill -0 "$pid" 2>/dev/null && (( i < 10 )); do
      sleep 0.5; (( i++ ))
    done
    kill -9 "$pid" 2>/dev/null || true
    rm -f "$pidfile"
  else
    warn "$name 未在运行"
    rm -f "$pidfile"
  fi
}

# ── start ─────────────────────────────────────────────────
do_start() {
  # 后端
  if is_running "$BACKEND_PID"; then
    warn "后端已在运行 (PID $(cat "$BACKEND_PID"))"
  else
    info "启动后端服务 (node falv.cjs)…"
    cd "$SERVER_DIR"
    nohup node falv.cjs >>"$BACKEND_LOG" 2>&1 &
    echo $! > "$BACKEND_PID"
    sleep 1
    if is_running "$BACKEND_PID"; then
      log "后端已启动 (PID $(cat "$BACKEND_PID"))，端口 5320"
      log "后端日志：$BACKEND_LOG"
    else
      err "后端启动失败，请查看日志：$BACKEND_LOG"
      exit 1
    fi
    cd "$ROOT"
  fi

  # 前端
  if is_running "$FRONTEND_PID"; then
    warn "前端已在运行 (PID $(cat "$FRONTEND_PID"))"
  else
    info "启动前端开发服务器 (pnpm dev)…"
    cd "$ROOT"
    nohup pnpm dev >>"$FRONTEND_LOG" 2>&1 &
    echo $! > "$FRONTEND_PID"
    sleep 3
    if is_running "$FRONTEND_PID"; then
      log "前端已启动 (PID $(cat "$FRONTEND_PID"))，端口 8848"
      log "前端日志：$FRONTEND_LOG"
    else
      err "前端启动失败，请查看日志：$FRONTEND_LOG"
      exit 1
    fi
  fi

  echo ""
  log "全部启动完成！"
  info "前端地址：http://localhost:8848"
  info "后端地址：http://localhost:5320"
}

# ── stop ──────────────────────────────────────────────────
do_stop() {
  info "停止前端…"
  kill_pid "$FRONTEND_PID" "前端"

  info "停止后端…"
  kill_pid "$BACKEND_PID" "后端"

  log "全部已停止"
}

# ── restart ───────────────────────────────────────────────
do_restart() {
  info "重启中…"
  do_stop
  sleep 1
  do_start
}

# ── status ────────────────────────────────────────────────
do_status() {
  echo ""
  echo -e "${CYAN}═══════════════════════════════${NC}"
  echo -e "${CYAN}  服务运行状态${NC}"
  echo -e "${CYAN}═══════════════════════════════${NC}"

  if is_running "$BACKEND_PID"; then
    echo -e "  后端   ${GREEN}● 运行中${NC}  PID=$(cat "$BACKEND_PID")  http://localhost:5320"
  else
    echo -e "  后端   ${RED}○ 已停止${NC}"
  fi

  if is_running "$FRONTEND_PID"; then
    echo -e "  前端   ${GREEN}● 运行中${NC}  PID=$(cat "$FRONTEND_PID")  http://localhost:8848"
  else
    echo -e "  前端   ${RED}○ 已停止${NC}"
  fi

  echo -e "${CYAN}═══════════════════════════════${NC}"
  echo ""
}

# ── log ───────────────────────────────────────────────────
do_log() {
  local target="${2:-backend}"
  if [[ "$target" == "frontend" || "$target" == "front" || "$target" == "f" ]]; then
    info "前端日志（Ctrl+C 退出）："
    tail -f "$FRONTEND_LOG"
  else
    info "后端日志（Ctrl+C 退出）："
    tail -f "$BACKEND_LOG"
  fi
}

# ── 入口 ──────────────────────────────────────────────────
CMD="${1:-help}"

case "$CMD" in
  start)   do_start ;;
  stop)    do_stop ;;
  restart) do_restart ;;
  status)  do_status ;;
  log)     do_log "$@" ;;
  help|*)
    echo ""
    echo -e "${CYAN}用法：$0 <command>${NC}"
    echo ""
    echo "  start            启动前端 + 后端"
    echo "  stop             停止前端 + 后端"
    echo "  restart          重启前端 + 后端"
    echo "  status           查看运行状态"
    echo "  log              查看后端日志（实时）"
    echo "  log frontend     查看前端日志（实时）"
    echo ""
    ;;
esac
