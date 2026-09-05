# Optimisation du déploiement et de la boucle de développement

## Status

- Plan d'exécution, lot par lot, avec un point d'arrêt entre chaque lot.
- Rédigé le 5 septembre 2026, à partir de **mesures** prises sur le déploiement
  de 15 h 38 (commit `3e480cc`, 10 min 30 de bout en bout).
- Deux diagnostics indépendants ont été faits le même jour ; ce document les
  fusionne et **corrige** l'arithmétique de l'un d'eux (§ L'audit des deux
  diagnostics).
- **Lot 1 livré le 5 septembre 2026** : `https://dev.mpstar.ma` sert le serveur
  de développement, HMR compris. Deux pièges trouvés à l'exécution, consignés
  aux § 1.3 et § 1.4.

## Le cadrage : ce que coûte vraiment un déploiement

Le coût qui fait mal n'est pas une durée, c'est un **ordre imposé** :
`deploy.sh` refuse un arbre sale, donc il faut *committer avant de pouvoir
essayer*. Chaque essai devient un commit, et chaque commit un cycle Docker
complet. C'est ce couplage — et non les minutes — que ce plan casse en premier.

Répartition mesurée du déploiement de 15 h 38 (trois images reconstruites) :

| Étape | Durée | Part |
| --- | --- | --- |
| **dashboard — `pnpm build`** | **314,8 s** | **54 %** |
| api — `pnpm install` | 82,0 s | 14 % |
| api — `pnpm build` | 75,3 s | 13 % |
| jobs — `pnpm build` | 49,9 s | 8,5 % |
| écriture des trois images | ~39 s | 7 % |
| install jobs + dashboard | 7,0 s | 1 % |

Deux lectures importantes de ce tableau :

1. **Le dashboard pèse à lui seul plus que tout le reste.** Dans ses 314,8 s, le
   journal situe le début du bundle SSR de Vite à 71,5 s et celui du client à
   157,2 s : ~70 s de construction des paquets, puis ~245 s de Vite. Aucune
   optimisation de couche Docker ne touche ces 245 s, puisque les sources
   changent à chaque déploiement.
2. **Ce déploiement est le pire cas, pas la moyenne.** `deploy.sh` ne
   reconstruit que les images affectées ; celui-ci en a refait trois parce qu'il
   touchait `packages/db`, `utils` et `email`. Un commit purement dashboard coûte
   ~6 min, un commit purement API ~3 min.

## L'audit des deux diagnostics

Confirmé, vérifié dans le dépôt :

- `COPY . .` est en ligne 17 de `docker/Dockerfile.api`, **avant** l'installation
  des dépendances : toute source modifiée invalide la couche d'install.
- `RUN find . -name 'tsconfig.tsbuildinfo' -delete` (ligne 21) est une **couche
  morte** : `.dockerignore:46` exclut déjà ces fichiers du contexte de build.
- Aucun cache turbo ne survit d'une construction à l'autre, alors que
  `turbo.json` déclare proprement ses `outputs`.
- Les Dockerfiles sont **mono-étage** : sources, dépendances de développement et
  magasin pnpm restent dans l'image d'exécution.
- Le disque est à 77 % (148 Go sur 193).

Corrigé :

- **« 82 s par service, ~4 min perdues »** est faux. Les 82 s sont celles de
  l'**API seule**, parce qu'elle est la seule à installer avec
  `--shamefully-hoist`, qui reconstruit un `node_modules` aplati géant. Jobs et
  dashboard ont installé en **3,7 s et 3,3 s**. Le gain réel du
  réordonnancement est de ~90 s, pas de 240.
- **Le classement par rendement était faussé** : aucune des quatre propositions
  Docker ne touche les 54 % du dashboard. Elles restent bonnes ; elles ne sont
  simplement pas le premier levier.

## Décisions de fond

**D1 — La base de données reste partagée.** `mpstar.ma` est un domaine d'essai
et l'application n'est pas en production ; une seconde base alimentée par un
vidage dériverait de l'état contre lequel on veut justement essayer, et le pont
courrier (vue `mail_directory`, boîtes réelles) n'y serait pas. `mpstar_dev`
reste la bonne réponse **le jour où il y aura de vrais élèves**, pas avant.

