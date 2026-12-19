# Moving to the company domain: emmvee-aei.com

Today the site runs at `https://soundtwin.naravid.com` on the VPS `169.58.147.134`.
These steps move it to **emmvee-aei.com**. The old address keeps working: pages redirect to the new one
(rider links and installed apps don't break) and its `/api/` keeps answering, so payment webhooks and
pages still open on the old address finish normally.

## 1. Buy the domain (done)
- `emmvee-aei.com`, registered 2026-12-19 at Cloudflare Registrar; the zone is already on Cloudflare.

## 2. Point the domain at the server
In the Cloudflare dashboard: emmvee-aei.com > DNS > Records > Add record. Add both:

| Type | Name | Value | Proxy |
|------|------|-------|-------|
| A | `@` | `169.58.147.134` | DNS only (grey) for now |
| A | `www` | `169.58.147.134` | DNS only (grey) for now |

Wait until `dig +short emmvee-aei.com` shows `169.58.147.134`.

## 3. Switch the server
```bash
rsync -az deploy/ sterling@169.58.147.134:~/emmvee-deploy/
ssh sterling@169.58.147.134 'sudo bash ~/emmvee-deploy/switch-domain.sh emmvee-aei.com'
```
The script:
1. adds the nginx site for the domain and `www`,
2. gets the HTTPS certificate (certbot),
3. turns the old address into a redirect, keeping its `/api/` working (backs up its config to `/root/` first),
4. sets `SITE_URL` in the API `.env` (backs it up first) and restarts `emmvee-api`,
5. checks the new address and the redirect.

Result: **https://emmvee-aei.com is the one address.** `http://` and `www.` redirect to it, and browsers are told
(HSTS, one year) to always use https.

Then in Cloudflare:
- DNS: turn both records to **Proxied** (orange cloud).
- SSL/TLS > Overview: **Full (strict)** (never Flexible: that would send traffic to the server unencrypted
  and loop on the redirect).
- SSL/TLS > Edge Certificates: **Always Use HTTPS** on, **Automatic HTTPS Rewrites** on.

## 4. Fapshi dashboard
- Webhook URL: `https://emmvee-aei.com/api/fapshi/webhook`
- If you set a webhook secret there, put the same value in `FAPSHI_WEBHOOK_SECRET` in `/var/www/emmvee-api/.env`.
- When the account is verified and live: set `FAPSHI_MODE=live` and the live keys in `.env`, then
  `sudo systemctl restart emmvee-api`. Never paste the keys in chat.

## 4b. Notch Pay dashboard (card payments)
- Cards (Visa / Mastercard) go through Notch Pay; Fapshi stays for Mobile Money.
- Account and keys: business.notchpay.co > Settings > API Keys. In `/var/www/emmvee-api/.env` set
  `NOTCHPAY_MODE=sandbox` (or `live`), `NOTCHPAY_PUBLIC_KEY` and `NOTCHPAY_HASH_KEY`, then
  `sudo systemctl restart emmvee-api`. Never paste the keys in chat.
- Webhook URL: `https://emmvee-aei.com/api/notchpay/webhook` (events: payment.complete, payment.failed,
  payment.canceled, payment.expired).
- `https://emmvee-aei.com/api/health` shows `"cards":"sandbox"` or `"live"` once it is on.

## 5. Email (business inbox)
- Completed deliveries are emailed to `BUSINESS_EMAIL` once `SMTP_*` is set in `.env` (see `server/.env.example`).
- Optional, with the domain: an address like `deliveries@emmvee-aei.com`. To receive mail there for free, use
  Cloudflare Email Routing (forwards to the Gmail inbox); to send from it, Zoho Mail free or Google Workspace,
  then `MAIL_FROM=Falcon Deliveries <deliveries@emmvee-aei.com>`.

## 6. Check
- Open `https://emmvee-aei.com`, start a delivery, pay with a sandbox number, rider takes it and marks it Done.
- Open a rider link that still has the old address: it should land on the new domain, signed in.
- `https://emmvee-aei.com/api/health` shows `{"ok":true,...}`.
