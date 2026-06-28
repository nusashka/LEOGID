#!/bin/sh
set -eu

certificate=/etc/letsencrypt/live/leogid.bounceme.net/fullchain.pem
certificate_key=/etc/letsencrypt/live/leogid.bounceme.net/privkey.pem

if [ -s "$certificate" ] && [ -s "$certificate_key" ]; then
    echo "05-select-config.sh: TLS certificate found; enabling HTTPS"
    cp /etc/nginx/leogid/default-https.conf /etc/nginx/conf.d/default.conf
else
    echo "05-select-config.sh: TLS certificate not found; starting in HTTP mode"
    cp /etc/nginx/leogid/default-http.conf /etc/nginx/conf.d/default.conf
fi
