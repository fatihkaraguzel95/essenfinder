#!/usr/bin/env bash
# EssenFinder SQL testleri: geçici postgres:16 konteynerinde şema + seed'leri
# İKİ KEZ çalıştırır (idempotency) ve match_recipes / RLS doğrulamalarını yapar.
# Kullanım: bash supabase/test/run.sh
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SQL_DIR="$(cd "$HERE/.." && pwd)"
NAME="essenfinder-sqltest-$$"

cleanup() {
  echo ">> konteyner kaldırılıyor ($NAME)"
  docker rm -f "$NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo ">> postgres:16 konteyneri başlatılıyor ($NAME)"
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=test -e LANG=C.UTF-8 postgres:16 >/dev/null

echo ">> veritabanı bekleniyor"
ready=0
for _ in $(seq 1 60); do
  if docker exec "$NAME" psql -U postgres -tAc 'select 1' >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" != 1 ]; then
  echo "!! veritabanı hazır olmadı" >&2
  exit 1
fi
# initdb sonrası sunucu yeniden başlar; kısa bir bekleme daha
sleep 2
until docker exec "$NAME" psql -U postgres -tAc 'select 1' >/dev/null 2>&1; do sleep 1; done

run_sql() {
  local file="$1"
  echo ">> $(basename "$file")"
  docker exec -i -e PGOPTIONS='-c client_min_messages=warning' "$NAME" \
    psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -f - < "$file"
}

run_sql "$HERE/stubs.sql"
for pass in 1 2; do
  echo "== Geçiş $pass =="
  run_sql "$SQL_DIR/schema.sql"
  run_sql "$SQL_DIR/seed_ingredients.sql"
  run_sql "$SQL_DIR/seed_ingredients_de.sql"
  run_sql "$SQL_DIR/seed_sample_recipes.sql"
  run_sql "$SQL_DIR/handwerker.sql"
done

echo "== Doğrulamalar =="
docker exec -i "$NAME" psql -U postgres -d postgres -q -v ON_ERROR_STOP=1 -f - < "$HERE/assertions.sql"
