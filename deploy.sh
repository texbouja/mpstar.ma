#!/usr/bin/env bash
#
# Deploy MPStar on the VPS: pull, build from source, restart, verify.
#
#   ./deploy.sh              deploy the latest commit on the current branch
#   ./deploy.sh --no-backup  skip the pre-deploy snapshot (not advised)
#   ./deploy.sh --check      run the pre-flight checks and stop
#   ./deploy.sh --all        rebuild every image, even those nothing changed
#
# There is deliberately no flag that changes *what* is deployed. `mpstar.sh`
# takes one — and its default pulled upstream `classroomio/*` images, which once
# replaced this fork on the production machine and re-ran upstream migrations
# against the live database. Here, building from source is the only path.
#
# Backup and restore stay in `mpstar.sh`; this script calls it rather than
# reimplementing them. The snapshot is taken but does not block — see the note
# at the snapshot step.
#
# Commits are authored on this machine (OPERATIONS.md § 8 bis), so the fetch
# step is normally a no-op and the tree is expected to be at or ahead of the
# remote.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${ROOT_DIR}"

PROJECT_NAME="mpstar"
COMPOSE_FILE="${ROOT_DIR}/docker-compose.yaml"
ENV_FILE="${ROOT_DIR}/.env"
PROFILE_ARGS=(--profile minio)
EXPECTED_USER="deploy"

# The commit the running images were built from.
#
# It cannot be inferred from git: since this machine authors commits, the tree
# no longer moves during a deploy — `git merge --ff-only` is a no-op and the
# before/after pair is always identical. Only a record written by the previous
# successful deploy says what is actually running.
#
# Kept outside the repository so a deploy never dirties the tree.
STATE_FILE="${HOME}/.mpstar-last-deployed"

DO_BACKUP=true
CHECK_ONLY=false
BUILD_ALL=false

for arg in "$@"; do
  case "${arg}" in
    --no-backup) DO_BACKUP=false ;;
    --check) CHECK_ONLY=true ;;
    --all) BUILD_ALL=true ;;
    -h|--help) sed -n '3,16p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: ${arg}"; exit 1 ;;
  esac
done

say() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
fail() { printf '\n\033[31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
warn() { printf '\n\033[33mWARNING: %s\033[0m\n' "$*" >&2; }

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

# A dirty tree still stops the deploy, but for a different reason than it used
# to: this machine now authors commits, so uncommitted work here is work that
# would be deployed without ever existing in the history. Commit it or drop it.
if [[ -n "$(git status --porcelain)" ]]; then
  git status --short
  fail "the working tree has local changes. Commit them here, or discard them, then deploy."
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
  #
  # The snapshot no longer *blocks*. The site is under construction: the
  # database holds logic and fixtures, not real user data, so a failed snapshot
  # must not be what stops a deploy. Revisit the day real data lands — this one
  # line is the whole of the decision.
  ./mpstar.sh backup || warn "backup failed — deploying anyway (no real data yet; see the note above)."
else
  say "Skipping snapshot (--no-backup)"
fi

# ──────────────────────────────────────────────
# Fetch
# ──────────────────────────────────────────────

say "Fetching ${BRANCH}"

git fetch --quiet origin "${BRANCH}"
# --ff-only: this machine is where commits are authored, so the usual case is
# that it is already at or ahead of the remote and this merge is a no-op. A
# refusal means the histories diverged — someone else pushed — and merging that
# silently would leave the deployed tree matching no known commit.
git merge --ff-only "origin/${BRANCH}" --quiet || fail "not a fast-forward: origin/${BRANCH} diverged from this tree. Reconcile it here before deploying."

# Deploying a commit GitHub does not have is not an error, but it is worth
# saying out loud: until it is pushed, the deployed code lives on this disk
# alone, and a lost machine loses it.
UNPUSHED="$(git rev-list --count "origin/${BRANCH}..HEAD")"
if [[ "${UNPUSHED}" != "0" ]]; then
  warn "${UNPUSHED} commit(s) not pushed to origin/${BRANCH} — deploying code GitHub does not have. Push when done:  git push origin ${BRANCH}"
fi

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

# Which images actually need rebuilding.
#
# Every Dockerfile does `COPY . .` with the whole repository as context, so any
# tracked change invalidates that layer — in all four images at once. Rebuilding
# all four is right when a shared package changed, because all four consume it.
# It is pure waste when the change reached no deployed app at all: removing the
# marketing site rebuilt four images for a tree none of them contains.
#
# `pnpm --filter '...[<ref>]'` answers exactly this: the packages a range
# touched, dependents included. Whatever it cannot answer, we rebuild.
resolve_services_to_build() {
  SERVICES_TO_BUILD=(api jobs dashboard mpstar)

  if [[ "${BUILD_ALL}" == "true" ]]; then
    echo "  --all: rebuilding every image"
    return
  fi

  local deployed=""
  if [[ -f "${STATE_FILE}" ]]; then
    deployed="$(tr -d '[:space:]' < "${STATE_FILE}")"
  fi

  # No record, or a record naming a commit this clone no longer has (a reset, a
  # fresh machine): nothing trustworthy to diff against.
  if [[ -z "${deployed}" ]] || ! git cat-file -e "${deployed}^{commit}" 2>/dev/null; then
    echo "  no record of what is running — rebuilding every image"
    return
  fi

  if [[ "$(git rev-parse "${deployed}")" == "$(git rev-parse HEAD)" ]]; then
    echo "  ${deployed} is already what runs — rebuilding every image (the image may be older than the tree)"
    return
  fi

  echo "  comparing against ${deployed}, the commit now running"

  local changed_files
  changed_files="$(git diff --name-only "${deployed}" HEAD 2>/dev/null)" || {
    warn "could not list changed files — rebuilding every image"
    return
  }

  # These reach every image regardless of which package they sit in: the
  # lockfile feeds `pnpm fetch`, and the rest is the build recipe itself.
  if printf '%s\n' "${changed_files}" | grep -qE '^(pnpm-lock\.yaml|pnpm-workspace\.yaml|package\.json|docker-compose\.yaml|\.dockerignore|docker/)'; then
    echo "  lockfile or build recipe changed — rebuilding every image"
    return
  fi

  local touched_packages
  touched_packages="$(pnpm --filter "...[${deployed}]" ls --depth -1 2>/dev/null)" || {
    warn "pnpm could not resolve the changed packages — rebuilding every image"
    return
  }

  if [[ -z "${touched_packages}" ]]; then
    warn "pnpm returned nothing — rebuilding every image"
    return
  fi

  local selected=()
  local service package
  for service in api jobs dashboard mpstar; do
    case "${service}" in
      api) package='@cio/api' ;;
      jobs) package='@cio/jobs-worker' ;;
      dashboard) package='@cio/dashboard' ;;
      mpstar) package='@cio/mpstar' ;;
    esac

    if printf '%s\n' "${touched_packages}" | grep -qF "${package}@"; then
      selected+=("${service}")
    fi
  done

  SERVICES_TO_BUILD=("${selected[@]}")

  if [[ ${#SERVICES_TO_BUILD[@]} -eq 0 ]]; then
    echo "  no deployed app is affected by ${deployed}..${AFTER} — skipping every build"
  else
    echo "  affected: ${SERVICES_TO_BUILD[*]}"
  fi
}

resolve_services_to_build

if [[ ${#SERVICES_TO_BUILD[@]} -eq 0 ]]; then
  say "Nothing to build"
else
  say "Building images"
fi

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
for service in "${SERVICES_TO_BUILD[@]}"; do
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

# Written only here, after the stack has been verified: a deploy that failed
# halfway must not claim its commit is running.
printf '%s\n' "$(git rev-parse HEAD)" > "${STATE_FILE}"

say "Deployed ${BEFORE} → ${AFTER}"

if [[ "${BEFORE}" != "${AFTER}" ]]; then
  echo
  echo "To go back:"
  echo "  git -C ${ROOT_DIR} checkout ${BEFORE} && ${ROOT_DIR}/deploy.sh --no-backup"
  echo
  echo "A schema migration is not undone by that. If one ran, restore instead:"
  echo "  ./mpstar.sh restore <the dump taken above>"
fi
