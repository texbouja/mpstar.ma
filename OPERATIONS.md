# Exploitation du VPS — état et suite

> Pour la session Claude Code qui travaille **sur le VPS**.
>
> État vérifié au 29 août 2026, 3h. **Tu peux agir sur place** : ce document
> donne l'état, les contraintes et ce qui reste, pas une suite de commandes à
> exécuter à l'aveugle.
>
> **Lance-toi sous `ubuntu`, pas sous root.** Root se justifiait pour
> l'installation — comptes, `sshd`, Docker — et cette phase est finie. `ubuntu`
> a `sudo` NOPASSWD : il obtient root quand il en a besoin, chaque élévation est
> horodatée, et les fichiers qu'il crée par inadvertance n'appartiennent pas à
> root. C'est précisément l'accident que §1 demande d'éviter dans `/opt/mpstar`.

---

## 1. Cadre

Production d'un centre de classes préparatoires. La base contiendra des comptes
d'élèves, leurs copies et leurs notes. Une sauvegarde nocturne tourne désormais
sur la machine (§5), mais **aucune copie ne quitte encore le VPS** tant que le
tirage depuis le poste local n'est pas branché — donc une perte de la machine
reste définitive.

- **Propose, n'exécute pas** : `docker volume rm`, `docker compose down -v`,
  `dropdb`, `rm -rf` hors zone de travail, `git push --force`.
- **Le dépôt est en lecture seule** depuis cette machine (deploy key). Tout
  changement de code se fait sur le poste local, puis `git pull` ici.
- **Ne crée rien en root dans `/opt/mpstar`.** L'arborescence appartient à
  `deploy` ; un fichier root dedans fait échouer ses builds en `EACCES` plus
  tard, et le message ne dit jamais pourquoi. Utilise `sudo -u deploy -H`.

Répartition des droits pour ce qui reste :

| Tâche | Compte |
| --- | --- |
| `git pull`, build, `mpstar.sh`, `docker compose` | `sudo -u deploy -H` |
| nginx, compte `mpstar-backup`, `cron`, serveur de courrier, redémarrage noyau | `ubuntu` + `sudo` |
| Rien | root en session ouverte |

`ubuntu` n'est pas dans le groupe `docker` — c'est voulu : les commandes Docker
passent par `deploy`, qui possède l'arborescence.

---

## 2. État vérifié

### Machine

`169.58.239.245` · 11 Gio RAM · 6 cœurs · 190 Go libres · Ubuntu 24.04

> **Mise à jour noyau en attente** (6.8.0-136 → 6.8.0-138). Un redémarrage est
> requis et n'a pas eu lieu. À planifier — la pile redémarre seule si
> `restart: unless-stopped` est posé avant (§4).

### Comptes et accès

| | État |
| --- | --- |
| `root` | connexion SSH **fermée** |
| `ubuntu` | compte humain, `sudo` NOPASSWD, clé `cbouja@L13` |
| `deploy` | groupe `docker`, propriétaire de `/opt/mpstar`, pas de `sudo` |
| `mpstar-backup` | créé le 29 août — shell réel, hors groupe `docker`, mot de passe verrouillé. `authorized_keys` **vide** : en attente de la clé publique du poste local (§5) |

`sshd` : `PasswordAuthentication no`, `PermitRootLogin no`,
`KbdInteractiveAuthentication no`, posés dans
`/etc/ssh/sshd_config.d/00-hardening.conf` — nommé pour être lu **avant**
`50-cloud-init.conf`, qui remet `PasswordAuthentication yes` et gagnerait sinon.

GitHub : deploy key **lecture seule**, clé dans `/home/deploy/.ssh/`.

### Pile

`/opt/mpstar`, construite depuis les sources. Images `mpstar-api`,
`mpstar-dashboard`, `mpstar-jobs` + `postgres:16-alpine`, `redis:7-alpine`,
`minio/minio`.

**Tous les ports sont liés à `127.0.0.1`** — vérifié injoignable depuis
l'extérieur sur 3081, 3082, 9000, 9001, 5432, 6379.

