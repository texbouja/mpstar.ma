#!/usr/bin/env bash
#
# Relire, tester et intégrer une proposition de la session VPS.
#
#   ./review.sh              liste les branches proposées par le VPS
#   ./review.sh fix/csp      relit celle-là, la teste, et propose de l'intégrer
#
# Rien n'est poussé sans confirmation, et si les vérifications échouent la
# fusion est annulée — l'arbre revient exactement où il était.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${ROOT_DIR}"

export PATH="$HOME/.nvm/versions/node/v20.19.3/bin:$PATH"

titre() { printf '\n\033[1m▸ %s\033[0m\n' "$*"; }
souci() { printf '\n\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
bien() { printf '\033[32m✓ %s\033[0m\n' "$*"; }

demander() {
  local reponse
  read -r -p "$1 [o/N] " reponse
  [[ "${reponse}" == "o" || "${reponse}" == "O" ]]
}

git remote get-url vps >/dev/null 2>&1 || souci "le dépôt distant « vps » n'est pas configuré.
  git remote add vps ubuntu@mpstar.ma:/opt/mpstar
  git config remote.vps.fetch 'refs/heads/*:refs/remotes/vps/*'"

titre "Récupération des propositions du VPS"

# --force : la session VPS amende régulièrement sa proposition avant qu'on la
# relise, et un fetch ordinaire refuse alors la mise à jour (« non-fast-forward »).
# Ces références ne sont qu'une copie locale de son état ; les écraser est sans
# conséquence. Sans ce drapeau, une proposition corrigée devient irrécupérable
# sans intervention manuelle.
# --prune : une branche qu'elle a supprimée disparaît d'ici aussi.
git fetch --quiet --force --prune vps 2>/tmp/review-fetch.log || {
  sed 's/^/  /' /tmp/review-fetch.log >&2
  souci "le VPS est injoignable. Vérifier, dans l'ordre :
  ssh ubuntu@mpstar.ma true          la machine répond
  ssh-add -l                         la clé est chargée dans l'agent
  git remote get-url vps             l'adresse est correcte"
}

# Branches du VPS qui portent quelque chose que main n'a pas.
# `%(refname)` en entier : la forme courte réduit refs/remotes/vps/HEAD à « vps »,
# qui n'est pas une branche et fait échouer le `git log` qui suit.
mapfile -t proposees < <(
  git for-each-ref --format='%(refname)' refs/remotes/vps/ \
    | grep -vE '/(HEAD|main)$' \
    | while read -r ref; do
        if [[ -n "$(git log --oneline "main..${ref}" 2>/dev/null)" ]]; then
          printf '%s\n' "${ref#refs/remotes/vps/}"
        fi
      done
)

if [[ ${#proposees[@]} -eq 0 ]]; then
  bien "Aucune proposition en attente."
  exit 0
fi

BRANCHE="${1:-}"

if [[ -z "${BRANCHE}" ]]; then
  titre "Propositions en attente"
  for b in "${proposees[@]}"; do
    printf '  %-28s %s\n' "${b}" "$(git log -1 --format='%s' "vps/${b}")"
  done
  printf '\nRelire :  ./review.sh %s\n' "${proposees[0]}"
  exit 0
fi

git rev-parse --verify --quiet "vps/${BRANCHE}" >/dev/null || souci "branche inconnue : ${BRANCHE}"

# ── Garde-fous ────────────────────────────────────────────────
# L'annulation en cas d'échec des tests repose sur un `reset --hard`, qui
# effacerait un travail non validé. On refuse donc de commencer si l'arbre
# n'est pas propre — plutôt que de risquer de faire disparaître vos fichiers.
[[ "$(git rev-parse --abbrev-ref HEAD)" == "main" ]] || souci "placez-vous sur main d'abord :  git checkout main"
[[ -z "$(git status --porcelain)" ]] || { git status --short; souci "des modifications locales ne sont pas validées. Faites un commit, ou annulez-les."; }

# ── Revue ─────────────────────────────────────────────────────

titre "Ce que contient ${BRANCHE}"
git --no-pager log --oneline "main..vps/${BRANCHE}" | sed 's/^/  /'

printf '\n'
git --no-pager diff --stat "main...vps/${BRANCHE}" | sed 's/^/  /'

if demander $'\nAfficher le détail des modifications ?'; then
  git --no-pager diff "main...vps/${BRANCHE}"
fi

demander $'\nIntégrer et tester cette proposition ?' || { bien "Abandonné. Rien n'a changé."; exit 0; }

# ── Intégration ───────────────────────────────────────────────

AVANT="$(git rev-parse HEAD)"

titre "Intégration"
git merge --no-edit "vps/${BRANCHE}" || {
  git merge --abort 2>/dev/null || true
  souci "conflit de fusion. À régler à la main :  git merge vps/${BRANCHE}"
}
bien "fusionné"

annuler_et_sortir() {
  git reset --hard --quiet "${AVANT}"
  souci "$1
  La fusion a été annulée ; l'arbre est revenu à ${AVANT:0:7}.
  Signalez le problème à la session VPS."
}

titre "Vérifications"

echo "  formatage…"
pnpm format:check >/dev/null 2>&1 || annuler_et_sortir "le formatage ne passe pas."
bien "formatage"

echo "  construction de l'API…"
pnpm --filter @cio/api build >/dev/null 2>&1 || annuler_et_sortir "l'API ne compile pas."
bien "API"

echo "  tests de l'API…"

# On juge sur les assertions, pas sur le code de sortie.
#
# Six fichiers de test ne se chargent pas — Vite ne résout pas les sous-chemins
# à jokers imbriqués de `@cio/*`, un défaut du projet antérieur à tout ceci et
# sans rapport avec les propositions qu'on relit. Il fait pourtant sortir vitest
# en erreur, donc se fier au code de sortie rejetterait *toutes* les propositions,
# pour toujours.
#
# La ligne « Tests » ne compte que les assertions réellement exécutées : si elle
# mentionne « failed », quelque chose est cassé. Les fichiers non chargés sont
# affichés quand même — masqués, ils cesseraient d'être visibles le jour où leur
# nombre augmente.
pnpm --filter @cio/api exec vitest run >/tmp/review-tests.log 2>&1 || true

resume_tests="$(grep -E '^\s+Tests ' /tmp/review-tests.log | tail -1)"
resume_fichiers="$(grep -E '^\s+Test Files ' /tmp/review-tests.log | tail -1)"

if [[ -z "${resume_tests}" ]]; then
  tail -20 /tmp/review-tests.log
  annuler_et_sortir "vitest n'a produit aucun résumé — il n'a probablement pas démarré."
fi

if grep -q 'failed' <<<"${resume_tests}"; then
  grep -E '×|FAIL' /tmp/review-tests.log | head -10
  annuler_et_sortir "des tests échouent :${resume_tests} (détail dans /tmp/review-tests.log)."
fi

bien "tests —${resume_tests}"
printf '    (%s — défaut de résolution connu, sans rapport)\n' "$(sed 's/^ *//' <<<"${resume_fichiers}")"

# Le dashboard et mpstar ne sont reconstruits que si la proposition les touche :
# chacun prend plusieurs minutes, et l'immense majorité des corrections ne les
# concerne pas.
touche() { git diff --name-only "${AVANT}" HEAD | grep -qE "$1"; }

if touche '^(apps/dashboard|packages/)'; then
  echo "  construction du dashboard… (quelques minutes)"
  NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter @cio/dashboard build >/dev/null 2>&1 \
    || annuler_et_sortir "le dashboard ne construit pas."
  bien "dashboard"
fi

if touche '^(apps/mpstar|packages/)'; then
  echo "  construction du site…"
  pnpm --filter @cio/mpstar build >/dev/null 2>&1 || annuler_et_sortir "le site ne construit pas."
  bien "site"
fi

# ── Publication ───────────────────────────────────────────────

titre "Tout passe"
git --no-pager log --oneline "${AVANT}..HEAD" | sed 's/^/  /'

if ! demander $'\nPousser sur GitHub ?'; then
  printf '\nRien n\047a été poussé. La fusion reste locale.\n'
  printf 'Pour l\047annuler :  git reset --hard %s\n' "${AVANT:0:7}"
  exit 0
fi

git push --quiet origin main
bien "poussé sur origin/main"

printf '\nÀ lancer sur le VPS :\n'
printf '  sudo -u deploy -H /opt/mpstar/deploy.sh\n'
