# Exploitation du VPS — état et suite

> Pour la session Claude Code qui travaille **sur le VPS**.
>
> **Lance-toi sous `ubuntu`, pas sous root.** Root se justifiait pour
> l'installation — comptes, `sshd`, Docker — et cette phase est finie. `ubuntu`
> a `sudo` NOPASSWD : il obtient root quand il en a besoin, chaque élévation est
> horodatée, et les fichiers qu'il crée par inadvertance n'appartiennent pas à
> root. C'est précisément l'accident que §1 demande d'éviter dans `/opt/mpstar`.
> Remplace `VPS.md`, écrit avant l'installation et devenu partiellement faux.
>
> État vérifié au 28 août 2026, 12h. **Tu peux agir sur place** : ce document
> donne l'état, les contraintes et ce qui reste, pas une suite de commandes à
> exécuter à l'aveugle.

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

Caddy 2.11.4 installé, **non configuré**, ports 80/443 libres.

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

### a. Le site n'existe pas encore — `apps/mpstar` n'est pas conteneurisé

**C'est le manque principal.** Ce qui tourne aujourd'hui est le dashboard
ClassroomIO (administration). L'application du centre — classes, cours, leçons,
exercices, copies, notes, sujets publics — vit dans `apps/mpstar` et **n'a ni
Dockerfile ni service compose**.

`docker/Dockerfile.dashboard` est le modèle : même base `node:20.19.3-slim`,
`pnpm fetch` puis `--offline`, `adapter-node` donc `CMD ["node", "build/index.js"]`.
Adapter les filtres pnpm et le port (3083 libre).

Deux dépendances de build à connaître, elles ont déjà coûté du temps :

- L'éditeur importe ses sources via l'alias `$src/*`, que le paquet attend de son
  hôte. Sans lui : `Rollup failed to resolve import "$src/tools"`.
- Le build du dashboard exige `NODE_OPTIONS=--max-old-space-size=8072` (déjà dans
  son Dockerfile). Pic mesuré 5,16 Go ; au tas par défaut il meurt en OOM. Sur
  11 Gio cela passe **si les builds sont sérialisés** — ne les parallélise pas.

### b. Caddy — TLS et routage

```
mpstar.ma, www.mpstar.ma  → apps/mpstar        (pas encore disponible : 4a)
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

Quatre corrections à porter dans `mpstar.sh`, chacune mesurée :

| | Pourquoi |
| --- | --- |
| `gzip --rsyncable` | `gzip` ordinaire change tout le flux à la moindre modification : 164 Ko transférés au lieu de 12 Ko. **Sans effet si `--fuzzy` manque côté tirage** — les deux ou rien |
| écriture en `.tmp` puis `mv` | un tirage pendant l'écriture copie un vidage tronqué **sous son nom définitif**, indiscernable ensuite d'une sauvegarde valide |
| `rsync` de l'arborescence MinIO, pas `tar czf` | chaque objet MinIO est un dossier immuable ; l'archive est neuve chaque nuit, donc 5 Go retransférés indéfiniment au lieu des seuls objets nouveaux |
| jamais `--delete` au tirage | la rétention est dissociée — VPS peu, poste beaucoup. `--delete` propage l'élagage et détruit l'archive longue |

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
