# VPS — cadre de travail

> **⚠ Périmé — voir [`OPERATIONS.md`](OPERATIONS.md).**
> Ce document décrivait une machine vierge. L'installation a eu lieu le 28 août :
> comptes, SSH durci, Docker, pile construite et démarrée, ports fermés. Plusieurs
> sections ci-dessous ne correspondent plus à l'état réel. Conservé pour les
> décisions et leurs motifs.

> Document destiné à la session Claude Code qui travaille **sur le VPS**.
> Il décrit ce que la machine doit devenir, ce qui est décidé, et ce qui manque.
> Versionné : il arrive par `git pull`.
>
> État au 28 août 2026 · **rien n'est encore déployé**

---

## 1. Où tu te trouves

Cette machine est destinée à héberger **mpstar.ma** en production : la plateforme
web d'un centre de classes préparatoires. La base contiendra des comptes
d'élèves, leurs copies et leurs notes.

Trois conséquences, à tenir pour acquises :

- **Aucune commande destructive sans demande explicite.** `docker volume rm`,
  `dropdb`, `rm -rf`, `docker compose down -v`, `git push --force` : rien de tout
  cela ne se lance « pour voir ». Le volume `mpstar_postgres-data` contient les
  données réelles.
- **Vérifier avant d'écraser.** Un `.env` sur cette machine porte des secrets qui
  n'existent nulle part ailleurs. Les regénérer casse les sessions en cours et,
  si `PRIVATE_SERVER_KEY` désynchronise, l'authentification entière.
- **Ce dépôt est en lecture seule depuis le VPS** (deploy key). Le développement
  se fait sur le poste local ; ici on déploie, on observe, on restaure.
- **Cette session tourne en `root`**, provisoirement, pour la mise en place des
  comptes et l'administration système. Elle basculera ensuite sous un compte
  ordinaire — d'où la règle de §3 : tant qu'on est `root`, ne rien créer dans
  l'arborescence de travail.

Si une action te paraît nécessaire mais franchit une de ces lignes : la proposer,
ne pas la faire.

---

## 2. Ce qui est décidé, et qu'il ne faut pas rouvrir

| Décision | Pourquoi |
| --- | --- |
| **Aucun GitHub Actions** | Runner privé gratuit = 8 Go RAM ; le build du dashboard réclame plus (§5) |
| **Build sur le VPS**, déclenché par SSH | Le VPS a les cœurs ; GitHub ne sert qu'à l'historique |
| Dépôt GitHub **privé**, `texbouja/mpstar.ma` | Le code est fermé ; l'AGPL n'oblige pas à publier le dépôt |
| Sauvegardes **tirées** par le poste local, en `rsync over ssh` | Le VPS n'a besoin d'aucun accès sortant ni d'aucune identité ailleurs |
| Sauvegardes **hors Seafile** | Restaurer ne doit pas dépendre d'un second service |
| Les données ne vont **chez aucun tiers** | Une copie sur la machine de l'exploitant est légitime ; un nuage ne l'est pas |

---

## 3. Ce que la machine doit avoir

### Comptes

**État de départ :** seuls `root` et `ubuntu` existent. La connexion SSH de
l'exploitant se fait en `root`, et **cette session Claude tourne également en
`root`** — provisoirement, le temps de la mise en place. Elle basculera ensuite
sous un compte ordinaire.

#### Le point qui change le raisonnement

**Appartenir au groupe `docker` équivaut à être `root`.** Un membre de ce groupe
lance `docker run -v /:/hôte` et lit ou écrit tout le système de fichiers avec
les droits `root`, sans `sudo` et sans trace.

Conséquence directe : un compte « non privilégié » créé pour construire et
déployer, mais membre du groupe `docker`, **n'est pas non privilégié**. Ne pas lui
accorder une confiance qu'il ne mérite pas.

#### Les trois comptes, et ce que chacun achète réellement