**`nginx/1.24.0` occupe 80 et 443.** La question Caddy contre nginx est tranchée
(§4b) : nginx est resté, et sert cinq vhosts — `mpstar.ma` + `www`, `app`, `api`,
`media`, `mail`. Caddy 2.11.4 reste installé mais inutilisé.

Le conteneur **`stalwart`** s'ajoute à la pile : c'est le serveur de courrier
(§4 bis). Il vit dans `/opt/mail`, pas dans `/opt/mpstar`, et publie 25, 465, 587
et 993 sur toutes les interfaces — les seuls ports de la machine, avec 22, 80 et
443, à être joignables depuis Internet.

### DNS

`mpstar.ma`, `www`, `app`, `api`, `media`, `mail` → `169.58.239.245`. Tous
résolvent.

Le courrier a ajouté, le 29 août : `MX 10 mail.mpstar.ma.`, `v=spf1 mx -all`,
deux clés DKIM (`v1-rsa-20260828` et `v1-ed25519-20260828`), et
`_dmarc` en `p=none`. Le **PTR** de l'IP dit `mail.mpstar.ma` et boucle
correctement. Vérifié depuis Gmail : SPF, DKIM et DMARC en `PASS`.

### Base

`exam_paper`, `exam_paper_resource` et `lesson_resource` présentes. La migration
manquante du journal drizzle a été corrigée (`d88490f`) et appliquée ici le
28 août.

---

## 3. À faire en premier — ✅ fait le 28 août

Conservé pour la reprise après chaque mise à jour du dépôt :

```bash
sudo -u deploy -H bash -c 'cd /opt/mpstar && git pull && ./mpstar.sh start'
```

Puis vérifier les trois tables :

```bash
sudo -u deploy -H bash -c "cd /opt/mpstar && docker compose --env-file .env exec -T postgres \
  psql -U postgres -d mpstar -tAc \"SELECT tablename FROM pg_tables \
  WHERE tablename LIKE 'exam_paper%' OR tablename='lesson_resource' ORDER BY 1;\""
```

L'entrypoint de l'API applique les migrations au démarrage.

---

## 4. Ce qui reste, par ordre

### a. Le service `mpstar` — ✅ en service depuis le 28 août

`docker/Dockerfile.mpstar` et le service `mpstar` existent désormais (port
**3083**, sur la boucle locale). C'est le site du centre : bibliothèque publique
de sujets, et l'espace de classe derrière authentification.

Construit et démarré au premier `deploy.sh`. Il sert `mpstar.ma` depuis le
29 août (§4b). Deux points le distinguent du dashboard :

- **Aucun argument de build.** `apps/mpstar` ne lit sa configuration que par
  `$env/dynamic/*`, donc rien n'est figé dans le paquet : changer une URL demande
  un redémarrage, pas une reconstruction.
- **`MPSTAR_ORIGIN` doit être posé dans `.env`** (`https://mpstar.ma`).
  `adapter-node` compare l'en-tête `Origin` des envois de formulaire à cette
  valeur ; si elle est fausse, **les pages s'affichent et chaque formulaire
  répond 403** — connexion comprise. C'est un mode d'échec silencieux, à
  vérifier en premier si un formulaire ne passe pas.

Le build réclame `NODE_OPTIONS=--max-old-space-size=8072`, déjà dans le
Dockerfile : l'éditeur tire TipTap et ProseMirror par le paquet UI partagé. Sur
11 Gio cela passe **si les builds restent sérialisés** — ne les parallélise pas.

### b. Proxy — ✅ nginx, routage complet

**Tranché : nginx est resté**, avec certbot. Caddy n'a pas été adopté. Les vhosts
sont dans `/etc/nginx/sites-available/`, un fichier par nom, et partagent
`/etc/nginx/snippets/proxy-common.conf`.

L'apex a basculé le 29 août : `mpstar.ma` sert le site du centre au lieu de
rediriger vers le dashboard.

