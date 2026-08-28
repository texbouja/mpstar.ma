# Exploitation du VPS — état et suite

> Pour la session Claude Code qui travaille **sur le VPS**.
>
> État vérifié au 28 août 2026, 12h. **Tu peux agir sur place** : ce document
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
d'élèves, leurs copies et leurs notes. Il n'y a **aucune sauvegarde hors machine
à ce jour** (§5) — donc toute perte est définitive.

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
| Caddy, compte `backup`, `cron`, redémarrage noyau | `ubuntu` + `sudo` |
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
| `backup` | **n'existe pas encore** (§5) |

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

**`nginx/1.24.0` occupe 80 et 443**, avec un certificat Let's Encrypt du 26 août
et une page d'attente — posé délibérément par l'exploitant avant tout hébergement.

Caddy 2.11.4 est installé mais **ne peut pas prendre ces ports tant que nginx les
tient**. Deux voies (§4b) : garder nginx et y ajouter les vhosts, ou l'arrêter au
profit de Caddy. Vérifier d'abord ce qui tourne :

```bash
sudo ss -tlnp | grep -E ':(80|443)\b'
systemctl status caddy nginx --no-pager | head -20
ls /etc/nginx/sites-enabled/ /etc/letsencrypt/live/ 2>/dev/null
```

### DNS

`mpstar.ma`, `www`, `app`, `api`, `media` → `169.58.239.245`. Tous résolvent.

### Base

`exam_paper` et `exam_paper_resource` présentes. **`lesson_resource` manque** —
la migration existait en fichier mais pas dans le journal drizzle. Corrigé dans
`d88490f`, **non encore tiré ici**.

---

## 3. À faire en premier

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

### a. Le service `mpstar` — conteneurisé, jamais démarré ici

`docker/Dockerfile.mpstar` et le service `mpstar` existent désormais (port
**3083**, sur la boucle locale). C'est le site du centre : bibliothèque publique
de sujets, et l'espace de classe derrière authentification.

Il n'a **jamais tourné sur cette machine**. Au premier `deploy.sh` il sera
construit et démarré comme les autres.

Deux points le distinguent du dashboard :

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

### b. Proxy — TLS et routage

**Trancher d'abord :** nginx sert déjà l'apex avec un certificat valide. Caddy
demande beaucoup moins de configuration pour quatre noms (TLS automatique, pas de
certbot à cadencer), mais l'adopter suppose d'arrêter nginx et de refaire la page
d'attente. Garder nginx suppose quatre vhosts et certbot. À proposer à
l'exploitant, pas à décider seul.

```
mpstar.ma, www.mpstar.ma  → 127.0.0.1:3083     site du centre
app.mpstar.ma             → 127.0.0.1:3082     dashboard
api.mpstar.ma             → 127.0.0.1:3081     API
media.mpstar.ma           → 127.0.0.1:9000     MinIO, URL présignées
app.mpstar.ma/media/*     → 127.0.0.1:9000     bucket média public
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

### c. `restart: unless-stopped`

Absent de `postgres`, `redis`, `minio` dans `docker-compose.yaml`. Sans lui, un
redémarrage de la machine — celui du noyau, par exemple — laisse la pile éteinte.

### d. Route `/health`

Pour la supervision et pour un basculement sans coupure (§6).

---

## 5. Sauvegardes — rien n'est en place

`mpstar.sh backup` existe : `pg_dump | gzip` et `tar czf` du volume MinIO, dans
`/opt/mpstar/backups/`. **Aucun `cron`, aucune copie hors machine, et `restore`
n'existe pas.**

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

Reste à faire **ici** : le `cron`, le compte `backup`, et la clé `rrsync`.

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

Compte `backup` à créer : pas de `docker`, **un shell réel**, clé contrainte —

```
restrict,command="rrsync -ro /opt/mpstar/backups" ssh-ed25519 …
```

> `--shell /usr/sbin/nologin` **casse le dispositif** : `sshd` exécute la commande
> forcée à travers le shell de l'utilisateur. La restriction vient de
> `restrict,command=`, pas du shell.

Le contrôle de fraîcheur appartient au **poste local** : c'est lui qui tire, et
c'est la machine que l'exploitant regarde. Un `cron` qui échoue ici est
silencieux — pas de serveur de courrier.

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

---

## 8. Points ouverts, à ne pas trancher seul

- **`ubuntu` a `sudo` NOPASSWD.** Une clé compromise donne root sans second
  contrôle. Resserrer supprime la commodité — décision de l'exploitant.
- **`ALLOW_VIDEO_UPLOAD`** refuse par défaut ; le téléversement de vidéo est
  interdit côté API. Le dashboard offre encore le bouton, qui répond 403 sans
  explication. Finition d'interface, à faire côté poste local.
- **Redémarrage pour le noyau** — à planifier avec l'exploitant, après §4c.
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

Elle ne l'est pas pour le **code** (§9). Dans ce cas, produire une description
précise — fichier, comportement attendu, raison — que l'exploitant portera côté
local.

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
