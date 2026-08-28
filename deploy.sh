#!/usr/bin/env bash
#
# Deploy MPStar on the VPS: pull, build from source, restart, verify.
#
#   ./deploy.sh              deploy the latest commit on the current branch
#   ./deploy.sh --no-backup  skip the pre-deploy snapshot (not advised)
#   ./deploy.sh --check      run the pre-flight checks and stop
#
# There is deliberately no flag that changes *what* is deployed. `mpstar.sh`
# takes one — and its default pulled upstream `classroomio/*` images, which once
# replaced this fork on the production machine and re-ran upstream migrations
# against the live database. Here, building from source is the only path.
#
# Backup and restore stay in `mpstar.sh`; this script calls it rather than
# reimplementing them.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${ROOT_DIR}"

PROJECT_NAME="mpstar"
COMPOSE_FILE="${ROOT_DIR}/docker-compose.yaml"
ENV_FILE="${ROOT_DIR}/.env"
PROFILE_ARGS=(--profile minio)
EXPECTED_USER="deploy"

DO_BACKUP=true
CHECK_ONLY=false

for arg in "$@"; do
  case "${arg}" in
    --no-backup) DO_BACKUP=false ;;
    --check) CHECK_ONLY=true ;;
    -h|--help) sed -n '3,16p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: ${arg}"; exit 1 ;;
  esac
