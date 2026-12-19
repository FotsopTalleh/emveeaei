#!/usr/bin/env bash
# Puts payment keys into the server's settings and restarts the deliveries server.
# Run it on your Mac, in Terminal, from the emmvee-main folder:
#   bash deploy/set-payment-keys.sh
# Secret keys you paste stay hidden on screen and only travel to your own server, over SSH.
set -euo pipefail
SERVER="sterling@169.58.147.134"
ENV_FILE="/var/www/emmvee-api/.env"
SITE="https://emmvee-aei.com"
HERE="$(cd "$(dirname "$0")" && pwd)"

ask() { local v; read -r -p "$1" v; printf '%s' "$v"; }
ask_hidden() { local v; read -r -s -p "$1" v; echo >&2; printf '%s' "$v"; }
stop() { printf '\n%s\nNothing was changed.\n' "$1" >&2; exit 1; }

echo
echo "Which payment keys do you want to set?"
echo "  1) Fapshi    - MTN Mobile Money and Orange Money"
echo "  2) Notch Pay - cards (Visa / Mastercard)"
choice=$(ask "Type 1 or 2, then press Enter: ")
echo
mode=$(ask "Real money or test? Type live or sandbox, then press Enter: ")
if [[ $mode != live && $mode != sandbox ]]; then stop "Please type exactly: live  or  sandbox"; fi

pairs=()
case "$choice" in
  1)
    user=$(ask "Paste the Fapshi API User, then press Enter: ")
    key=$(ask_hidden "Paste the Fapshi API Key (it stays hidden), then press Enter: ")
    if [[ -z $user || -z $key ]]; then stop "Both the API User and the API Key are needed."; fi
    pairs=("FAPSHI_MODE" "$mode" "FAPSHI_API_USER" "$user" "FAPSHI_API_KEY" "$key")
    ;;
  2)
    pk=$(ask "Paste the Notch Pay Public key (starts with pk_), then press Enter: ")
    if [[ $pk != pk* ]]; then stop "That doesn't look like a Notch Pay public key: it should start with pk_ (not sk_)."; fi
    if [[ $mode == live && $pk == pk_test* ]]; then stop "That is a sandbox key (pk_test...), but you chose live. Use the key from Production mode."; fi
    if [[ $mode == sandbox && $pk != pk_test* ]]; then stop "You chose sandbox, but that is not a sandbox key (pk_test...). Switch Notch Pay to Sandbox and copy the key again."; fi
    hk=$(ask_hidden "Paste the webhook Hash key, or just press Enter to skip (it stays hidden): ")
    pairs=("NOTCHPAY_MODE" "$mode" "NOTCHPAY_PUBLIC_KEY" "$pk")
    if [[ -n $hk ]]; then pairs+=("NOTCHPAY_HASH_KEY" "$hk"); fi
    ;;
  *) stop "Please type 1 or 2." ;;
esac

echo
echo "Saving on the server and restarting the deliveries server..."
rsync -az "$HERE/env-set.cjs" "$SERVER:~/emmvee-deploy/env-set.cjs"
for ((i = 0; i < ${#pairs[@]}; i += 2)); do printf '%s\t%s\n' "${pairs[i]}" "${pairs[i + 1]}"; done |
  ssh "$SERVER" "node ~/emmvee-deploy/env-set.cjs $ENV_FILE && sudo systemctl restart emmvee-api && sleep 2 && systemctl is-active emmvee-api"
echo
echo "The server now reports:"
curl -s "$SITE/api/health"
echo
echo
echo "Look for \"payments\":\"live\" (Fapshi) or \"cards\":\"$mode\" (Notch Pay, once the card update is deployed)."
