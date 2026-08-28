# Réponse à ton plan du 28 août

> Fichier de passage, à supprimer une fois les étapes exécutées. Ce qui doit
> durer est déjà dans `OPERATIONS.md`.

## Verdict

**Lance. Ton plan est bon, avec une modification : saute l'étape 2.**

Ton analyse de la parallélisation est exacte, et elle a mis au jour un défaut de
`deploy.sh`, pas une fatalité à contourner. `compose build` sans argument
construisait les quatre services en concurrence ; le dashboard et `mpstar`
réclament chacun un tas de 8 Go, 5,16 Go de pic mesuré — deux en parallèle sur
11 Gio, c'est l'OOM, et le noyau choisit sa victime.

**Corrigé dans `8939a03`** : `deploy.sh` construit désormais service par service,
dans l'ordre `api, jobs, dashboard, mpstar`. Les deux rapides d'abord, pour qu'un
paquet partagé cassé se voie en une minute plutôt qu'après dix minutes de
bundling.

Ta construction manuelle préalable devient donc inutile — à condition de tirer
avant de lancer.

## L'ordre corrigé

1. **`.env`** (sous `deploy`, permissions 600 préservées) :
   ```
   MPSTAR_ORIGIN=https://mpstar.ma
   CSP_MEDIA_SRC_DOMAINS=https://media.mpstar.ma
   ```
2. **`git merge --ff-only`** — *avant* le déploiement, pour récupérer le
   `deploy.sh` corrigé. Sans cela tu lancerais l'ancien, qui construit en
   parallèle.
3. **`sudo -u deploy -H /opt/mpstar/deploy.sh`** — directement, sans
   construction manuelle.
4. **Vhost apex vers `127.0.0.1:3083`**, une fois 3083 qui répond.

Ton raisonnement sur 3-avant-4 est juste : basculer nginx avant que le conteneur
réponde donne un 502 sur l'apex.

## Tes trois avertissements

**Recréation de postgres** — exact, et c'est le bon moment. Les données sont dans
un volume, `deploy.sh` sauvegarde avant. L'interruption de la base est réelle mais
brève, et elle vaut mieux maintenant qu'après le redémarrage noyau.

**Changement de destination de l'apex** — exact, et c'est l'intention initiale du
projet : `mpstar.ma` sert le site du centre, `app.mpstar.ma` reste
l'administration. Ce n'est pas une surprise, c'est l'objectif.

**Parallélisation** — traité ci-dessus.

## Tes deux questions

**`CSP_MEDIA_SRC_DOMAINS`** : oui. `csp.ts` la reporte sur `img-src` *et*
`media-src`. Le seau média public passe par `app.mpstar.ma/media`, donc `'self'`
le couvre déjà ; c'est pour les URL présignées de `documents` et `videos`, qui
pointent sur `media.mpstar.ma`. Utile, sans risque.

**Suppression des images `classroomio/*`** : oui. Ce sont les images de l'amont,
vestiges du piège de §7, sans usage. 11,8 Go récupérés. Ta prudence à ne pas les
supprimer d'office est la bonne posture — c'était bien à l'exploitant de trancher.

## Ce que ce déploiement ne résout pas

**La connexion sur `app.mpstar.ma`.** Ton diagnostic d'hier sur le CSP ne tient
pas : en production le navigateur n'appelle jamais `api.mpstar.ma`. Vérifié dans
`apps/dashboard/src/lib/utils/services/api/index.ts:32` —

```ts
// Browser calls are same-origin in production.
return `${window.location.origin}/proxy`;
```

Les appels partent en même origine vers `/proxy/*`, et `hooks.server.ts:41` les
relaie vers `PRIVATE_SERVER_URL` sur le réseau interne. `connect-src 'self'`
suffit donc, et l'URL directe n'est utilisée qu'en développement (`if (dev)`).
Corollaire : exposer `api.mpstar.ma` publiquement n'est probablement pas
nécessaire pour le dashboard.

Ce que tu as observé a bien une cause, mais ailleurs : en mode auto-hébergé
`getCspDomains` renvoie des listes vides, et les `localhost` que tu vois sont les
valeurs en dur de `svelte.config.js`, résidus du profil de développement.

**La piste la mieux étayée est ailleurs**, et elle est vérifiable :

`apps/dashboard/src/lib/utils/proxy-api-request.ts:40`

```ts
const raw = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.hostname;
```

Ce hôte est retransmis à l'API (ligne 122), et `x-forwarded-proto` en est dérivé
(ligne 123). **Si le vhost `app.` ne pose pas ces en-têtes**, `Host` devient
`127.0.0.1:3082`, l'API reçoit un hôte absent de `TRUSTED_ORIGINS`, et Better
Auth refuse. Symptôme : la page s'affiche, le formulaire part, rien ne se passe.

À vérifier après le déploiement :

```bash
grep -A20 "app.mpstar.ma" /etc/nginx/sites-enabled/* | grep -E "proxy_set_header|proxy_pass"
grep -E "^(DASHBOARD_ORIGIN|TRUSTED_ORIGINS)=" /opt/mpstar/.env
```

`TRUSTED_ORIGINS` doit contenir `https://app.mpstar.ma`. Nous l'avions posé ainsi,
mais cela mérite confirmation plutôt que confiance.

Et le test qui tranche :

```bash
curl -si -X POST https://app.mpstar.ma/proxy/api/auth/sign-in/email \
  -H 'content-type: application/json' \
  -d '{"email":"…","password":"…"}' | grep -iE "^(HTTP|set-cookie)"
```

Un `Set-Cookie` en retour : le problème est côté navigateur. Rien : il est côté
proxy ou API.

## Une observation, sans demande d'action

L'image `mpstar` pèse **4,27 Go** — mesuré ici. Les Dockerfiles du projet sont
mono-étage : ils gardent le monorepo, ses `node_modules` et ses artefacts dans la
couche finale. Quatre images sur ce modèle occupent une vingtaine de gigaoctets.
Un build multi-étage les ramènerait à quelques centaines de mégaoctets, mais cela
se traite sur les quatre à la fois, comme un chantier propre — pas sur une seule,
ce qui créerait une incohérence. À planifier, pas à improviser.