> **`www` redirige vers l'apex, il ne sert pas l'application.** `adapter-node`
> compare l'en-tête `Origin` des envois de formulaire à `MPSTAR_ORIGIN`
> (`https://mpstar.ma`). Servir la même application sous `www` ferait répondre
> **403 à chaque formulaire**, connexion comprise, sans message d'erreur.

```
mpstar.ma                 → 127.0.0.1:3083     site du centre
www.mpstar.ma             → 301 vers mpstar.ma
app.mpstar.ma             → 127.0.0.1:3082     dashboard
api.mpstar.ma             → 127.0.0.1:3081     API
media.mpstar.ma           → 127.0.0.1:9000     MinIO, URL présignées
app.mpstar.ma/media/*     → 127.0.0.1:9000     bucket média public
mail.mpstar.ma            → 127.0.0.1:8080     administration du courrier (§4 bis)
```

La double route média n'est pas une erreur. `mpstar.sh` **dérive**
`OBJECT_STORAGE_MEDIA_PUBLIC_BASE_URL` de `DASHBOARD_ORIGIN` et la réécrit à
chaque `start` : la valeur sera toujours `https://app.mpstar.ma/media`. Inutile
de la forcer ailleurs, elle sera écrasée. `OBJECT_STORAGE_PUBLIC_ENDPOINT`, lui,
n'est jamais touché par le script — d'où `media.mpstar.ma` pour les URL
présignées des seaux `documents` et `videos`.

Sur `app.mpstar.ma`, utiliser `handle /media/*` et **non** `handle_path` : MinIO
sert le seau à `/media/<clé>`, le préfixe doit être conservé.

Ne pas exposer la console MinIO (9001) publiquement.

### c. `restart: unless-stopped` — ✅ fait

Posé sur les **huit** conteneurs, `stalwart` compris. Vérifié le 29 août : la
pile et le courrier se relèvent seuls après un redémarrage de la machine.

### d. Route `/health` — ❌ toujours absente

`https://api.mpstar.ma/health` répond **404**. C'est du code, donc §9 : poste
local. Nécessaire pour la supervision et pour un basculement sans coupure (§6).

---

## 4 bis. Le serveur de courrier — ✅ en service depuis le 29 août

L'application avait besoin d'émettre : sans expéditeur, ni validation d'adresse
ni mot de passe oublié, et le premier administrateur restait enfermé dehors par
la fenêtre de vérification. Le choix s'est porté sur **Stalwart v0.16** plutôt
que mailcow : mailcow demande 6 Gio, le build du dashboard a un pic mesuré à
5,16 Gio, et 6 + 5,16 sur 11 Gio, c'est l'OOM à chaque déploiement. Stalwart
tourne à **120 Mo**.

Il vit dans **`/opt/mail`**, délibérément hors du dépôt applicatif — §1 dit que
`/opt/mpstar` est en lecture seule, et un MTA n'est pas du code applicatif.

| | |
| --- | --- |
| Déploiement | `sudo -u deploy -H docker compose -f /opt/mail/docker-compose.yaml up -d` |
| Administration | `https://mail.mpstar.ma/admin/` (nginx → `127.0.0.1:8080`) |
| Identifiants | `/opt/mail/COMPTES.md` (0600 `deploy`) |
| Enregistrements DNS | `/opt/mail/DNS.md`, dont ceux **à ne pas publier** |
| Certificat | `mail.mpstar.ma`, recopié pour l'uid 2000 par `/etc/letsencrypt/renewal-hooks/deploy/stalwart-certs.sh` |
| Compte de service | `notify@mpstar.ma`, alias `postmaster@`, `dmarc@`, `abuse@`, `help@` |

**L'application dépend maintenant de ce serveur.** Les cinq variables `SMTP_*` de
`/opt/mpstar/.env` pointent sur `mail.mpstar.ma:465`. Si le courrier tombe, les
inscriptions et les mots de passe oubliés tombent avec lui.

L'API et les jobs joignent le serveur par un **alias réseau Docker**
`mail.mpstar.ma` sur `mpstar_default`. Ce n'est pas un raffinement : le retour en
épingle vers l'IP publique est bloqué depuis un conteneur, et un alias sur l'IP
interne casserait la vérification du nom dans le certificat.

