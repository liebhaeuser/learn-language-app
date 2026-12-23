#!/bin/bash
# Erzeugt das selbst signierte Zertifikat in .certs/ (für HTTPS am Handy) und sagt, wie die App gestartet wird.
# Aufruf:  ./serve.sh --https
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
if [ $HTTPS = 1 ]; then
  echo "Zertifikat für ${IP:-localhost} liegt in .certs/. Jetzt starten:  pnpm dev:https"
  echo "Am Handy (selbes WLAN): https://${IP:-<IP-des-Rechners>}:5173  (Browser warnt einmal wegen des selbst signierten Zertifikats)"
else
  echo "Ohne Zertifikat:  pnpm dev   ->  http://${IP:-<IP-des-Rechners>}:5173"
  echo "Mit HTTPS (Piper-Stimmen, Kamera, Sensoren):  ./serve.sh --https"
fi
