# OnePac shop

Custom-coded print-on-demand shop for [OnePac](https://onepac.shop) (Zürich), replacing WordPress/WooCommerce. Includes a 3D Design Studio.

- **Project brief and hard rules:** [`CLAUDE.md`](CLAUDE.md). Read it first.
- **Architecture plan:** `docs/architecture.md` (TODO: export from the architecture artifact into this repo).
- **Decision log:** [`docs/decisions.md`](docs/decisions.md)
- **Launch runbook:** [`docs/launch.md`](docs/launch.md)

Stack: Next.js 16 (App Router) · TypeScript strict · Tailwind 4 · PostgreSQL + Prisma 7 · zod · Vitest · pnpm · Docker Compose + Caddy on an Oracle Cloud Ampere A1 (ARM64) server, behind Cloudflare.

---

## Local development

Requirements: Node 22+, pnpm 10 (`corepack enable`), PostgreSQL 16+ (local install, or Docker as below).

```bash
pnpm install                 # also runs `prisma generate`
cp .env.example .env         # then fill in DATABASE_URL and AUTH_SECRET (below)
```

In `.env`, set `DATABASE_URL` (e.g. `postgresql://onepac:onepac@localhost:5432/onepac` for the Docker command below) and `AUTH_SECRET` (staff sign-in needs it; generate one with `openssl rand -base64 32`). Everything else can stay empty for local work.

Start a throwaway Postgres if you don't have one:

```bash
docker run -d --name onepac-pg -p 5432:5432 -e POSTGRES_USER=onepac -e POSTGRES_PASSWORD=onepac -e POSTGRES_DB=onepac postgres:17-alpine
```

```bash
pnpm db:migrate              # apply migrations (and create new ones after schema changes)
pnpm db:seed                 # garments, colours, sizes, shipping, settings + 3 themes / 5 sample designs
pnpm dev                     # http://localhost:3000, health check at /api/health
```

Without the service keys, development uses local stand-ins, so the whole shop works offline:

- **Files** (uploads, print files, catalogue images) go to `.data/storage`.
- **Payments** use a fake payment page instead of Stripe. As in production, the order is created only by a signed webhook. To pay a test order, set `STRIPE_WEBHOOK_SECRET=whsec_local_dev_only` in `.env` (any `whsec_…` value), go through checkout, then run `pnpm dev:pay`. The confirmation page then shows the order.
- **Emails** are written to `.data/mail` as files.

First staff account (admin at `/admin`): run this, open the printed link, set a password and scan the QR code with an authenticator app:

```bash
pnpm admin:invite you@example.com "Your Name" OWNER
```

The real catalogue (505 designs) needs the WooCommerce read-only key in `.env`. Then run `pnpm migrate:woo fetch`, `apply` and `images --local` (see [scripts/migrate-woo/README.md](scripts/migrate-woo/README.md)). Without it you get the seed's sample designs.

| Script                     | What it does                                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm check`               | typecheck + lint + format check + unit tests. Run before every commit.                          |
| `pnpm test` / `test:watch` | Vitest unit tests                                                                               |
| `pnpm test:e2e`            | Playwright browser + accessibility tests (run `pnpm build` first)                               |
| `pnpm format`              | Prettier (with Tailwind class sorting)                                                          |
| `pnpm db:migrate`          | `prisma migrate dev`                                                                            |
| `pnpm db:deploy`           | `prisma migrate deploy` (CI / production)                                                       |
| `pnpm db:seed`             | idempotent seed; safe to re-run                                                                 |
| `pnpm migrate:woo …`       | WooCommerce migration, see [scripts/migrate-woo/README.md](scripts/migrate-woo/README.md)       |
| `pnpm db:studio`           | Prisma Studio                                                                                   |
| `pnpm launch:check`        | what still blocks launch (`--target staging`, `--online`), see [docs/launch.md](docs/launch.md) |

### Layout

```
prisma/              schema, migrations, seed
src/app/             routes (App Router)
src/lib/             server and shared logic: db, env, money, sku, dpi, settings
src/components/      UI primitives (ui/), layout, product card; see /styleguide
src/content/         all user-facing strings (English now, German later)
e2e/                 Playwright tests
src/generated/       Prisma client (generated, git-ignored)
deploy/              server scripts: deploy, rollback, backup, restore + env templates
.github/workflows/   CI, build → GHCR → staging, manual production deploy
```

Conventions: money is integer Rappen (`4999` = CHF 49.99), VAT is basis points from settings (`810` = 8.1%), lengths are millimetres. Placeholders waiting on OnePac are marked `TODO(onepac): …` (`grep -rn "TODO(onepac)"`).

---

## Environment variables

App variables are listed and explained in [`.env.example`](.env.example) and validated at startup by `src/lib/env.ts`. Secrets live only in `.env` files on your machine or the server, never in git, logs or chat.

| File                            | Where        | Purpose                                                                                                    |
| ------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| `.env`                          | your machine | local dev (from `.env.example`)                                                                            |
| `/opt/onepac/.env`              | server       | Compose variables: image names, tags, DB passwords, staging basic auth (from `deploy/compose.env.example`) |
| `/opt/onepac/.env.production`   | server       | production app env (from `.env.example`)                                                                   |
| `/opt/onepac/.env.staging`      | server       | staging app env (Stripe **test** keys)                                                                     |
| `/opt/onepac/deploy/backup.env` | server       | backup bucket credentials + age public key (from `deploy/backup.env.example`)                              |

`NEXT_PUBLIC_*` values are baked into the image at build time (set the `NEXT_PUBLIC_SITE_URL` repo variable if it should differ from `https://onepac.shop`).

---

## Deploy

```
push to main ──► CI ──► build app + migrate images ──► GHCR (tag = commit SHA) ──► deploy to staging
Actions ▸ "Deploy to production" ▸ enter a SHA that's on staging ──► deploy to production
```

`deploy/deploy.sh <production|staging> <sha>` runs on the server: pull images → start DB → run migrations → swap the app container → wait for `/api/health` → reload Caddy. If the new app isn't healthy within 120 s it switches back to the previous tag and the workflow fails. The server never builds anything.

Manual rollback (on the server):

```bash
cd /opt/onepac && deploy/rollback.sh production
```

Migrations are **not** rolled back, so write them backward compatible: add columns first, deploy, then drop old ones in a later release.

### GitHub settings

- **Repository secrets:** `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` (private key of a deploy-only key pair), `DEPLOY_KNOWN_HOSTS` (output of `ssh-keyscan -t ed25519 <host>`). Until `DEPLOY_HOST` is set, pushes to `main` still run CI and publish images but skip the staging deploy.
- **Variables** (optional): `DEPLOY_PATH` (default `/opt/onepac`), `NEXT_PUBLIC_SITE_URL`.
- **Environments:** create `staging` and `production`; give `production` required reviewers.

### First-time server setup (Oracle Cloud Always Free, Ampere A1)

The server is an Oracle Cloud **Ampere A1** VM: ARM64, 2 OCPU, 12 GB RAM, Ubuntu 24.04, home region **Zurich (eu-zurich-1)**. Images are built for `linux/arm64` on GitHub's ARM runner.

1. **Account.** Sign up at cloud.oracle.com with home region Zurich (it can't be changed later). Then upgrade to **Pay As You Go**: Always Free resources stay free, but idle Always Free VMs on free-only accounts can be reclaimed, and A1 capacity is easier to get. Set a budget alert at CHF 1.
2. **VM.** Quickest: in Oracle Cloud Shell run `deploy/oci-create-server.sh` (it creates the network, firewall rules, the VM and a reserved IP, and retries while Zurich has no free A1 capacity). By hand: Compute → Instances → Create: image _Canonical Ubuntu 24.04_ (aarch64), shape _VM.Standard.A1.Flex_ with 2 OCPU / 12 GB, boot volume 100 GB, your own SSH key. If it says "Out of capacity", try another availability domain or try again later. Under Networking → IP addresses, make the public IP **reserved** so it survives a stop/start.
3. **Cloud firewall.** Networking → the VCN → Security list → add ingress rules from `0.0.0.0/0` for TCP 80, TCP 443 and UDP 443. (Optional, once Cloudflare proxies everything: allow 80/443 from Cloudflare's IP ranges only.)
4. **Server.** Generate a deploy-only key pair on your own machine (`ssh-keygen -t ed25519 -f onepac-deploy -C github-actions-deploy`; in Oracle Cloud Shell, whose FIPS mode refuses ed25519, use `-t rsa -b 4096`), then on the server as `ubuntu`:

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/<owner>/<repo>/main/deploy/server-setup.sh
   ```

   ```bash
   sudo bash server-setup.sh "$(cat onepac-deploy.pub)"   # or paste the public key in quotes
   ```

   On a brand-new VM it first waits for Ubuntu's first-boot package update to finish. It installs Docker and `age`, opens 80/443 in the server's own iptables (Oracle's Ubuntu image blocks them even when the security list allows them; don't enable `ufw`), adds 2 GB swap, creates the `deploy` user and `/opt/onepac`, and turns off SSH passwords. Safe to run again. For a private repo, copy the script over with `scp` instead of `curl`.

5. As `deploy` (`sudo -iu deploy`), log in to GHCR once with a fine-grained token that has `read:packages` only: `docker login ghcr.io -u <github-user>`.
6. Create the env files: `cd /opt/onepac && deploy/init-env.sh <github-owner>`. It writes `.env`, `.env.production` and `.env.staging` (`chmod 600`) with the database passwords, `AUTH_SECRET`s and the staging login generated, and the Stripe, R2 and Resend keys left blank. Paste those in with `nano`, or put them in the repository secrets and run the **Staging: set keys** workflow (it copies `R2_*`, `STAGING_STRIPE_*` and `STAGING_RESEND_API_KEY` into `.env.staging` without printing them). `deploy/init-env.sh --check` lists what's still empty (names only). The staging password is in `~/staging-password.txt`: store it and `shred -u` the file. `deploy/backup.env` is set up separately (see Backups). The files aren't on the server until the first deploy has copied `deploy/`, so for the very first time copy the script over with `scp`.
7. **GitHub:** set the repository secrets from "GitHub settings" (`DEPLOY_HOST` = the reserved IP, `DEPLOY_USER=deploy`, `DEPLOY_SSH_KEY` = the private `onepac-deploy` key, `DEPLOY_KNOWN_HOSTS` = `ssh-keyscan -t ed25519 <ip>`).
8. **Cloudflare:** A records for `onepac.shop`, `www`, `staging` → the reserved IP. Start them as **DNS only** (grey cloud) so Caddy can get its certificates, check `https://staging.onepac.shop` works, then switch them to **Proxied** and set SSL/TLS mode to **Full (strict)**. Until the `staging` record exists, staging can answer on a temporary name: set `STAGING_HOSTS=staging.onepac.shop, <ip-with-dashes>.sslip.io` in `/opt/onepac/.env` (sslip.io resolves that name to the IP; no account needed) and redeploy or run `docker compose up -d caddy`. Set `APP_URL` to the same temporary address (workflow **Staging: set keys**, input `app_url`) so Stripe returns customers there and emails link there; canonical tags keep pointing at onepac.shop.
9. Run the **Build and deploy to staging** workflow. For production, run **Deploy to production**. After the first production deploy, load reference data:

   ```bash
   cd /opt/onepac && docker compose --profile tools run --rm migrate prisma db seed
   ```

Staging is under the `staging` profile. Stop it after launch with `docker compose --profile staging stop app-staging db-staging`.

---

## Stripe (payments)

Stripe Checkout (hosted). Orders are created only by the signed webhook; the success page never creates one.

1. **Account:** country **Switzerland** (TWINT needs a Swiss account), currency CHF. Staging uses **test mode** keys; production gets OnePac's **live** keys at launch.
2. **Payment methods** (Dashboard → Settings → Payment methods): turn on Cards, TWINT and PayPal; Apple Pay and Google Pay come with cards. The code doesn't list methods, so Checkout shows whatever is on here for CHF.
3. **Webhook** (Dashboard → Developers → Webhooks → Add destination): URL `https://<site>/api/stripe/webhook` (staging's Caddy lets this one path through without the basic-auth login), events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`. Its signing secret (`whsec_…`) is `STRIPE_WEBHOOK_SECRET`.
4. **Keys:** `STRIPE_SECRET_KEY` (`sk_test_…`/`sk_live_…`), `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_…`, not needed by hosted Checkout but checked by the launch check). For staging, add them as repository secrets `STAGING_STRIPE_SECRET_KEY`, `STAGING_STRIPE_PUBLISHABLE_KEY`, `STAGING_STRIPE_WEBHOOK_SECRET` and run **Staging: set keys**.
5. **Test:** pay with Stripe's test card `4242 4242 4242 4242` (any future date, any CVC) or test TWINT; the order appears in admin as Paid and the confirmation email goes out.

## Cloudflare R2 (uploads and catalogue images)

One bucket for site files (`R2_BUCKET`), exposed through a custom domain (`R2_PUBLIC_URL`, e.g. `https://files.onepac.shop`). Backups use a **separate** bucket (see below).

Browsers upload studio images (and staff upload artwork and 3D models) straight to R2 with presigned URLs, and the studio draws R2 images on a canvas and loads the garment's 3D model from R2, so the bucket needs a CORS rule (R2 → bucket → Settings → CORS policy):

```json
[
  {
    "AllowedOrigins": ["https://onepac.shop", "https://staging.onepac.shop", "http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

The API token for the app needs **Object Read & Write** on this bucket only. Without `R2_*` variables, development and tests store files under `.data/` instead.

## Backups

Nightly encrypted `pg_dump` to a separate R2 bucket, kept 30 days. On top, give the boot volume an Oracle backup policy (Block Storage → Boot volumes → Backup policy; Always Free includes 5 volume backups, so keep a weekly policy with few copies).

1. Create an R2 bucket `onepac-backups` and an API token scoped to it (Object Read & Write).
2. Add a lifecycle rule on the bucket: delete objects with prefix `postgres/` after 30 days.
3. Generate a key pair **on your own machine**: `age-keygen -o onepac-backup.key`. Store the key file in the password manager. Put only the public key (`age1…`) in `backup.env`.
4. Add a crontab entry for `deploy`:

   ```
   15 2 * * * /opt/onepac/deploy/backup.sh >> /var/log/onepac-backup.log 2>&1
   ```

   Optionally set `BACKUP_HEARTBEAT_URL` so a missed backup raises an alert.

### Restore from backup

1. Download the backup you want (see the comment at the top of `deploy/restore.sh`) and copy the age private key to the server temporarily.
2. **Rehearse on staging first:**

   ```bash
   cd /opt/onepac && docker compose --profile staging up -d db-staging
   ```

   ```bash
   deploy/restore.sh onepac-<timestamp>.dump.age ~/onepac-backup.key db-staging --yes-overwrite
   ```

3. For production, stop the app, restore, and start it again:

   ```bash
   docker compose stop app
   ```

   ```bash
   deploy/restore.sh onepac-<timestamp>.dump.age ~/onepac-backup.key db --yes-overwrite
   ```

   ```bash
   docker compose up -d app
   ```

4. Delete the private key from the server: `shred -u ~/onepac-backup.key`.

Restores run in a single transaction, so a failed restore leaves the database unchanged.

### Test a backup (monthly, and before launch)

On a machine with Docker, `age`, the private key and `deploy/backup.env`:

```bash
deploy/verify-backup.sh ~/onepac-backup.key latest
```

It fails if the newest backup is older than 36 hours, restores it into a throwaway Postgres container (never the live database) and checks the shop's tables hold data.
