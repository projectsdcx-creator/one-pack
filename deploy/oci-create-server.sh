#!/usr/bin/env bash
# Creates OnePac's server on Oracle Cloud Always Free. Run it in Oracle Cloud Shell (top bar →
# Developer tools → Cloud Shell), which is already signed in to the account:
#
#   curl -fsSLO https://raw.githubusercontent.com/<owner>/<repo>/main/deploy/oci-create-server.sh
#   bash oci-create-server.sh
#
# It makes, or finds by name if they exist (safe to run again):
#   - an SSH key pair in ~/.ssh/onepac (Cloud Shell keeps its home folder)
#   - a network (VCN, internet gateway, route, public subnet) whose firewall allows
#     SSH (22), HTTP (80) and HTTPS (443 TCP + UDP)
#   - the server: Ampere A1 (ARM64), 2 OCPU, 12 GB, Ubuntu 24.04, 100 GB disk
#   - a reserved public IP attached to it, so the address survives a stop/start
#
# Settings (environment variables): NAME (onepac), OCPUS (2), MEM (12), DISK (100),
# RETRIES (40) and RETRY_WAIT (90 s) while Oracle has no free capacity,
# COMPARTMENT_OCID (default: the tenancy root).
set -euo pipefail

NAME=${NAME:-onepac}
C=${COMPARTMENT_OCID:-${OCI_TENANCY:-}}
OCPUS=${OCPUS:-2}
MEM=${MEM:-12}
DISK=${DISK:-100}
KEY=$HOME/.ssh/$NAME
SHAPE=VM.Standard.A1.Flex
[[ -n $C ]] || { echo "No compartment: run this in Oracle Cloud Shell, or set COMPARTMENT_OCID." >&2; exit 1; }
command -v oci >/dev/null || { echo "The oci command is missing: run this in Oracle Cloud Shell." >&2; exit 1; }

say() { printf '\n==> %s\n' "$*"; }
# Prints a value from `oci … --query … --raw-output`, or nothing when there is none.
val() { local v; v=$(oci "$@" --raw-output 2>/dev/null || true); [[ $v == null ]] && v=""; printf '%s' "$v"; }

say "SSH key"
if [[ ! -f $KEY ]]; then
  mkdir -p ~/.ssh && chmod 700 ~/.ssh
  # RSA: Cloud Shell runs in FIPS mode, which refuses ed25519 keys.
  ssh-keygen -t rsa -b 4096 -N "" -C "$NAME-admin" -f "$KEY" -q
  echo "created $KEY (private key stays in Cloud Shell)"
else
  echo "using $KEY"
fi

say "Network"
vcn=$(val network vcn list -c "$C" --display-name "$NAME-vcn" --lifecycle-state AVAILABLE --query 'data[0].id')
if [[ -z $vcn ]]; then
  vcn=$(oci network vcn create -c "$C" --cidr-block 10.0.0.0/16 --display-name "$NAME-vcn" --dns-label "$NAME" \
    --wait-for-state AVAILABLE --query data.id --raw-output)
  echo "created VCN"
fi
igw=$(val network internet-gateway list -c "$C" --vcn-id "$vcn" --query 'data[0].id')
if [[ -z $igw ]]; then
  igw=$(oci network internet-gateway create -c "$C" --vcn-id "$vcn" --is-enabled true --display-name "$NAME-igw" \
    --wait-for-state AVAILABLE --query data.id --raw-output)
  echo "created internet gateway"
fi
rt=$(oci network vcn get --vcn-id "$vcn" --query 'data."default-route-table-id"' --raw-output)
oci network route-table update --rt-id "$rt" --force \
  --route-rules "[{\"destination\":\"0.0.0.0/0\",\"destinationType\":\"CIDR_BLOCK\",\"networkEntityId\":\"$igw\"}]" >/dev/null