done

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
fail() { printf '\n\033[31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

compose() {
  docker compose --env-file "${ENV_FILE}" -p "${PROJECT_NAME}" -f "${COMPOSE_FILE}" "${PROFILE_ARGS[@]}" "$@"
}

# ──────────────────────────────────────────────
# Pre-flight
#
# Every check here stands for a way a deploy has already gone wrong, or would
# fail confusingly halfway through. Failing before touching anything is the
# whole point: a refused deploy costs a minute, a half-applied one costs a
# restore.
# ──────────────────────────────────────────────

say "Pre-flight"

[[ -f "${COMPOSE_FILE}" ]] || fail "docker-compose.yaml not found — is ${ROOT_DIR} the repository?"
[[ -f "${ENV_FILE}" ]] || fail ".env not found. Copy .env.example and fill it in."

# Running as the wrong user is not a warning: files created here would be owned
# by that user inside a tree owned by ${EXPECTED_USER}, and the *next* build
# fails on EACCES with a message that never mentions ownership.
if [[ "$(id -un)" != "${EXPECTED_USER}" ]]; then
  fail "run this as ${EXPECTED_USER}:  sudo -u ${EXPECTED_USER} -H ${ROOT_DIR}/deploy.sh $*"
fi

docker info >/dev/null 2>&1 || fail "cannot talk to Docker. Is ${EXPECTED_USER} in the docker group, and is dockerd running?"

# A dirty tree means someone edited files on the server. The pull would either
# refuse or silently merge; both are worse than stopping to ask.
if [[ -n "$(git status --porcelain)" ]]; then
  git status --short
  fail "the working tree has local changes. Commit them on the dev machine, or discard them here."
fi

git rev-parse --abbrev-ref @{upstream} >/dev/null 2>&1 || fail "the current branch tracks no remote."

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
BEFORE="$(git rev-parse --short HEAD)"

echo "  user      $(id -un)"
echo "  branch    ${BRANCH}"
echo "  at        ${BEFORE}"

if [[ "${CHECK_ONLY}" == "true" ]]; then
  say "Checks passed. Nothing deployed (--check)."
  exit 0
fi

# ──────────────────────────────────────────────
# Snapshot
# ──────────────────────────────────────────────

if [[ "${DO_BACKUP}" == "true" ]]; then
  say "Snapshot before deploying"
  # The API applies migrations on boot, and a migration is the one step of a
  # deploy that a rebuild cannot undo.
  ./mpstar.sh backup || fail "backup failed — refusing to deploy without one. Use --no-backup to override deliberately."
else
  say "Skipping snapshot (--no-backup)"
fi

# ──────────────────────────────────────────────
# Fetch
# ──────────────────────────────────────────────

say "Fetching ${BRANCH}"

git fetch --quiet origin "${BRANCH}"
# --ff-only: the server never authors commits, so anything that is not a
# fast-forward means the history was rewritten upstream. Merging that silently
# would leave the deployed tree in a state matching no known commit.
git merge --ff-only "origin/${BRANCH}" --quiet || fail "not a fast-forward. The remote history changed; resolve on the dev machine."

AFTER="$(git rev-parse --short HEAD)"

if [[ "${BEFORE}" == "${AFTER}" ]]; then
  echo "  already at ${AFTER} — rebuilding anyway (the image may be older than the tree)"
else
  echo "  ${BEFORE} → ${AFTER}"
  git --no-pager log --oneline "${BEFORE}..${AFTER}" | sed 's/^/    /'
fi

# ──────────────────────────────────────────────
# Build, then swap
# ──────────────────────────────────────────────

say "Building images"

# Built first, as a separate step. `up --build` interleaves building and
# restarting, so a compile error can leave part of the stack already stopped.
# Building first means a failure changes nothing that is running.
#
# One service at a time, on purpose. `compose build` with no service builds
# them concurrently, and both the dashboard and mpstar bundle the editor with
# an 8 GB heap ceiling — 5.16 GB measured at peak, each. Two of those at once
# on an 11 GiB machine is an OOM, and the kernel picks the victim.
#
# Order matters only for feedback: api and jobs are quick, so a broken shared
# package surfaces in a minute instead of after a ten-minute bundle.
for service in api jobs dashboard mpstar; do
  echo "  building ${service}"
  compose build "${service}" || fail "build of ${service} failed. Nothing was restarted; the running stack is untouched."
done

say "Restarting changed services"

# Only containers whose image or config changed are recreated, so the
# interruption is limited to those. This is not zero-downtime — that needs a
# proxy that waits for a health check before sending traffic, which is still to
# be built.
compose up -d --remove-orphans || fail "restart failed. Check 'docker compose ps' and the logs below."

# ──────────────────────────────────────────────
# Verify
# ──────────────────────────────────────────────

say "Waiting for the API"

# The API applies migrations at startup, so it is the slowest to come up and the
# one whose health actually proves the deploy landed.
deadline=$(( SECONDS + 180 ))
until curl -fsS -o /dev/null http://127.0.0.1:3081/ 2>/dev/null; do
  if (( SECONDS > deadline )); then
    echo
    compose logs --tail 40 api || true
    fail "the API did not answer within 180s. It is at ${AFTER}; the previous commit was ${BEFORE}."
  fi
  sleep 3
done

echo "  API responding"

say "Status"
compose ps

# Not just "unhealthy": a container stuck in a crash loop reports "Restarting",
# and one that died reports "Exited" — neither contains the word, so checking
# for it alone would call a broken deploy a good one.
#
# minio-init is excluded because it is a one-shot: it creates the buckets and
# exits, and its Exited status is the expected outcome.
statuses="$(compose ps --format '{{.Name}} {{.Status}}')" || fail "could not read service status."
problems="$(printf '%s\n' "${statuses}" | grep -v 'minio-init' | grep -iE 'unhealthy|restarting|exited' || true)"

if [[ -n "${problems}" ]]; then
  echo
  printf '%s\n' "${problems}"
  echo
  compose logs --tail 30 || true
  fail "one or more services are not running at ${AFTER}."
fi

say "Deployed ${BEFORE} → ${AFTER}"

if [[ "${BEFORE}" != "${AFTER}" ]]; then
  echo
  echo "To go back:"
  echo "  git -C ${ROOT_DIR} checkout ${BEFORE} && ${ROOT_DIR}/deploy.sh --no-backup"
  echo
  echo "A schema migration is not undone by that. If one ran, restore instead:"
  echo "  ./mpstar.sh restore <the dump taken above>"
fi
