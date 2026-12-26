#!/data/data/com.termux/files/usr/bin/bash
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if ! command -v python >/dev/null 2>&1; then
  echo "Python is missing. Run: pkg install python"
  exit 1
fi
echo "SMART GEAR Local Server starting on port 8080..."
echo "Connect devices to this phone's hotspot, then open http://PHONE-IP:8080/"
echo "Press Ctrl+C to stop."
exec python -m http.server 8080 --bind 0.0.0.0 --directory "$ROOT/public"