| Compte | Groupes | Ce que cela apporte |
| --- | --- | --- |
| `admin` *(ou `ubuntu`)* | `sudo` | Connexion humaine. **Gain réel** |
| `deploy` | `docker` | Séparation des identifiants et des accidents. **Pas une barrière** |
| `backup` | *aucun* | Lecture seule des sauvegardes. **Isolation réelle** |

**`admin` — à faire.** L'argument habituel (« `root` est un nom connu, donc forcé
en brute ») ne vaut que contre l'authentification par mot de passe ; avec une clé
seule, il tombe. Le vrai motif est plus prosaïque : **la panne que l'on rencontre
réellement est une faute de frappe, pas un attaquant.** Un `rm -rf` mal placé en
`root` est irrémédiable ; sous un compte ordinaire, il échoue. Et `sudo` horodate
ce qui a été lancé — ce qui compte d'autant plus qu'un agent opère sur la machine.

*Vérifier d'abord si `ubuntu` ne suffit pas :* les images Contabo le livrent
souvent déjà dans `sudo`. `id ubuntu` et `cat ~ubuntu/.ssh/authorized_keys`
répondent en deux secondes, et évitent peut-être de créer quoi que ce soit.

**`backup` — à faire.** Le seul des trois qui constitue une frontière véritable,
précisément parce qu'il n'a **pas** besoin de Docker. Il ne possède rien, et sa
clé est contrainte à une commande unique :

```
restrict,command="rrsync -ro /opt/mpstar/backups" ssh-ed25519 AAAA…
```

Une clé sans phrase de passe — inévitable pour un `cron` sur le poste distant —
qui malgré tout ne vaut pas un accès à la machine.

> **Lui laisser un shell réel.** La tentation est de poser
> `--shell /usr/sbin/nologin` pour verrouiller le compte. **Cela casse le
> dispositif :** `sshd` exécute la commande forcée *à travers le shell de
> l'utilisateur*. Avec `nologin`, le shell affiche son message et sort — `rrsync`
> ne démarre jamais, et la connexion échoue sans expliquer pourquoi.
> La restriction vient de `restrict,command=`, pas du shell.

**`deploy` — optionnel, pour de bonnes raisons.** Pas la sécurité (groupe
`docker`), mais deux choses honnêtes : la deploy key GitHub vit dans *son*
`~/.ssh` plutôt que dans celui de `root`, et une commande maladroite pendant un
build n'atteint pas `/etc`. De l'hygiène, pas une barrière.

*(Ce qui en ferait une vraie barrière serait Docker en mode rootless — au prix du
réseau, des ports sous 1024 et du pilote de stockage. Disproportionné ici.)*

#### Le piège de la bascule : les fichiers appartenant à `root`

C'est le problème que cette configuration produit à coup sûr si on n'y prend pas
garde, et il ne se manifeste qu'**après** le passage sous un compte ordinaire.

Si `root` clone le dépôt et lance `pnpm install`, alors `node_modules/`, les
`dist/`, `.svelte-kit/` et les caches appartiennent à `root`. Le jour où `deploy`
reprend la main, ses builds échouent en `EACCES` sur des chemins qu'il ne peut ni
écrire ni supprimer — et le message ne dit jamais « mauvais propriétaire ».

**La règle, tant que cette session tourne en `root` :**

> Faire l'administration système (paquets, comptes, `sshd`, pare-feu, Docker),
> **et rien qui crée des fichiers dans l'arborescence de travail.**

Le clone se fait directement sous le compte cible, jamais en `root` puis
transféré. *(`/opt/mpstar` est une proposition, pas une décision — mais une fois
choisi, le chemin apparaît dans la clé `rrsync`, les unités `systemd` et le
`cron` : le changer plus tard coûte plus qu'il n'y paraît.)*

```bash
install -d -o deploy -g deploy /opt/mpstar
sudo -u deploy git clone git@github.com:texbouja/mpstar.ma.git /opt/mpstar
```