Toute la configuration vit dans une base RocksDB (`/opt/mail/data`) — il n'y a
pas de fichier TOML à éditer. `config.json` ne dit qu'une chose : où se trouve
cette base. Le reste se pilote par l'API JMAP de gestion :

```bash
curl -s -u "admin:<mot de passe>" -H 'Content-Type: application/json' \
  -X POST http://127.0.0.1:8080/jmap/ \
  -d '{"using":["urn:stalwart:jmap"],"methodCalls":[["x:Domain/get",{"ids":null},"c0"]]}'
```

Les types portent le préfixe `x:` — `x:Domain`, `x:Account`, `x:SystemSettings`,
`x:NetworkListener`, `x:Certificate`, `x:DkimSignature`. Les changements
d'écoute et de certificat **ne prennent effet qu'après un redémarrage** du
conteneur.

**Reste à faire :** durcir DMARC en `quarantine` puis `reject` après quelques
jours de rapports lus dans `postmaster@mpstar.ma`, et décider du sort de
`boujaida@mpstar.ma`, qui n'a pas encore de boîte réelle.

---

## 5. Sauvegardes — automatiques ici, rien hors machine

`mpstar.sh backup` fait `pg_dump | gzip` et miroite le volume MinIO dans
`/opt/mpstar/backups/`. **Le `cron` est posé depuis le 29 août ; il n'y a
toujours aucune copie hors machine.**

Conception arrêtée : `cron` sur le VPS, et **le poste local tire** par
`rsync over ssh`. Le VPS n'a ainsi besoin d'aucun accès sortant ni d'aucune
identité ailleurs.

**Corrigé et éprouvé le 28 août** (`c7c7633`), sur une pile réelle :

| | État |
| --- | --- |
| `gzip --rsyncable` | ✅ |
| écriture en `.tmp` puis `mv` atomique | ✅ |
| MinIO miroité en arborescence, plus de `tar.gz` nocturne | ✅ |
| rétention `BACKUP_KEEP` (14 par défaut) | ✅ |
| `LAST-BACKUP.txt` horodaté | ✅ |
| **`restore`** — vérifie l'archive, exige le nom de la base, sauvegarde avant | ✅ |

**Fait ici le 29 août :**

- `cron` de `deploy` : `15 3 * * * /usr/local/sbin/mpstar-backup-cron.sh`.
  Le script journalise dans `backups/backup.log` (élagué à 2000 lignes) et
  **prévient par courriel en cas d'échec** — ce que le document écartait faute de
  serveur de courrier, qui existe depuis §4 bis. Chemin d'alerte éprouvé.
  Destinataire et mot de passe dans `/etc/mpstar/backup-notify.env` (0640
  `root:deploy`).
- Compte de tirage **`mpstar-backup`** : shell réel, hors groupe `docker`, mot de
  passe verrouillé.

> Le compte ne peut pas s'appeler `backup` : Debian réserve ce nom (uid 34,
> `/var/backups`, `nologin`). Réutiliser cet utilisateur système aurait de plus
> buté sur le piège `nologin` documenté plus bas.

**Reste à faire :** poser la clé publique du poste local dans
`/home/mpstar-backup/.ssh/authorized_keys` — le fichier existe, il est vide —
sous la forme contrainte ci-dessous, puis brancher le tirage et éprouver
`restore` depuis la copie tirée.

> **`--fuzzy` est obligatoire côté tirage.** `--rsyncable` seul ne sert à rien :
> avec des noms horodatés, `rsync` n'a aucun fichier de référence et retransfère
> tout. Mesuré : 164 Ko sans, 12 Ko avec les deux.
>
> **Jamais `--delete` au tirage.** La rétention est dissociée — le VPS garde 14
> vidages, le poste en garde davantage. `--delete` propagerait l'élagage et
> détruirait l'archive longue.

`restore` ne restaure **pas** MinIO : le miroir dans `backups/minio/` doit être
recopié dans le volume séparément. La commande le dit à la fin plutôt que de le
laisser croire.

