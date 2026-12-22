#!/usr/bin/env bash
# Creates the server's env files in /opt/onepac, with the generated secrets filled in and
# the third-party keys left blank for you to paste in. Run on the server as "deploy":
#
#   cd /opt/onepac && deploy/init-env.sh <github-owner>      # e.g. projectsdcx-creator
#   deploy/init-env.sh --check                               # which values are still blank
#
# Never overwrites a file that exists. Generated values are written to the files only, never
# printed, except the staging password, which goes to ~/staging-password.txt (chmod 600) so you
# can put it in your password manager and delete it.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

# Values each file must have before the shop works. Names only; values are never shown.
required_app=(DATABASE_URL NEXT_PUBLIC_SITE_URL AUTH_SECRET STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET
  R2_PUBLIC_URL RESEND_API_KEY EMAIL_FROM ADMIN_ALERT_EMAIL)
required_compose=(APP_IMAGE MIGRATE_IMAGE POSTGRES_PASSWORD STAGING_POSTGRES_PASSWORD STAGING_BASIC_AUTH_HASH)

blank() { # file, names… → prints the names that are missing or empty
  local f=$1; shift
  for k in "$@"; do grep -qE "^$k=.+" "$f" 2>/dev/null || echo "$k"; done
}

check() {
  local any=0
  for f in .env .env.production .env.staging; do
    if [[ ! -f $f ]]; then echo "$f: missing"; any=1; continue; fi
    if [[ $f == .env ]]; then
      missing=$(blank "$f" "${required_compose[@]}")
      grep -q "replace.me" "$f" && missing="$missing STAGING_BASIC_AUTH_HASH(placeholder)"
    else
      missing=$(blank "$f" "${required_app[@]}")
    fi
    if [[ -n $missing ]]; then echo "$f still needs: $(echo $missing)"; any=1; else echo "$f: complete"; fi
    [[ $(stat -c %a "$f") == 600 ]] || echo "  ! $f should be chmod 600"
  done
  return $any
}

if [[ ${1:-} == --check ]]; then check; exit $?; fi

owner="${1:?usage: deploy/init-env.sh <github-owner> | --check}"
[[ $owner =~ ^[A-Za-z0-9-]+$ ]] || { echo "GitHub owner names are letters, digits and dashes." >&2; exit 2; }
owner="${owner,,}"
command -v openssl >/dev/null || { echo "openssl is missing (apt install openssl)." >&2; exit 1; }

hex() { openssl rand -hex 24; }
b64() { openssl rand -base64 32 | tr -d '\n'; }

# ── Compose variables ────────────────────────────────────────────────────────
if [[ -f .env ]]; then
  echo "• .env exists, left as it is"
else
  hash="'\$2a\$14\$replace.me'"
  login="the staging login is a placeholder: Docker isn't running, see README to hash one"
  if command -v docker >/dev/null && docker info >/dev/null 2>&1; then
    pass="$(openssl rand -base64 18 | tr -d '/+=\n')"
    hash="'$(docker run --rm caddy:2.10-alpine caddy hash-password --plaintext "$pass")'"
    printf 'staging.onepac.shop\nuser: onepac\npassword: %s\n' "$pass" > ~/staging-password.txt
    chmod 600 ~/staging-password.txt
    login="the staging login generated"
  fi
  cat > .env <<EOF
# Compose variables (deploy/compose.env.example). Created by deploy/init-env.sh.
APP_IMAGE=ghcr.io/$owner/onepac-shop
MIGRATE_IMAGE=ghcr.io/$owner/onepac-shop-migrate
APP_TAG=unset
STAGING_TAG=unset
POSTGRES_PASSWORD=$(hex)
STAGING_POSTGRES_PASSWORD=$(hex)
STAGING_BASIC_AUTH_USER=onepac
STAGING_BASIC_AUTH_HASH=$hash
EOF
  echo "• .env created (database passwords generated; $login)"
fi

pg_pass() { grep -E "^$1=" .env | cut -d= -f2-; }

app_env() { # target, db host, password variable, site url
  local file=".env.$1"
  if [[ -f $file ]]; then echo "• $file exists, left as it is"; return; fi
  local stripe_note="test keys (sk_test_…, pk_test_…)"
  [[ $1 == production ]] && stripe_note="LIVE keys, in OnePac's Stripe account"
  cat > "$file" <<EOF
# $1 app environment (.env.example explains each value). Created by deploy/init-env.sh.
DATABASE_URL=postgresql://onepac:$(pg_pass "$3")@$2:5432/onepac
NEXT_PUBLIC_SITE_URL=$4
AUTH_SECRET=$(b64)
SENTRY_ENVIRONMENT=$1

# Stripe: $stripe_note. Webhook endpoint: $4/api/stripe/webhook
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# Cloudflare R2 (README, "Cloudflare R2")
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_URL=

# Email (Resend, with onepac.shop verified)
RESEND_API_KEY=
EMAIL_FROM=OnePac <orders@onepac.shop>
ADMIN_ALERT_EMAIL=

# Monitoring (optional)
SENTRY_DSN=
EOF
  [[ $1 == staging ]] && printf '\n# Style page for reviews\nENABLE_STYLEGUIDE=true\n' >> "$file"
  echo "• $file created (database URL and AUTH_SECRET filled in)"
}

app_env production db POSTGRES_PASSWORD https://onepac.shop
app_env staging db-staging STAGING_POSTGRES_PASSWORD https://staging.onepac.shop
chmod 600 .env .env.production .env.staging

echo
[[ -f ~/staging-password.txt ]] && echo "Staging login saved to ~/staging-password.txt: store it, then: shred -u ~/staging-password.txt"
echo "Paste the remaining keys with:  nano .env.staging   (and .env.production at launch)"
echo
check || true
