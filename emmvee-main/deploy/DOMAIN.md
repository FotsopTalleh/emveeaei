# Moving to the company domain

Today the site runs at `https://soundtwin.naravid.com` on the VPS `169.58.147.134`.
These steps move it to its own domain. The old address keeps working: it redirects to the new one,
so rider links and installed apps don't break.

## 1. Buy the domain
- Pick a name and buy it from any registrar (Namecheap, Cloudflare Registrar, or a `.cm` registrar).
- Check the trademark and social handles before buying.

## 2. Point the domain at the server
In Cloudflare (recommended, same as today): add the domain, then change the nameservers at the registrar
to the two Cloudflare gives you. Then add the DNS records:

| Type | Name | Value | Proxy |
|------|------|-------|-------|
| A | `@` | `169.58.147.134` | DNS only (grey) for now |
| A | `www` | `169.58.147.134` | DNS only (grey) for now |

Wait until `dig +short yourdomain.cm` shows `169.58.147.134`.

## 3. Switch the server
```bash
rsync -az deploy/ sterling@169.58.147.134:~/emmvee-deploy/
ssh sterling@169.58.147.134 'sudo bash ~/emmvee-deploy/switch-domain.sh yourdomain.cm'
```
The script:
1. adds the nginx site for the domain and `www`,
2. gets the HTTPS certificate (certbot),
3. turns the old address into a redirect (backs up its config to `/root/` first),
4. sets `SITE_URL` in the API `.env` (backs it up first) and restarts `emmvee-api`,
5. checks the new address and the redirect.

Then in Cloudflare turn both records to **Proxied** (orange) and set SSL/TLS to **Full (strict)**.

## 4. Fapshi dashboard
- Webhook URL: `https://yourdomain.cm/api/fapshi/webhook`
- If you set a webhook secret there, put the same value in `FAPSHI_WEBHOOK_SECRET` in `/var/www/emmvee-api/.env`.
- When the account is verified and live: set `FAPSHI_MODE=live` and the live keys in `.env`, then
  `sudo systemctl restart emmvee-api`. Never paste the keys in chat.

## 5. Email (business inbox)
- Completed deliveries are emailed to `BUSINESS_EMAIL` once `SMTP_*` is set in `.env` (see `server/.env.example`).
- Optional, with the domain: an address like `deliveries@yourdomain.cm` (Zoho Mail free, or Google Workspace)
  and `MAIL_FROM=Falcon Deliveries <deliveries@yourdomain.cm>`.

## 6. Check
- Open `https://yourdomain.cm`, start a delivery, pay with a sandbox number, rider takes it and marks it Done.
- Open a rider link that still has the old address: it should land on the new domain, signed in.
- `https://yourdomain.cm/api/health` shows `{"ok":true,...}`.