Forme de la clé à poser (`rrsync` est en `/usr/bin/rrsync`) —

```
restrict,command="rrsync -ro /opt/mpstar/backups" ssh-ed25519 …
```

Tirage depuis le poste local :

```bash
rsync -av --fuzzy --partial \
  mpstar-backup@169.58.239.245:./ ~/sauvegardes/mpstar/
```

> `--shell /usr/sbin/nologin` **casse le dispositif** : `sshd` exécute la commande
> forcée à travers le shell de l'utilisateur. La restriction vient de
> `restrict,command=`, pas du shell.

Le contrôle de fraîcheur appartient au **poste local** : c'est lui qui tire, et
c'est la machine que l'exploitant regarde. L'alerte par courriel posée ici couvre
le `cron` qui échoue, pas la machine qui meurt — une machine morte n'envoie
aucun avertissement.

**`restore` doit être écrit, puis éprouvé depuis la copie du poste**, pas depuis
le VPS. C'est le seul essai qui valide la chaîne entière.

---

## 6. Déploiement sans coupure

Exigence de l'exploitant : aucune latence perceptible lors des mises à jour.
`docker compose up -d --build` interrompt le service pendant la reconstruction —
insuffisant.

À concevoir sur place. Un proxy qui attend qu'un conteneur soit sain avant de lui
envoyer du trafic résout la moitié du problème ; d'où l'intérêt de `/health`
(§4d) avant de s'y attaquer.

---

## 7. Pièges déjà rencontrés — ne pas les refaire

| Piège | État |
| --- | --- |
| `mpstar.sh start` tirait `classroomio/*` de Docker Hub, remplaçant la pile par l'amont et rejouant ses migrations sur la base | **corrigé** : construit depuis les sources par défaut. `--images` opte explicitement pour l'amont |
| Ports publiés sur `0.0.0.0` — console MinIO joignable depuis Internet | **corrigé** dans les deux fichiers compose |
| Un pare-feu ne couvre pas les ports publiés par Docker : les paquets ne traversent pas la chaîne `INPUT` d'`ufw` | à savoir |
| Migration présente en fichier mais absente de `meta/_journal.json` : jamais appliquée | **corrigé** ; vérifie le journal, pas le dossier |
| Clone en `/root` (mode 700) : `deploy` n'y accède jamais | **corrigé**, déplacé en `/opt/mpstar` |
| `adduser --disabled-password` rend `sudo` inutilisable — PAM ne peut authentifier | à savoir |
| `nologin` empêche l'exécution d'une commande forcée SSH | à savoir |
| `proxyTrustedNetworks` de Stalwart n'est pas la liste des proxys émettant `X-Forwarded-For` mais celle des réseaux parlant le **protocole PROXY** : y mettre le réseau Docker coupe toute connexion venant de l'hôte, sur tous les ports | **rencontré le 29 août** ; à laisser vide tant que nginx n'envoie pas d'en-tête PROXY |
| `backup` est un compte système réservé par Debian (uid 34) | à savoir : le compte de tirage s'appelle `mpstar-backup` |

---

## 8. Points ouverts, à ne pas trancher seul

- **`ubuntu` a `sudo` NOPASSWD.** Une clé compromise donne root sans second
  contrôle. Resserrer supprime la commodité — décision de l'exploitant.
- **`ALLOW_VIDEO_UPLOAD`** refuse par défaut ; le téléversement de vidéo est
  interdit côté API. Le dashboard offre encore le bouton, qui répond 403 sans
  explication. Finition d'interface, à faire côté poste local.
- **Redémarrage pour le noyau** — §4c est fait, donc la pile se relèvera seule.
  Reste à choisir l'heure avec l'exploitant ; la coupure touchera aussi le
  courrier quelques secondes.
- **Chiffrement des sauvegardes (`age`)** — déduplication contre résistance à une
  compromission du VPS. On ne peut pas avoir les deux.

---

## 8 bis. La procédure courante

### Avant de lancer une session ici