**D2 — Le vrai danger d'un serveur de dev n'est pas la base, ce sont les
workers.** `pnpm api:dev` démarre cinq workers BullMQ ; sur le même Redis que
`cio-jobs`, ils voleraient les travaux de la production — l'alignement des
boîtes aux lettres s'exécuterait depuis du code en cours d'édition. Tout lot qui
lance une API de dev **doit** neutraliser cela.

**D3 — Le dashboard de dev passe par `/proxy` sur son propre hôte.** Découverte
en lisant `getRequestBaseUrl()` : en mode `dev`, le navigateur appelle
`PUBLIC_SERVER_URL` **en direct**, court-circuitant le proxy. En pointant
`PUBLIC_SERVER_URL` sur le proxy lui-même
(`https://dev.mpstar.ma/proxy`), on retrouve exactement le comportement de
production : requêtes de première partie, cookie propre à l'hôte, aucun CORS,
aucun `SameSite` à négocier. `hooks.server.ts` relaie déjà `/proxy/*` vers
`PRIVATE_SERVER_URL`, y compris sous le serveur de dev.

**D4 — Aucune modification de l'API n'est nécessaire pour le lot 1.**
`isMPStarHost()` (`packages/db/src/utils/custom-domain/trusted-origin.ts`)
accepte déjà tout hôte en `*.mpstar.ma`, donc `dev.mpstar.ma` est de confiance
d'emblée, pour CORS comme pour better-auth.

**D5 — La reproductibilité de la construction n'est pas négociée.** L'option
« construire sur l'hôte et ne laisser à Docker qu'un `COPY` du résultat » donne
le gain maximal et **n'est pas retenue** : elle échange la garantie que l'image
provient du dépôt contre des minutes. Ce plan n'accélère que ce qui ne coûte
rien en confiance.

## Ce que ce plan couvre

- Une boucle d'essai sans déploiement, sans commit préalable, à retour immédiat.
- Le temps de déploiement lui-même, dans l'ordre du rendement réel.
- L'hygiène disque, qui n'accélère rien mais évite un mur.

## Ce que ce plan ne couvre pas

- Le passage à Node 22/24 (chantier distinct, voir la note sur le fuseau GMT).
- La chaîne CI GitHub Actions, désactivée depuis le 31 août 2026.
- Le remplacement de `deploy.sh`, qui reste la seule voie vers la production.

---

## Lot 1 — La boucle courte : `dev.mpstar.ma`

Objectif : passer de « 6 à 10 minutes et un commit » à « une seconde et rien ».
C'est le seul lot qui attaque 100 % du problème ; les suivants se partagent les
minutes restantes.

### 1.0 Committer ce plan

`deploy.sh` refuse un arbre sale : le plan entre dans le dépôt avant tout.

### 1.1 Le vhost nginx

`/etc/nginx/sites-available/dev.mpstar.ma`, sur le modèle de `app.mpstar.ma` :
redirection 80 → 443, puis `location /` vers `http://127.0.0.1:5173`.

`snippets/proxy-common.conf` porte déjà `Upgrade` et `Connection`, donc le
WebSocket du HMR passe **sans rien ajouter**. Garder `proxy_buffer_size 32k`
(SvelteKit émet un en-tête `Link:` de ~8 Ko).

### 1.2 Le certificat

`certbot --expand` sur le certificat `mpstar.ma` existant pour y ajouter
`dev.mpstar.ma`. L'enregistrement DNS est déjà posé (vérifié : `dev.mpstar.ma`
résout vers 169.58.239.245).

### 1.3 `vite.config.ts`

Aujourd'hui `getServer()` renvoie `allowedHosts: []`, ce qui **refuse** tout
en-tête `Host` autre que localhost. Ajouter :

- `allowedHosts: ['dev.mpstar.ma']` ;
- `hmr: { protocol: 'wss', host: 'dev.mpstar.ma', clientPort: 443 }`, sans quoi
  le client HMR tenterait `ws://dev.mpstar.ma:5173` et échouerait en silence.

