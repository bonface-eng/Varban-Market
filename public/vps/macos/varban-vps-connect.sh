#!/usr/bin/env bash
# Skydale Global Market VPS SSH preflight and connection helper for macOS.
# This script runs locally and does not change server configuration.
set -Eeuo pipefail
usage() {
  echo "Usage: $0 <username> <host-or-ip> [port] [private-key-path]" >&2
  echo "Example: $0 vmadmin vps.example.net 2222 ~/.ssh/varban-vps" >&2
}
[[ $# -ge 2 && $# -le 4 ]] || { usage; exit 2; }
USER_NAME="$1"; HOST="$2"; PORT="${3:-22}"; KEY_PATH="${4:-}"
[[ "$USER_NAME" =~ ^[a-zA-Z0-9._-]+$ ]] || { echo "Invalid username format." >&2; exit 2; }
if [[ "$HOST" == *:* ]]; then
  [[ "$HOST" =~ ^[0-9a-fA-F:.]+$ ]] || { echo "Invalid IPv6 address." >&2; exit 2; }
  IPV6=1
else
  [[ "$HOST" =~ ^[a-zA-Z0-9.-]+$ ]] || { echo "Use a DNS hostname, IPv4 address or bare IPv6 address without a scheme." >&2; exit 2; }
  IPV6=0
fi
[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT >= 1 && PORT <= 65535 )) || { echo "Port must be between 1 and 65535." >&2; exit 2; }
if [[ -n "$KEY_PATH" ]]; then
  KEY_PATH="${KEY_PATH/#\~/$HOME}"
  [[ -f "$KEY_PATH" ]] || { echo "Private key file not found: $KEY_PATH" >&2; exit 3; }
  chmod 600 "$KEY_PATH"
fi
echo "Checking DNS for $HOST..."
if command -v dscacheutil >/dev/null 2>&1; then dscacheutil -q host -a name "$HOST" | head -n 8 || true
elif command -v nslookup >/dev/null 2>&1; then nslookup "$HOST" || true; fi
echo "Checking TCP port $PORT..."
if command -v nc >/dev/null 2>&1; then nc -vz -G 5 "$HOST" "$PORT"
else echo "macOS netcat not found; SSH will perform the connection test."; fi
SSH_ARGS=(-p "$PORT" -o ConnectTimeout=10 -o ServerAliveInterval=30 -o ServerAliveCountMax=3)
[[ "$IPV6" -eq 1 ]] && SSH_ARGS+=(-6)
[[ -n "$KEY_PATH" ]] && SSH_ARGS+=(-i "$KEY_PATH" -o IdentitiesOnly=yes)
echo "Connecting. Verify the SSH host fingerprint against your provider's trusted record."
exec ssh "${SSH_ARGS[@]}" "$USER_NAME@$HOST"