Sous `ubuntu` :

```bash
sudo -u deploy -H git -C /opt/mpstar pull
cd /opt/mpstar
```

Le `pull` en premier : sans lui la session lit une version périmée de ce
document et des scripts, ce qui a déjà coûté un incident.

### Le cycle complet

```
      POSTE LOCAL                              VPS
 ┌──────────────────────┐            ┌──────────────────────────┐
 │ 1. éditer            │            │                          │
 │ 2. build + tests     │            │                          │
 │ 3. format:check      │            │                          │
 │ 4. commit + push     │──GitHub──▶ │ 5. git pull   (deploy)   │
 └──────────────────────┘            │ 6. ./mpstar.sh start     │
                                     │ 7. vérifier              │
                                     └──────────────────────────┘
```

**Poste local** — rien n'est poussé sans ces trois vérifications :

```bash
pnpm format:check
pnpm --filter @cio/api build && pnpm --filter @cio/api exec vitest run
pnpm --filter @cio/dashboard build   # si le dashboard ou un paquet partagé change
pnpm --filter @cio/mpstar build      # si apps/mpstar change
```

**VPS** — une seule commande :

```bash
sudo -u deploy -H /opt/mpstar/deploy.sh
```

`deploy.sh` enchaîne : contrôles préalables, sauvegarde, `git merge --ff-only`,
construction **puis** bascule, attente de l'API, contrôle d'état.

Les images sont construites **une par une** (`api, jobs, dashboard, mpstar`) :
le dashboard et `mpstar` réclament chacun un tas de 8 Go, 5,16 Go de pic mesuré,
et deux en parallèle sur 11 Gio finissent en OOM. Il refuse avant
de toucher à quoi que ce soit si l'utilisateur est le mauvais, si l'arbre est
sale, si Docker est injoignable, ou si l'avance n'est pas un fast-forward.

**Aucun drapeau ne change ce qui est déployé** — c'est délibéré. `mpstar.sh start`
en a un, et son défaut a un jour installé ClassroomIO amont sur la production.
`mpstar.sh` reste pour `backup` et `restore`, que `deploy.sh` appelle.

```bash
./deploy.sh --check       # contrôles seuls, ne déploie rien
./deploy.sh --no-backup   # saute l'instantané — à n'utiliser qu'en connaissance de cause
```

En cas d'échec, le script nomme le commit précédent et la marche à suivre. Une
migration de schéma, elle, ne se défait pas par un retour en arrière du code :
c'est `./mpstar.sh restore` qu'il faut alors.

### Quand l'exploitant veut faire intervenir cette session

Elle est autonome pour tout ce qui vit **sur la machine** : proxy, certificats,
comptes système, `cron`, `systemd`, diagnostic, journaux, sauvegarde et
restauration, redémarrage de la pile.

Elle ne l'est pas pour le **code** (§9). Deux façons de le transmettre, selon
l'ampleur :

**Un diagnostic** — un fichier, un comportement attendu, une raison. C'est le
plus fréquent, et c'est ce qui a le plus de valeur : les deux défauts trouvés
d'ici (le CSP, la parallélisation du build) valaient par leur diagnostic, la
correction prenant ensuite dix minutes.

**Une proposition de code**, quand elle est petite et sûre :

```bash
git checkout -b fix/<sujet>
# …commits…
git checkout main          # ← indispensable
```

Puis signale la branche. Le poste local la récupère par `git fetch vps`, la
relit, la teste et l'intègre avec `./review.sh fix/<sujet>`.

> **Reviens sur `main` avant de terminer.** `deploy.sh` fait
> `git merge --ff-only origin/<branche courante>` : sur `fix/…` il n'y a pas de
> `origin/fix/…`, et le déploiement échoue. Un commit laissé sur `main` casse
> le `--ff-only` de la même façon.

**N'écris plus de fichiers `.patch`.** Une branche se relit avec un vrai diff, se
teste, et son historique survit ; un patch dans `/home/ubuntu` n'a ni auteur, ni
date, ni moyen d'être retrouvé plus tard.

