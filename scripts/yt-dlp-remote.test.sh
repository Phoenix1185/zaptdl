#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin"

cat > "$TMP/bin/ssh" <<'MOCK'
#!/usr/bin/env bash
cmd="${!#}"
printf '%s\n' "$cmd" >> "$FAKE_SSH_LOG"
if [[ "$cmd" == *"/dev/stdin"* ]]; then
  bytes="$(wc -c)"
  printf 'COOKIE_STDIN_BYTES=%s\n' "$bytes" >> "$FAKE_SSH_LOG"
fi
exit 0
MOCK
cat > "$TMP/bin/scp" <<'MOCK'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_SCP_LOG"
exit 0
MOCK
chmod +x "$TMP/bin/ssh" "$TMP/bin/scp"
printf '%s\n' 'fake-cookie-data-for-test-only' > "$TMP/cookies.txt"
: > "$TMP/ssh.log"
: > "$TMP/scp.log"

export PATH="$TMP/bin:$PATH"
export FAKE_SSH_LOG="$TMP/ssh.log"
export FAKE_SCP_LOG="$TMP/scp.log"
export ZAPTDL_YT_REMOTE_CONFIG=/dev/null
export ZAPTDL_YT_REMOTE_HOST=ubuntu@example.invalid
export ZAPTDL_YT_REMOTE_BIN=/opt/test/yt-dlp
export ZAPTDL_YT_COOKIE_FILE="$TMP/cookies.txt"

"$ROOT/scripts/yt-dlp-remote" --skip-download --cookies "$TMP/cookies.txt" \
  "https://www.youtube.com/watch?v=test-id"
[ ! -s "$FAKE_SCP_LOG" ]
grep -F -- '--cookies' "$FAKE_SSH_LOG" >/dev/null
grep -F '/dev/stdin' "$FAKE_SSH_LOG" >/dev/null
grep -F 'COOKIE_STDIN_BYTES=31' "$FAKE_SSH_LOG" >/dev/null
grep -F 'rm -rf --' "$FAKE_SSH_LOG" >/dev/null
grep -F '/tmp/zrem-' "$FAKE_SSH_LOG" >/dev/null
! grep -F 'zrem-cookie-' "$FAKE_SSH_LOG" >/dev/null

: > "$FAKE_SSH_LOG"
: > "$FAKE_SCP_LOG"
"$ROOT/scripts/yt-dlp-remote" --cookies "$TMP/cookies.txt" \
  --output '/tmp/zapt_123.%(ext)s' "https://www.youtube.com/watch?v=test-id"
[ "$(wc -l < "$FAKE_SCP_LOG")" -eq 1 ]
grep -E 'example\.invalid:/tmp/zrem-[^ ]+/zapt_\*' "$FAKE_SCP_LOG" >/dev/null
! grep -F 'zrem-cookie-' "$FAKE_SCP_LOG" >/dev/null
grep -F -- '--output' "$FAKE_SSH_LOG" >/dev/null
grep -F '/zapt_123.%(ext)s' "$FAKE_SSH_LOG" >/dev/null

echo 'yt-dlp-remote tests: ok'
