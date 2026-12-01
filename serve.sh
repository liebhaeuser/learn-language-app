#!/bin/bash
# Startet einen lokalen Webserver für die Demo, erreichbar im Heimnetz (z. B. am Handy).
# Aufruf:  ./serve.sh            -> http,  Port 8080
#          ./serve.sh --https    -> https, Port 8443 (selbst signiertes Zertifikat)
#          ./serve.sh [--https] PORT
cd "$(dirname "$0")" || exit 1
ROOT="$(pwd)"
HTTPS=0
if [ "$1" = "--https" ]; then HTTPS=1; shift; fi
if [ $HTTPS = 1 ]; then PORT="${1:-8443}"; else PORT="${1:-8080}"; fi
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}')"

if [ $HTTPS = 1 ]; then
  CERTDIR="$ROOT/.certs"; mkdir -p "$CERTDIR"
  if [ ! -f "$CERTDIR/cert.pem" ] || [ "$(cat "$CERTDIR/ip" 2>/dev/null)" != "$IP" ]; then
    echo "Erzeuge Zertifikat für $IP ..."
    SAN="subjectAltName=DNS:localhost,IP:127.0.0.1${IP:+,IP:$IP}"
    openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
      -keyout "$CERTDIR/key.pem" -out "$CERTDIR/cert.pem" \
      -subj "/CN=Sprachen Lern-App (lokal)" -addext "$SAN" 2>/dev/null \
    || openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
      -keyout "$CERTDIR/key.pem" -out "$CERTDIR/cert.pem" \
      -subj "/CN=${IP:-localhost}" 2>/dev/null \
    || { echo "openssl fehlt oder ist fehlgeschlagen."; exit 1; }
    echo "$IP" > "$CERTDIR/ip"
  fi
  SCHEME=https
else
  SCHEME=http
fi

echo ""
echo "Demo läuft. Am Handy (im selben WLAN) öffnen:"
echo "  $SCHEME://${IP:-<IP-des-Rechners>}:$PORT"
echo ""
echo "Am Rechner selbst: $SCHEME://localhost:$PORT"
if [ $HTTPS = 1 ]; then
  echo ""
  echo "Hinweis: Das Zertifikat ist selbst signiert. Der Browser warnt einmal –"
  echo "  Chrome/Vanadium: 'Erweitert' -> 'Weiter zu ... (unsicher)'"
  echo "  Firefox:         'Erweitert' -> 'Risiko akzeptieren und fortfahren'"
fi
echo "Beenden mit Ctrl+C"
echo ""

cd "$ROOT/demo" || exit 1
if [ $HTTPS = 1 ]; then
  exec python3 - "$PORT" "$CERTDIR/cert.pem" "$CERTDIR/key.pem" <<'PY'
import http.server, ssl, sys
port, cert, key = int(sys.argv[1]), sys.argv[2], sys.argv[3]
srv = http.server.ThreadingHTTPServer(("0.0.0.0", port), http.server.SimpleHTTPRequestHandler)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(cert, key)
srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
try: srv.serve_forever()
except KeyboardInterrupt: pass
PY
else
  exec python3 -m http.server "$PORT" --bind 0.0.0.0
fi