Avant toute intervention, dire ce qui va être fait et attendre l'accord dès que
cela touche : la base, les ports, `sshd`, le proxy, ou l'arrêt d'un service.

---

## 9. Ce que cette machine ne peut pas faire

Le dépôt est en lecture seule ici. Tout ce qui suit se fait sur le poste local,
puis arrive par `git pull` :

- Dockerfile et service compose pour `apps/mpstar`
- corrections de `mpstar.sh`
- changements de schéma et migrations
- interface du dashboard

Si une de ces choses est nécessaire, **décris précisément ce qu'il faut et
pourquoi** — l'exploitant la fera porter côté local.

### Travail en attente côté poste local

Deux chantiers, décrits ici parce qu'ils ont été constatés sur la machine mais ne
peuvent pas y être faits.

**1. Route `/health` sur l'API** (§4d, préalable au §6)

`https://api.mpstar.ma/health` répond 404 aujourd'hui. Attendu :

- `apps/api/src/routes/health/health.ts`, exporté par `routes/health/index.ts`,
  monté dans `app.ts` par `.route('/health', healthRouter)` — un seul segment
  racine, conformément à `CLAUDE.md`.
- Pas d'authentification : la route sert au proxy et à la supervision, qui
  n'ont pas de session.
- Un seul type de réponse. Proposition :
  `{ success: true, data: { status: 'ok' | 'degraded', postgres: boolean, redis: boolean } }`,
  avec 200 tant que le processus répond et 503 si une dépendance manque — c'est
  la distinction dont un basculement sans coupure a besoin.
- La vérification des dépendances passe par les fonctions de requête existantes
  (`packages/db`), jamais par un accès direct à Drizzle depuis la route.
- Poser ensuite `healthcheck:` sur le service `api` dans `docker-compose.yaml`,
  comme `postgres` et `redis` en ont déjà un.

**2. Le bouton de téléversement vidéo répond 403 sans explication** (§8)

Le garde-fou côté API est délibéré et bien placé : `assertVideoUploadAllowed()`
(`apps/api/src/utils/video-upload.ts`) refuse la présignature quand
`ALLOW_VIDEO_UPLOAD` n'est pas `true`, c'est-à-dire là où le coût de stockage
s'engage. Ce qui manque est côté interface : le dashboard affiche toujours le
bouton, et l'utilisateur reçoit un 403 muet.

Attendu : désactiver le contrôle et dire pourquoi, avec un renvoi vers
l'insertion d'une vidéo externe, qui reste autorisée. La copie passe par
`en.json` puis `pnpm translate`, jamais en dur dans le composant.

Le dashboard doit donc connaître l'état du drapeau. Il n'existe pas aujourd'hui
d'endpoint de capacités d'instance ; le plus simple est un
`PUBLIC_ALLOW_VIDEO_UPLOAD` côté dashboard, **dérivé par `mpstar.sh`** à partir
de la valeur de l'API — exactement le procédé déjà employé pour
`OBJECT_STORAGE_MEDIA_PUBLIC_BASE_URL`, qui évite qu'un des deux fichiers `.env`
mente sur l'autre. Un drapeau recopié à la main dérive toujours.

> Constaté au passage : `app.ts` monte `/organization/sso`,
> `/organization/token-auth` et trois routes `/org-site/*` en chemins imbriqués,
> ce que `CLAUDE.md` interdit — les sous-routeurs doivent être composés dans
> `routes/{domaine}/index.ts`. Dette existante, à ne corriger que délibérément :
> les chemins publics ne changent pas, mais les types RPC du dashboard suivent
> l'arborescence des routeurs.

---

## 10. Contexte

`AGENTS.md` (lié par `CLAUDE.md`) porte les conventions de code. `tmp/` est
gitignoré, donc absent de ce clone.

| Ici | Dans le socle ClassroomIO |
| --- | --- |
| classe | `cohort` |
| professeur | `TUTOR` (rôle 2) |
| sujet de concours | `exam_paper` |
| ressource de leçon | `lesson_resource` — markdown composé à l'ingestion |
