#!/usr/bin/env bash
# Moves the site from the temporary address to its own domain. Run ON THE VPS:
#   sudo bash switch-domain.sh example.cm
# Before running: the domain's DNS must point to this server (see DOMAIN.md, step 2).
# Safe to re-run. Touches only this site's nginx files and the emmvee-api service.
set -euo pipefail
NEW="${1:?usage: sudo bash switch-domain.sh <domain, without www>}"
OLD="soundtwin.naravid.com"
HERE="$(cd "$(dirname "$0")" && pwd)"
API=/var/www/emmvee-api
STAMP=$(date +%F-%H%M)

echo "1/5 nginx site for $NEW"
sed "s/__DOMAIN__/$NEW/g" "$HERE/nginx-site.conf.template" > "/etc/nginx/sites-available/$NEW"
ln -sf "/etc/nginx/sites-available/$NEW" "/etc/nginx/sites-enabled/$NEW"
nginx -t
systemctl reload nginx

echo "2/5 HTTPS certificate"
certbot --nginx --non-interactive --agree-tos --redirect -m "${CERT_EMAIL:-emmveeaei@gmail.com}" -d "$NEW" -d "www.$NEW"

echo "3/5 old address now redirects (keeps rider links and installed apps working)"
cp "/etc/nginx/sites-available/$OLD" "/root/$OLD.nginx.bak-$STAMP"
cat > "/etc/nginx/sites-available/$OLD" <<CONF
# Old temporary address: everything moves to https://$NEW (path and query kept; browsers keep the #rider key).
server {
    server_name $OLD;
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
nginx -t
systemctl reload nginx

echo "4/5 API: SITE_URL=https://$NEW"
cp "$API/.env" "$API/.env.bak-$STAMP"
if grep -q '^SITE_URL=' "$API/.env"; then sed -i "s|^SITE_URL=.*|SITE_URL=https://$NEW|" "$API/.env"; else echo "SITE_URL=https://$NEW" >> "$API/.env"; fi
systemctl restart emmvee-api
sleep 1
systemctl is-active emmvee-api

echo "5/5 check"
curl -fsS "https://$NEW/api/health" && echo
curl -s -o /dev/null -w "old address -> %{http_code} %{redirect_url}\n" "https://$OLD/"
echo "Done. Now finish DOMAIN.md step 4 (Fapshi dashboard)."