Si un build a déjà eu lieu en `root`, le rattrapage est simple mais doit être
complet — y compris les caches invisibles :

```bash
chown -R deploy:deploy /opt/mpstar
# `**` ne descend pas récursivement sans `shopt -s globstar` : passer par find.
find /opt/mpstar -name node_modules -maxdepth 4 -type d -prune -exec rm -rf {} +
sudo -u deploy pnpm install --frozen-lockfile
```

Attention aussi au magasin pnpm : `root` l'écrit dans `/root/.local/share/pnpm`,
que `deploy` ne verra pas. Il reconstruira le sien, c'est sans gravité — mais le
premier `pnpm install` sous `deploy` sera long.

#### Mise en place

```bash
# --- admin : compte humain, sudo ---
adduser --gecos "" admin          # demande un mot de passe : en poser un (voir ci-dessous)
usermod -aG sudo admin
install -d -m 700 -o admin -g admin /home/admin/.ssh
# y déposer la clé publique du poste, puis :
chmod 600 /home/admin/.ssh/authorized_keys
chown admin:admin /home/admin/.ssh/authorized_keys

# --- deploy : build et déploiement (APRÈS l'installation de Docker) ---
adduser --disabled-password --gecos "" deploy
getent group docker >/dev/null || { echo "groupe docker absent — installer Docker d'abord"; }
usermod -aG docker deploy

# --- backup : lecture seule des sauvegardes, shell réel (cf. encadré plus haut) ---
adduser --disabled-password --gecos "" backup
# authorized_keys de backup : la ligne restrict/rrsync ci-dessus
```

> **`admin` doit avoir un mot de passe.** `adduser --disabled-password` place `*`
> dans `/etc/shadow` : PAM ne peut alors authentifier personne, et **`sudo` devient
> inutilisable** — l'étape 1 ci-dessous échouerait, sans que le message le dise
> clairement. C'est pourquoi `admin` est créé *sans* ce drapeau.
>
> Ce mot de passe n'est pas un affaiblissement : la connexion reste par clé
> (`PasswordAuthentication no`), et le mot de passe ne sert qu'au second passage de
> `sudo`. C'est précisément la « deuxième porte » qui manque quand on travaille en
> `root` — et elle vaut d'autant plus qu'un agent opère sur cette machine.
>
> `deploy` et `backup`, eux, n'ont pas de `sudo` et se connectent uniquement par
> clé : `--disabled-password` y est correct.

> **Ordre :** `usermod -aG docker deploy` échoue tant que Docker n'est pas
> installé — le groupe n'existe pas encore. Créer `deploy` après §3 « Docker »,
> ou revenir poser l'appartenance ensuite.

#### Ordre, et comment ne pas se verrouiller dehors

1. Créer `admin` **avec un mot de passe**, y déposer la clé, vérifier `sudo -v`
2. **Depuis une seconde session**, se connecter en `admin` et confirmer que
   `sudo` répond — **en gardant la session `root` ouverte**
3. Seulement alors : `PermitRootLogin no`, puis `systemctl reload sshd`
4. Reconfirmer depuis une troisième connexion avant de fermer `root`

L'étape 2 est celle qu'on saute quand on est pressé. Sur un VPS, s'en remettre
ensuite à la console de secours de Contabo coûte bien plus de temps qu'elle n'en
fait gagner.

*(Fermer `PermitRootLogin` n'empêche pas cette session-ci de continuer : elle est
déjà ouverte. Elle ne pourra simplement plus se rouvrir en `root` — ce qui est le
but.)*

### SSH — durcissement

