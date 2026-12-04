#!/usr/bin/env bash
# Run the Manager UI on the host (Next dev, hot reload) against the Dockerized
# PostgreSQL and the host-published eKuiper.
#
#   ./scripts/dev-local.sh start    # start in the background
#   ./scripts/dev-local.sh stop     # stop and restore Docker node URLs
#   ./scripts/dev-local.sh status
#
# Docker still runs PostgreSQL and eKuiper; only the Manager frontend moves to
# the host, so a code change does not need an image rebuild.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${DEV_PORT:-7010}"
DB_CONTAINER="ekuiper-manager-database-1"
MANAGER_CONTAINER="ekuiper-manager-manager-1"
STATE_DIR=".dev"
PID_FILE="$STATE_DIR/manager.pid"
LOG_FILE="$STATE_DIR/manager.log"

psql_db() {
  docker exec "$DB_CONTAINER" psql -U ekuiper_manager -d ekuiper_manager "$@"
}

pg_password() {
  if [[ -s "$STATE_DIR/pgpass" ]]; then
    cat "$STATE_DIR/pgpass"
    return
  fi
  local value
  value=$(docker inspect "$MANAGER_CONTAINER" --format '{{range .Config.Env}}{{println .}}{{end}}' 2>/dev/null \
    | sed -n 's/^PGPASSWORD=//p')
  if [[ -z "$value" ]]; then
    echo "Cannot determine the PostgreSQL password. Pass it via $STATE_DIR/pgpass." >&2
    exit 1
  fi
  printf '%s' "$value" > "$STATE_DIR/pgpass"
  chmod 600 "$STATE_DIR/pgpass"
  cat "$STATE_DIR/pgpass"
}

start() {
  mkdir -p "$STATE_DIR"
  if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
    echo "Manager dev server is already running (pid $(cat "$PID_FILE"))."
    return
  fi

  # Publish PostgreSQL on loopback; eKuiper is already on the host's :9081.
  docker compose -f compose.yaml -f compose.dev-ports.yaml up -d database ekuiper >/dev/null
  docker stop "$MANAGER_CONTAINER" >/dev/null 2>&1 || true

  local password
  password=$(pg_password)

  # Node URLs written for the Docker network are not resolvable from the
  # host. Keep their originals and point them at loopback for this run.
  psql_db -v ON_ERROR_STOP=1 -q -c "begin;
    create table if not exists dev_node_urls (id text primary key, base_url text not null);
    insert into dev_node_urls (id, base_url)
      select id, base_url from managed_nodes
      where base_url like '%host.docker.internal%' or base_url like '%://ekuiper:%'
      on conflict (id) do nothing;
    update managed_nodes
      set base_url = replace(base_url, 'host.docker.internal', '127.0.0.1'),
          updated_at = now()
      where base_url like '%host.docker.internal%';
    update managed_nodes
      set base_url = replace(base_url, '://ekuiper:9081', '://127.0.0.1:19081'),
          updated_at = now()
      where base_url like '%://ekuiper:9081%';
    commit;"

  nohup env PGHOST=127.0.0.1 PGPORT=5433 PGDATABASE=ekuiper_manager \
    PGUSER=ekuiper_manager PGPASSWORD="$password" \
    MANAGER_ORIGIN="http://localhost:$PORT" NODE_ENV=development \
    ./node_modules/.bin/next dev --webpack --port "$PORT" \
    > "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"

  for _ in $(seq 1 45); do
    if curl -s -o /dev/null "http://127.0.0.1:$PORT/login"; then
      local default_node
      default_node=$(psql_db -Atc "select name || ' (' || base_url || ')' from managed_nodes where is_default limit 1" 2>/dev/null || true)
      echo "Manager dev server: http://localhost:$PORT (pid $(cat "$PID_FILE"))"
      echo "Logs: $LOG_FILE"
      [[ -n "$default_node" ]] && echo "Default node: $default_node"
      return
    fi
    if ! kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "Manager dev server exited. See $LOG_FILE." >&2
      tail -20 "$LOG_FILE" >&2 || true
      exit 1
    fi
    sleep 1
  done
  echo "Manager dev server is still starting; check $LOG_FILE." >&2
  exit 1
}

stop() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid=$(cat "$PID_FILE")
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
      for _ in $(seq 1 10); do
        kill -0 "$pid" 2>/dev/null || break
        sleep 0.5
      done
      kill -9 "$pid" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
  fi

  # Restore the Docker-network node URLs captured at start.
  psql_db -v ON_ERROR_STOP=1 -q -c "begin;
    update managed_nodes n set base_url = d.base_url
      from dev_node_urls d where n.id = d.id;
    drop table if exists dev_node_urls;
    commit;" || true

  echo "Manager dev server stopped. Start the Docker stack again with:"
  echo "  POSTGRES_PASSWORD=\$(cat $STATE_DIR/pgpass) docker compose up -d"
}

status() {
  if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
    echo "running (pid $(cat "$PID_FILE")): http://localhost:$PORT"
  else
    echo "not running"
    exit 1
  fi
}

case "${1:-start}" in
  start) start ;;
  stop) stop ;;
  status) status ;;
  *) echo "usage: $0 {start|stop|status}" >&2; exit 2 ;;
esac