- `host: '127.0.0.1'` — **piège trouvé à l'exécution**. Sans adresse
  explicite, Vite ne s'attache qu'à `[::1]` ; nginx compose `127.0.0.1:5173`
  et reçoit « connection refused ». Le site répond 502 alors que le serveur
  tourne parfaitement, ce qui envoie chercher l'erreur du mauvais côté.

Ces valeurs viennent de l'environnement (`VITE_DEV_PUBLIC_HOST`), pour qu'un
contributeur qui n'a pas ce VPS ne les subisse pas.

### 1.4 `apps/dashboard/.env`

- `PUBLIC_SERVER_URL=https://dev.mpstar.ma/proxy` (voir D3) ;
- `PRIVATE_SERVER_URL=http://127.0.0.1:3081` — l'API **déployée** ;
- `PRIVATE_SERVER_KEY` identique à celui de `/opt/mpstar/.env`, sinon rien ne
  s'authentifie ;
- `PUBLIC_IS_SELFHOSTED` aligné sur celui de l'API déployée ;
- **Troisième piège, trouvé par l'usage** : `PUBLIC_SERVER_URL` sert deux
  conventions à la fois. Le client RPC le lit comme la racine de l'API — d'où
  `/proxy` — tandis que Better Auth lit tout `baseURL` **porteur d'un chemin**
  comme la racine d'authentification, sans y ajouter `/api/auth`. Les deux ne
  s'accordent que tant que la valeur est une origine nue. Résultat observé :
  `GET /proxy/get-session` → 404, une connexion qui ne se fait pas, et une
  erreur qui ressemble à une panne d'authentification alors que c'est une URL
  mal relue. Corrigé dans `auth/client.ts` : en développement, la valeur n'est
  suivie que si elle ne porte aucun chemin ; sinon la racine est
  `<origine>/api/auth`, que `hooks.server.ts` relaie déjà verbatim.
- `PRIVATE_APP_SUBDOMAINS=app,dev` — **piège trouvé à l'exécution**. Sans
  `dev` dans cette liste, `layout-setup.ts` traite `dev.mpstar.ma` comme le
  site d'un locataire nommé « dev », cherche une organisation de ce nom, n'en
  trouve aucune et sert la mauvaise page. Rien dans l'erreur ne l'aurait dit.

À ce stade, **l'API de dev n'existe pas** : le dashboard de dev parle à l'API de
production. Les modifications d'écran sont instantanées ; une modification d'API
demande encore un déploiement. C'est volontaire — la majorité des allers-retours
sont des écrans, et cela évite d'emblée le piège des workers (D2).

### 1.5 Le préréglage `mp-run`

`mp-run dev` lance `pnpm dashboard:dev` dans une session tmux détachée, avec le
`PATH` Node 20.19.3 et `NODE_OPTIONS`. `mp-run kill dev` l'arrête. L'outil vit
hors du dépôt, comme le reste.

### 1.6 La vérification

Modifier une chaîne visible, recharger `https://dev.mpstar.ma` : le changement
apparaît **sans construction ni commit**. Vérifier aussi qu'une session s'ouvre
(connexion complète) et qu'un appel RPC aboutit — c'est ce qui prouve D3.

### Ce que la vérification a donné

- `https://dev.mpstar.ma/login` : 200, page complète servie par Vite.
- Poignée de main WebSocket HMR : **101 Switching Protocols** (en HTTP/1.1 ;
  en HTTP/2 le test répond 200 sans monter en grade — c'est le protocole du
  test qui trompe, pas le montage, les navigateurs ouvrant leurs WebSockets
  en HTTP/1.1).
- `https://dev.mpstar.ma/proxy/health` : 200,
  `{"status":"ok","postgres":true,"redis":true}` — le relais de première
  partie atteint l'API déployée, ce qui vérifie D3 de bout en bout.
- Une chaîne de traduction modifiée est apparue dans la page **sans
  construction ni commit**, puis a été remise.

### Une cohabitation à connaître

