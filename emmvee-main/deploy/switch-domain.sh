#!/usr/bin/env bash
# Moves the site from the temporary address to its own domain. Run ON THE VPS:
#   sudo bash switch-domain.sh example.cm
# Before running: the domain's DNS must point to this server (see DOMAIN.md, step 2).
# Safe to re-run. Touches only this site's nginx files and the emmvee-api service. Other sites on this nginx
# are never affected: if a config test fails, this site's change is undone before anything is reloaded.
# Result: https://<domain> is the one address; http:// and www. redirect to it, and browsers are told (HSTS)
# to always use https.
set -euo pipefail
NEW="${1:?usage: sudo bash switch-domain.sh <domain, without www>}"
OLD="soundtwin.naravid.com"
HERE="$(cd "$(dirname "$0")" && pwd)"
API=/var/www/emmvee-api
STAMP=$(date +%F-%H%M)

echo "1/5 nginx site for $NEW"
sed "s/__DOMAIN__/$NEW/g" "$HERE/nginx-site.conf.template" > "/etc/nginx/sites-available/$NEW"
ln -sf "/etc/nginx/sites-available/$NEW" "/etc/nginx/sites-enabled/$NEW"
if ! nginx -t; then
  rm -f "/etc/nginx/sites-enabled/$NEW"
  echo "nginx config test failed: the $NEW site was switched off again, nothing reloaded." >&2
  exit 1
fi
systemctl reload nginx

echo "2/5 HTTPS certificate (and http:// -> https:// redirect)"
certbot --nginx --non-interactive --agree-tos --redirect -m "${CERT_EMAIL:-emmveeaei@gmail.com}" -d "$NEW" -d "www.$NEW"

echo "3/5 old address now redirects (keeps rider links and installed apps working)"
cp "/etc/nginx/sites-available/$OLD" "/root/$OLD.nginx.bak-$STAMP"
cat > "/etc/nginx/sites-available/$OLD" <<CONF
# Old temporary address: pages move to https://$NEW (path and query kept; browsers keep the #rider key).
# /api/ still answers here: payment webhooks (Fapshi, Notch Pay) are POSTs and are not resent after a
# redirect, and pages still open on the old address keep polling their delivery until they reload.
server {
    server_name $OLD;
    include snippets/cloudflare-realip.conf;
    location ^~ /api/ {
        proxy_pass http://127.0.0.1:3071;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 30s;
        client_max_body_size 64k;
    }
    location / { return 301 https://$NEW\$request_uri; }
    listen [::]:443 ssl;
    listen 443 ssl;
    ssl_certificate /etc/letsencrypt/live/$OLD/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$OLD/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;
}
server {
    listen 80;
    listen [::]:80;
    server_name $OLD;
    return 301 https://$NEW\$request_uri;
}
CONF
if ! nginx -t; then
  cp "/root/$OLD.nginx.bak-$STAMP" "/etc/nginx/sites-available/$OLD"
  echo "nginx config test failed: the old address config was restored, nothing reloaded." >&2
  exit 1
fi
systemctl reload nginx

echo "4/5 API: SITE_URL=https://$NEW"
cp "$API/.env" "$API/.env.bak-$STAMP"
if grep -q '^SITE_URL=' "$API/.env"; then sed -i "s|^SITE_URL=.*|SITE_URL=https://$NEW|" "$API/.env"; else echo "SITE_URL=https://$NEW" >> "$API/.env"; fi
systemctl restart emmvee-api
for _ in $(seq 20); do curl -fs http://127.0.0.1:3071/api/health >/dev/null && break; sleep 0.5; done  # wait until it listens
systemctl is-active emmvee-api

echo "5/5 check"
curl -fsS "https://$NEW/api/health" && echo
curl -s -o /dev/null -w "http://$NEW -> %{http_code} %{redirect_url}\n" "http://$NEW/"
curl -s -o /dev/null -w "https://www.$NEW -> %{http_code} %{redirect_url}\n" "https://www.$NEW/"
curl -s -o /dev/null -w "old address -> %{http_code} %{redirect_url}\n" "https://$OLD/"
curl -sI "https://$NEW/" | grep -i '^strict-transport-security' || echo "WARNING: no HSTS header on https://$NEW/"
echo "Done. Now finish DOMAIN.md steps 4 and 4b (Fapshi and Notch Pay dashboards)."