*(Après les comptes : `PermitRootLogin no` sans compte `admin` fonctionnel ferme
la porte de l'intérieur.)*

Un VPS Contabo est balayé dans les minutes qui suivent sa mise en service.
C'est donc à faire **le jour même**, en suivant l'ordre en quatre temps ci-dessus.

```
PasswordAuthentication no
PermitRootLogin no
KbdInteractiveAuthentication no
```

`PasswordAuthentication no` est la ligne qui compte : tant qu'elle est absente,
la seule chose qui protège la machine est la robustesse d'une chaîne de
caractères, face à un adversaire qui essaie sans se lasser.

Trois clés distinctes, à ne pas confondre :

| Sens | Nature | Restriction |
| --- | --- | --- |
| poste → VPS | `ed25519`, phrase de passe côté poste | accès complet |
| VPS → GitHub | deploy key | **lecture seule** |
| poste → VPS, tirage des sauvegardes | `ed25519` sans phrase de passe | `restrict,command="rrsync -ro <dir>"` |

La troisième mérite l'attention : sans phrase de passe parce qu'un `cron` local
n'a pas d'`ssh-agent`, donc **inutilisable pour autre chose** que lire ce dossier.
`rrsync` est livré avec `rsync`.

### Docker

Docker Engine + le plugin `compose` v2. La pile tourne en conteneurs ; rien
(Postgres, Redis, MinIO) n'est installé nativement.

### Node — seulement si tu construis hors conteneur

`.nvmrc` fixe **v20.19.3**, pnpm **10.19.0**. Les Dockerfiles embarquent déjà la
bonne version ; Node n'est nécessaire sur l'hôte que pour un build hors Docker.

### GitHub

Clone par deploy key. `git log`, `git blame`, `git show` fonctionnent ensuite
hors ligne — **aucun jeton n'est requis pour lire l'historique**, seulement pour
`git pull`.

---

## 4. La pile

```
docker-compose.yaml
├── postgres  16-alpine   127.0.0.1:5432
├── redis      7-alpine   127.0.0.1:6379
├── minio                 9000 (S3) · 9001 (console)
├── minio-init            crée les seaux videos / documents / media
├── api        Hono       3081
├── dashboard  SvelteKit  3082
└── jobs       BullMQ     ×5 workers
```

### Deux pièges dans `mpstar.sh`

**Corrigé le 28 août : `mpstar.sh` construit désormais depuis les sources par
défaut.** Auparavant il tirait `classroomio/*` de Docker Hub — c'est arrivé une
fois sur le VPS réel : la pile a été remplacée par ClassroomIO amont (pas de
français par défaut, pas de classes, pas de sujets) et les migrations de l'amont
ont été rejouées sur la base de production.

`--build` reste accepté et sans effet. `--images` existe pour tirer
délibérément l'amont, et prévient qu'il ne s'agit pas de MPStar.

**`restore` n'existe pas.** `backup` oui (§7), `restore` non. Une sauvegarde
qu'on n'a jamais su relire est une intention, pas une sauvegarde.

---

## 5. Construire

Le point qui décide de la faisabilité, **mesuré le 28 août** sur le poste de
développement :

| | Résultat |
| --- | --- |
| Build dashboard au tas Node par défaut (~4 Go) | **échoue** — `JavaScript heap out of memory` |
| Avec `--max-old-space-size=8192` | passe, **pic 5,16 Go** sur l'arbre de processus |

`docker/Dockerfile.dashboard` pose déjà `NODE_OPTIONS="--max-old-space-size=8072"`.
**Vérifie la RAM disponible avant le premier build.** En dessous d'environ 8 Go
utilisables, il faut du swap — sinon le build meurt sans message clair, ou le noyau
tue un autre conteneur pour lui faire de la place.

À rapporter : `free -h`, `nproc`, `df -h`.

Ordre imposé par les dépendances :

```bash
pnpm --filter @cio/api^...       build && pnpm --filter @cio/api       build
pnpm --filter @cio/dashboard^... build && pnpm --filter @cio/dashboard build
```

---

## 6. Ce qui manque — à traiter, pas à contourner

Liste honnête de ce qui n'existe pas encore. Ne pas les découvrir un par un en
production.

### a. `apps/mpstar` n'est pas déployable

**C'est le manque le plus important.** L'application construite pendant l'été —
classes, cours, leçons, exercices, copies, notes, sujets publics — vit dans
`apps/mpstar`. Elle **n'a ni Dockerfile ni service compose**.

La pile telle qu'elle est déploierait le dashboard ClassroomIO, pas le site du
centre. `docker/Dockerfile.dashboard` est le modèle à recopier : même base
`node:20.19.3-slim`, même `pnpm fetch` puis `--offline`, adapter les filtres et
le port. `apps/mpstar` est en `adapter-node`, donc `CMD ["node", "build/index.js"]`
s'applique aussi.

### b. Aucun proxy inverse, aucun TLS

La pile n'expose que des ports en clair. Il manque la terminaison TLS et le
routage de deux noms :

```
mpstar.ma       → apps/mpstar   (site public + espace de classe)
app.mpstar.ma   → dashboard      (administration ClassroomIO)
```

Caddy demande le moins de configuration pour Let's Encrypt. À arbitrer avec
l'exploitant — d'autres services viendront sur cette machine (Seafile au moins),
donc le proxy les concernera aussi.

### c. MinIO est exposé sur toutes les interfaces

```yaml
ports:
  - '9000:9000'   # ← pas de 127.0.0.1
  - '9001:9001'   # ← console d'administration
```

Postgres et Redis sont correctement liés à `127.0.0.1` ; MinIO ne l'est pas. Sur
une machine publique, cela expose l'API objet **et sa console d'administration**.
À corriger avant la mise en ligne : lier à `127.0.0.1` et passer par le proxy,
ou filtrer au pare-feu.

### d. `OBJECT_STORAGE_*` est requis, et son absence ne se voit pas au démarrage

Sans ces variables dans l'environnement de l'API, tout dépôt de fichier répond
**500** — leçons, documents, figures des sujets. La pile démarre normalement ;
la panne n'apparaît qu'au premier téléversement.

Variables : `OBJECT_STORAGE_ENDPOINT`, `_PUBLIC_ENDPOINT`, `_ACCESS_KEY_ID`,
`_SECRET_ACCESS_KEY`, `_FORCE_PATH_STYLE`, `_MEDIA_PUBLIC_BASE_URL`.

`_MEDIA_PUBLIC_BASE_URL` doit être une **URL publique stable** : les figures des
sujets de concours sont écrites en dur dans le HTML au moment de l'import. Une
URL qui change casse toutes les images déjà importées.

### e. Points de production non traités

`restart: unless-stopped` sur postgres/redis/minio · route `/health` ·
supervision · `CIO_VERSION` épinglé · commande `restore`.

---

## 7. Sauvegardes

`mpstar.sh backup` produit aujourd'hui :

- `pg_dump | gzip` → `backups/mpstar-db-<horodatage>.sql.gz`
- `tar czf` du volume MinIO → `backups/mpstar-minio-<horodatage>.tar.gz`

Le poste local tire par `rsync over ssh`, selon `cron` local. **Quatre corrections
à porter**, chacune mesurée ou vérifiée, pas déduite :

### `gzip --rsyncable`, et `--fuzzy` au tirage — les deux ou rien

Avec des noms horodatés, `rsync` n'a aucun fichier de référence à l'arrivée.
`--fuzzy` lui fait chercher un nom voisin comme base. Mais `--fuzzy` seul ne sert
à rien : un `gzip` ordinaire ne partage aucun bloc avec la veille.

| Configuration | Fichier | Transféré |
| --- | --- | --- |
| `gzip` horodaté, sans `--fuzzy` | 164 Ko | **164 Ko** |
| `gzip` horodaté + `--fuzzy` | 164 Ko | **164 Ko** |
| **`--rsyncable` + `--fuzzy`** | 168 Ko | **12 Ko** |

*(Mesure locale ; `--no-whole-file` n'a servi qu'à forcer l'algorithme delta, que
`rsync` désactive entre deux chemins locaux. Par SSH il est actif par défaut.)*

### Jamais `--delete` au tirage

La rétention est **dissociée** : le VPS garde peu, le poste garde beaucoup.
`--delete` propage l'élagage du VPS vers le poste et détruit l'archive longue —
exactement ce que la copie sert à constituer.

### Ne pas archiver MinIO, le synchroniser

MinIO range chaque objet dans son propre dossier et **ne le modifie jamais** :

```
/data/documents/obIcY5RkU90Mw25CRYSza-cours-test.pdf/xl.meta
```

Un `tar czf` nocturne produit une archive neuve : avec 5 Go de polycopiés
accumulés, ce sont 5 Go transférés chaque nuit. Un `rsync` de l'arborescence
transfère un PDF le jour de son dépôt, et plus jamais. *(Un `tar` hebdomadaire
garde son intérêt : une capture cohérente, restaurable d'un bloc.)*

### Écriture atomique

`pg_dump | gzip > backups/db-<date>.gz` crée le fichier dès la première ligne. Un
tirage qui part pendant ce temps copie un vidage tronqué **sous son nom
définitif** — plus rien ne le distingue ensuite d'une sauvegarde valide.

```bash
pg_dump … | gzip --rsyncable > "$f.tmp" && mv "$f.tmp" "$f"
```

### Détails qui font échouer ce genre de chaîne

- **Le `PATH` de `cron` n'est pas le tien** — `docker` y est souvent introuvable.
- **Un échec de `cron` est silencieux** sur une machine sans serveur de courrier.
  Le contrôle de fraîcheur a sa place **côté poste local** : c'est lui qui tire, et
  c'est la machine que l'exploitant regarde.
- **Décalage base/fichiers** : `pg_dump` et la copie MinIO ne sont pas pris au même
  instant. Sans gravité ici — les objets ne changent pas après dépôt — mais à
  savoir avant de s'étonner d'un document manquant après restauration.

---

## 8. Déployer

Exigence posée par l'exploitant : **aucune latence perceptible lors des mises à
jour**. `docker compose up -d --build` d'un service interrompt le service pendant
la reconstruction — donc insuffisant tel quel.

Piste : construire les images sous un tag neuf, puis basculer. À concevoir sur
place, en fonction du proxy retenu (§6b) — un proxy qui sait attendre qu'un
conteneur soit sain avant de lui envoyer du trafic résout la moitié du problème.

Séquence de base :

```bash
git pull                    # deploy key, lecture seule
./mpstar.sh backup          # avant de toucher quoi que ce soit
# build + bascule
```

---

## 9. Ce qu'il est utile de rapporter

Le poste local n'a aucune visibilité sur cette machine. Sont utiles, dans l'ordre :

1. `free -h`, `nproc`, `df -h` — décide si le build tient (§5)
2. Version de Docker et du plugin compose
3. Ce que `sshd -T | grep -E 'passwordauthentication|permitrootlogin'` répond
4. Si un pare-feu est actif, et ce qu'il laisse passer
5. Les autres services déjà prévus sur la machine — Seafile au moins — parce
   qu'ils partagent les ports 80/443 et le disque

---

## 10. Contexte du projet

`AGENTS.md` (lié par `CLAUDE.md`) porte les conventions de code et la discipline
de commit. Il vaut ici comme sur le poste local.

`tmp/` contient les rapports de conception — **il est gitignoré**, donc absent de
ce clone. Ce fichier-ci en reprend ce qui concerne la machine.

Vocabulaire, parce qu'il diffère de celui de ClassroomIO :

| Ici | Dans le socle |
| --- | --- |
| classe | `cohort` |
| professeur | `TUTOR` (rôle 2) |
| sujet de concours | `exam_paper` — ajout propre au projet |
| ressource de leçon | `lesson_resource` — markdown composé à l'ingestion |