**Ne pas lancer `pnpm build` pendant que le serveur de dev tourne.** Les
paquets se construisent avec `rimraf dist` : le temps de la reconstruction, le
`dist/` de `@cio/utils` est vide, et le serveur de dev qui le lit à cet instant
échoue en `Cannot find module '@cio/utils/plans'` — un 500 sur toutes les pages,
qui survit à la fin de la construction parce que Vite garde l'échec en cache.

Le remède est un redémarrage (`mp-run kill dev && mp-run dev`), et l'habitude à
prendre est de construire **avant** de relancer le serveur, jamais pendant. La
vérification d'avant-commit et la boucle courte ne partagent pas le même
`dist/` par hasard : c'est ce partage qui rend le développement instantané, et
c'est lui qui impose cette précaution.

### Point d'arrêt 1

À vous : ouvrir `dev.mpstar.ma`, vous connecter, éditer un écran, constater le
retour immédiat.

---

## Lot 1 bis — L'API en développement (différé)

À n'ouvrir que si les allers-retours API deviennent gênants. Trois pièges,
tous connus d'avance :

1. **Les workers** (D2) : lancer l'API seule, ou donner à la file un préfixe
   distinct. Non négociable.
2. **Les migrations au démarrage** : une API de dev portant une migration neuve
   la passe au schéma partagé. Acceptable sous D1, mais en le sachant.
3. **`apps/api/.env` n'existe pas** sur cette machine ; il faut le dériver de
   `/opt/mpstar/.env` (0600, propriété `deploy`).

La bascule se réduit alors à `PRIVATE_SERVER_URL=http://127.0.0.1:3002` dans
`apps/dashboard/.env`.

---

## Lot 2 — Les couches Docker

Gain attendu : ~90 s par déploiement complet, et la fin d'une couche morte.

### 2.1 Réordonner : manifestes → install → sources → build

Dans les trois Dockerfiles, remonter l'installation **avant** `COPY . .` :
copier `pnpm-lock.yaml`, `pnpm-workspace.yaml`, le `package.json` racine et
ceux de chaque paquet, installer, **puis** copier les sources. La couche
d'install cesse alors d'être invalidée par une modification de source.

### 2.2 Les montages de cache BuildKit

`--mount=type=cache` pour le magasin pnpm et pour `.turbo`, afin que le cache
turbo survive d'une construction à l'autre : `db`, `utils`, `core`, `ui` et
`analytics` cessent d'être reconstruits quand ils n'ont pas bougé. C'est ce qui
attaque les ~70 s de préambule du dashboard.

### 2.3 Supprimer la couche morte

`RUN find . -name 'tsconfig.tsbuildinfo' -delete` disparaît, avec un mot dans le
message de commit disant pourquoi : `.dockerignore` l'a rendue inutile.

### 2.4 La vérification

Un déploiement chronométré, comparé au tableau ci-dessus. **Le chiffre à
regarder est l'étape d'install de l'API : 82 s → quelques secondes.**

### Point d'arrêt 2

---

## Lot 3 — Images multi-étage

Gain : ~39 s d'écriture d'image par déploiement, des dizaines de Go de disque,
et un démarrage de conteneur plus rapide.

Étage de construction : sources, dépendances de développement, magasin pnpm.
Étage d'exécution : `node:20.19.3-slim`, les dépendances de production et le
résultat de la construction. Pour le dashboard, `build/` et le strict
nécessaire à l'adaptateur Node.

Attention au piège connu du dépôt : `restore-bare-specifiers.mjs` pour `@cio/core`
et le `dist/` des paquets doivent suivre dans l'étage final, sinon l'API démarre
et échoue à l'import.

### Point d'arrêt 3

---

## Lot 4 — Hygiène disque

`docker builder prune` libère ~123 Go sur les 132 de cache BuildKit. Cela
**n'accélère rien** ; cela évite qu'un disque à 77 % devienne un disque plein
pendant un déploiement — panne qui, elle, coûte une soirée.

À faire après le lot 2, pour ne pas jeter un cache que le nouveau
`--mount=type=cache` viendrait de rendre utile.

---

## Commits

Convention du dépôt (Conventional Commits), messages en français, sans
attribution d'agent. Un commit par étape numérotée quand elle se tient seule,
sinon un par section. Le message dit **ce que la mesure a montré**, pas
seulement ce que le code fait.
