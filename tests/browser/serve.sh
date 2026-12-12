#!/usr/bin/env bash
# A real Laravel stack with a disposable database. Never reset the developer's games.
set -euo pipefail
cd "$(dirname "$0")/../.."
source bin/php-env
port="$1"
php_bin="$WONDROUS_PHP"
scratch="$(mktemp -d)"
cleanup() {
    if [ -n "${server:-}" ]; then kill "$server" 2>/dev/null || true; fi
    rm -rf "$scratch"
}
trap cleanup EXIT
trap 'exit 0' INT TERM
export APP_ENV=local APP_DEBUG=false APP_URL="http://127.0.0.1:$port"
export APP_CONFIG_CACHE="$scratch/config.php" DB_CONNECTION=sqlite DB_DATABASE="$scratch/browser.sqlite" DB_URL=""
export SESSION_DRIVER=database CACHE_STORE=database SESSION_COOKIE="wondrous_test_$port"
export QUEUE_CONNECTION=sync BROADCAST_CONNECTION="${WONDROUS_TEST_BROADCAST:-log}" MAIL_MAILER=array BCRYPT_ROUNDS=4
export WONDROUS_ROLLS="$2"
export APP_KEY="base64:$("$php_bin" -r 'echo base64_encode(random_bytes(32));')"
touch "$DB_DATABASE"
"$php_bin" artisan migrate --force --quiet
"$php_bin" artisan db:seed --class=DemoSeeder --quiet
"$php_bin" tests/browser/players.php
cd public
"$php_bin" -S "127.0.0.1:$port" ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php > "$scratch/server.log" 2>&1 &
server="$!"
wait "$server"