sl=$(oci network vcn get --vcn-id "$vcn" --query 'data."default-security-list-id"' --raw-output)
tcp() { printf '{"source":"0.0.0.0/0","protocol":"6","tcpOptions":{"destinationPortRange":{"min":%s,"max":%s}}}' "$1" "$1"; }
ingress="[$(tcp 22),$(tcp 80),$(tcp 443),
  {\"source\":\"0.0.0.0/0\",\"protocol\":\"17\",\"udpOptions\":{\"destinationPortRange\":{\"min\":443,\"max\":443}}},
  {\"source\":\"0.0.0.0/0\",\"protocol\":\"1\",\"icmpOptions\":{\"type\":3,\"code\":4}},
  {\"source\":\"10.0.0.0/16\",\"protocol\":\"1\",\"icmpOptions\":{\"type\":3}}]"
oci network security-list update --security-list-id "$sl" --force \
  --ingress-security-rules "$ingress" \
  --egress-security-rules '[{"destination":"0.0.0.0/0","protocol":"all"}]' >/dev/null
echo "firewall: 22, 80, 443 (TCP) and 443 (UDP) open"
sub=$(val network subnet list -c "$C" --vcn-id "$vcn" --display-name "$NAME-subnet" --lifecycle-state AVAILABLE --query 'data[0].id')
if [[ -z $sub ]]; then
  sub=$(oci network subnet create -c "$C" --vcn-id "$vcn" --cidr-block 10.0.0.0/24 --display-name "$NAME-subnet" \
    --dns-label public --route-table-id "$rt" --security-list-ids "[\"$sl\"]" \
    --wait-for-state AVAILABLE --query data.id --raw-output)
  echo "created public subnet"
fi

say "Server ($SHAPE, $OCPUS OCPU, $MEM GB, Ubuntu 24.04, $DISK GB)"
inst=$(val compute instance list -c "$C" --display-name "$NAME" \
  --query 'data[?"lifecycle-state"!=`TERMINATED` && "lifecycle-state"!=`TERMINATING`] | [0].id')
if [[ -z $inst ]]; then
  img=$(val compute image list -c "$C" --operating-system "Canonical Ubuntu" --operating-system-version "24.04" \
    --shape "$SHAPE" --sort-by TIMECREATED --sort-order DESC \
    --query 'data[?!contains("display-name", `Minimal`)] | [0].id')
  [[ -n $img ]] || { echo "No Ubuntu 24.04 image for $SHAPE found in this region." >&2; exit 1; }
  ads=$(oci iam availability-domain list -c "$C" --query 'data[].name' --raw-output | tr -d '[]", ' | grep -v '^$')
  # Free A1 servers are often taken; Oracle then answers "Out of host capacity" or 429 "Too many
  # requests". Retry calmly (RETRIES × RETRY_WAIT seconds; one hour by default).
  for attempt in $(seq 1 "${RETRIES:-40}"); do
    for ad in $ads; do
      echo "attempt $attempt: $ad"
      if out=$(oci compute instance launch -c "$C" --availability-domain "$ad" --shape "$SHAPE" \
        --shape-config "{\"ocpus\":$OCPUS,\"memoryInGBs\":$MEM}" --image-id "$img" --subnet-id "$sub" \
        --assign-public-ip false --display-name "$NAME" --hostname-label "$NAME" \
        --boot-volume-size-in-gbs "$DISK" --ssh-authorized-keys-file "$KEY.pub" \
        --wait-for-state RUNNING --query data.id --raw-output 2>&1); then
        inst=$(printf '%s\n' "$out" | grep -o 'ocid1\.instance[^" ]*' | tail -1)
        break 2
      fi
      if grep -qiE "capacity|TooManyRequests|\"status\": 429|InternalError" <<<"$out"; then
        echo "   Oracle has no free A1 server for us right now"
      else
        printf '%s\n' "$out" >&2
        exit 1
      fi
    done
    sleep "${RETRY_WAIT:-90}"
  done
  if [[ -z $inst ]]; then
    echo "Still no free A1 capacity. Run the script again later; a Pay As You Go account gets it more easily." >&2
    exit 3
  fi
  echo "server created and running"
else
  echo "server exists"
fi

say "Reserved public IP"
vnic=$(oci compute instance list-vnics --instance-id "$inst" --query 'data[0].id' --raw-output)
private_ip=$(oci network private-ip list --vnic-id "$vnic" --query 'data[0].id' --raw-output)
pub=$(val network public-ip list -c "$C" --scope REGION --lifetime RESERVED \
  --query "data[?\"display-name\"=='$NAME-ip'] | [0].id")
if [[ -z $pub ]]; then
  pub=$(oci network public-ip create -c "$C" --lifetime RESERVED --display-name "$NAME-ip" \
    --private-ip-id "$private_ip" --wait-for-state ASSIGNED --query data.id --raw-output)
  echo "reserved and attached"
elif [[ $(val network public-ip get --public-ip-id "$pub" --query 'data."private-ip-id"') != "$private_ip" ]]; then
  oci network public-ip update --public-ip-id "$pub" --private-ip-id "$private_ip" --wait-for-state ASSIGNED >/dev/null
  echo "attached to the server"
fi
ip=$(oci network public-ip get --public-ip-id "$pub" --query 'data."ip-address"' --raw-output)

say "Done"
echo "Server IP: $ip"
echo "Connect:   ssh -i $KEY ubuntu@$ip"
echo "Next:      README, \"First-time server setup\", step 4 (deploy/server-setup.sh)"
