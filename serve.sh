#!/bin/bash
# Startet einen lokalen Webserver für die Demo, erreichbar im Heimnetz (z. B. am Handy).
# Aufruf: ./serve.sh [PORT]   (Standard: 8080)
cd "$(dirname "$0")/demo" || exit 1
PORT="${1:-8080}"
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}')"
echo ""
echo "Demo läuft. Am Handy (im selben WLAN) öffnen:"
echo "  http://${IP:-<IP-des-Rechners>}:$PORT"
echo ""
echo "Am Rechner selbst: http://localhost:$PORT"
echo "Beenden mit Ctrl+C"
echo ""
exec python3 -m http.server "$PORT" --bind 0.0.0.0
