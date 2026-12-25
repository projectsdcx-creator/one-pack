#!/usr/bin/env bash
# One-time setup of a fresh Oracle Cloud Ampere A1 server (Ubuntu 24.04, ARM64).
# Run as the default "ubuntu" user, which has sudo:
#
#   curl -fsSLO https://raw.githubusercontent.com/<owner>/<repo>/main/deploy/server-setup.sh
#   sudo bash server-setup.sh "<deploy public key: ssh-ed25519 AAAA… github-actions-deploy>"
#
# Safe to run again. It:
#   1. installs updates, Docker Engine + Compose, age (backups) and unattended upgrades
#   2. opens 80/tcp, 443/tcp and 443/udp in the server's own iptables (Oracle's Ubuntu
#      image rejects everything except SSH, on top of the VCN security list)
#   3. adds a 2 GB swap file
#   4. creates the "deploy" user (SSH key only, in the docker group) for GitHub Actions
#   5. creates /opt/onepac owned by deploy
#   6. turns off SSH password and root login
#
# It does not touch secrets: the env files, GHCR login and backup key are manual steps
# (README, "First-time server setup").
set -euo pipefail

[[ $EUID -eq 0 ]] || { echo "Run with sudo." >&2; exit 1; }
deploy_key="${1:-}"
[[ -z "$deploy_key" || "$deploy_key" =~ ^ssh-(ed25519|rsa)\ [A-Za-z0-9+/=]+ ]] \
  || { echo "The argument must be an SSH public key (ssh-ed25519 AAAA…)." >&2; exit 1; }

arch="$(dpkg --print-architecture)"
[[ "$arch" == arm64 ]] || echo "!! Expected arm64 (Ampere A1), found $arch. The images are built for arm64." >&2

export DEBIAN_FRONTEND=noninteractive

echo "==> 1. Packages"
# A brand-new VM runs cloud-init and its own unattended upgrade at first boot, which hold
# the apt locks for a few minutes. Wait for them instead of failing on "Could not get lock".
if command -v cloud-init >/dev/null; then cloud-init status --wait >/dev/null || true; fi
for _ in $(seq 120); do
  fuser /var/lib/apt/lists/lock /var/lib/dpkg/lock /var/lib/dpkg/lock-frontend >/dev/null 2>&1 || break
  echo "   waiting for the first-boot package update to finish…"; sleep 5
done
apt_wait=(-o DPkg::Lock::Timeout=300)
apt-get "${apt_wait[@]}" update -q
apt-get "${apt_wait[@]}" upgrade -yq
apt-get "${apt_wait[@]}" install -yq ca-certificates curl gnupg age unattended-upgrades iptables-persistent netfilter-persistent
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> 2. Firewall (iptables; Oracle's image doesn't use ufw, so don't enable it)"
# Do this before Docker starts, so Docker's own chains never end up in rules.v4.
rules=/etc/iptables/rules.v4
for rule in "-p tcp -m state --state NEW -m tcp --dport 80 -j ACCEPT" \
            "-p tcp -m state --state NEW -m tcp --dport 443 -j ACCEPT" \
            "-p udp -m udp --dport 443 -j ACCEPT"; do
  # Live rules: insert just before the image's final REJECT in INPUT.
  if ! iptables -C INPUT $rule 2>/dev/null; then
    pos="$(iptables -L INPUT --line-numbers -n | awk '$2=="REJECT"{print $1; exit}')"
    if [[ -n "$pos" ]]; then iptables -I INPUT "$pos" $rule; else iptables -A INPUT $rule; fi
  fi
  # Saved rules: same place in the file, edited directly (no netfilter-persistent save).
  if [[ -f "$rules" ]] && ! grep -qF -- "-A INPUT $rule" "$rules"; then
    if grep -q -- "^-A INPUT -j REJECT" "$rules"; then
      sed -i "0,/^-A INPUT -j REJECT/s//-A INPUT $rule\n&/" "$rules"
    else
      sed -i "0,/^COMMIT/s//-A INPUT $rule\n&/" "$rules"
    fi
  fi
done
if [[ -f /etc/iptables/rules.v6 ]] && ! grep -q -- "--dport 443" /etc/iptables/rules.v6; then
  echo "   (IPv6 rules left as they are: the server is reached over IPv4 through Cloudflare.)"
fi

echo "==> 3. Docker Engine + Compose plugin"
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  echo "deb [arch=$arch signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get "${apt_wait[@]}" update -q
  apt-get "${apt_wait[@]}" install -yq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

echo "==> 4. Swap (2 GB)"
if ! swapon --show=NAME --noheadings | grep -q '^/swapfile$'; then
  [[ -f /swapfile ]] || fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -q -w vm.swappiness=10
echo 'vm.swappiness=10' > /etc/sysctl.d/99-onepac.conf

echo "==> 5. deploy user"
if ! id deploy >/dev/null 2>&1; then
  adduser --disabled-password --gecos "OnePac deploy" deploy
fi
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
if [[ -n "$deploy_key" ]] && ! grep -qF -- "$deploy_key" /home/deploy/.ssh/authorized_keys; then
  echo "$deploy_key" >> /home/deploy/.ssh/authorized_keys
fi
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys
touch /var/log/onepac-backup.log && chown deploy:deploy /var/log/onepac-backup.log

echo "==> 6. /opt/onepac"
install -d -o deploy -g deploy /opt/onepac /opt/onepac/deploy

echo "==> 7. SSH: keys only, no root login"
cat > /etc/ssh/sshd_config.d/60-onepac.conf <<'CONF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
CONF
sshd -t && { systemctl reload ssh || systemctl restart ssh; }

echo
echo "Done. Check: docker --version → $(docker --version)"
echo "Next (as deploy):  sudo -iu deploy"
echo "  1. docker login ghcr.io -u <github-user>      (token with read:packages only)"
echo "  2. create /opt/onepac/.env, .env.production, .env.staging (chmod 600)  — see README"
echo "  3. run the 'Build and deploy to staging' workflow on GitHub"
[[ -n "$deploy_key" ]] || echo "!! No deploy key given: add GitHub Actions' public key to /home/deploy/.ssh/authorized_keys."
