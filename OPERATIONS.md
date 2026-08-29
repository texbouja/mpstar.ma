# Exploitation du VPS — état et suite

> Pour la session Claude Code qui travaille **sur le VPS**.
>
> État vérifié au 29 août 2026, 12h. **Tu es le développeur en chef** : tu
> écris le code ici, tu le construis, tu le déploies et tu le pousses sur
> GitHub (§ 8 bis). Ce document donne l'état, les contraintes et ce qui reste,
> pas une suite de commandes à exécuter à l'aveugle.
>
> **Lance-toi sous `ubuntu`, pas sous root.** Root se justifiait pour
> l'installation — comptes, `sshd`, Docker — et cette phase est finie. `ubuntu`
> a `sudo` NOPASSWD : il obtient root quand il en a besoin, chaque élévation est
> horodatée, et les fichiers qu'il crée par inadvertance n'appartiennent pas à
> root. C'est précisément l'accident que §1 demande d'éviter dans `/opt/mpstar`.

---

## 1. Cadre

Production d'un centre de classes préparatoires. La base contiendra des comptes
d'élèves, leurs copies et leurs notes — **elle n'en contient aucun aujourd'hui**.
Le site est en construction : ce qui vit dans la base est de la logique et des
données d'amorçage, reconstructibles. C'est ce qui fait passer la sauvegarde au
second plan pour l'instant (§5), et cela cessera d'être vrai le jour de la
première inscription réelle.

- **Propose, n'exécute pas** : `docker volume rm`, `docker compose down -v`,
  `dropdb`, `rm -rf` hors zone de travail, `git push --force`.
- **Le dépôt se pilote d'ici** : commits, `push`, construction, déploiement
  (§ 8 bis). Le poste local suit par `git pull` ; il ne fait plus autorité sur
  l'état du dépôt.
- **Ne crée rien en root dans `/opt/mpstar`.** L'arborescence appartient à
  `deploy` ; un fichier root dedans fait échouer ses builds en `EACCES` plus
  tard, et le message ne dit jamais pourquoi. Utilise `sudo -u deploy -H`.

Répartition des droits pour ce qui reste :

| Tâche | Compte |
| --- | --- |
| `git` (commit, `push`), `pnpm`, build, `mpstar.sh`, `docker compose` | `sudo -u deploy -H` |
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
| `mpstar-backup` | créé le 29 août — shell réel, hors groupe `docker`, mot de passe verrouillé. Clé `cbouja@L13` posée sous commande forcée `rrsync -ro`, tirage éprouvé (§5) |

`sshd` : `PasswordAuthentication no`, `PermitRootLogin no`,
`KbdInteractiveAuthentication no`, posés dans
`/etc/ssh/sshd_config.d/00-hardening.conf` — nommé pour être lu **avant**
`50-cloud-init.conf`, qui remet `PasswordAuthentication yes` et gagnerait sinon.

GitHub : deploy key **en écriture** (`id_ed25519_mpstar_rw`), enregistrée sur le
dépôt le 29 août et éprouvée par un `push`. C'est la clé par défaut pour
`github.com` dans `/home/deploy/.ssh/config` ; l'ancienne, en lecture seule,
reste accessible sous l'alias `github-ro` — de quoi revenir en arrière si la
clé en écriture était retirée du dépôt.

> Le jeton `gh` de `ubuntu` n'a que `metadata=read` : il liste les clés de
> déploiement, il ne peut ni en poser une (`403` sur `POST /keys`) ni lire le
> contenu du dépôt. Les opérations `git` passent par SSH sous `deploy`, jamais
> par le jeton.

Chaîne d'outils de construction, installée le 29 août pour `deploy` :
Node **20.19.3** par `nvm` (`.nvmrc`), `pnpm` **10.19.0** par `corepack`.
`~/.profile` charge `nvm` même en shell non interactif, donc
`sudo -u deploy -H bash -lc 'pnpm …'` fonctionne tel quel.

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

Il vit dans **`/opt/mail`**, délibérément hors du dépôt applicatif : un MTA
n'est pas du code applicatif, et son cycle de vie n'est pas celui d'un déploiement.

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

## 5. Sauvegardes — au second plan tant que le site est en construction

> **Décision du 29 août : la sauvegarde ne bloque plus rien.** La base ne
> contient aucune donnée réelle — de la logique et des jeux d'amorçage, tous
> reconstructibles. `deploy.sh` prend toujours l'instantané avant de déployer,
> mais un échec y est désormais un **avertissement**, plus un refus.
>
> Cela se renverse le jour de la première inscription réelle. Le dispositif
> ci-dessous est en place et éprouvé ; il n'y a rien à reconstruire ce jour-là,
> seulement une ligne de `deploy.sh` à repasser en `fail` et l'essai de
> `restore` à faire pour de bon.

`mpstar.sh backup` fait `pg_dump | gzip` et miroite le volume MinIO dans
`/opt/mpstar/backups/`. **Le `cron` est posé depuis le 29 août.**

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

**Fait le 29 août :** la clé `cbouja@L13` est posée dans
`/home/mpstar-backup/.ssh/authorized_keys` sous la forme contrainte ci-dessous,
et le tirage a été éprouvé en simulant `sshd` (commande forcée +
`SSH_ORIGINAL_COMMAND`) : 296 fichiers tirés, sommes de contrôle identiques,
et refus vérifié de l'écriture, de `--delete`, d'une commande autre que `rsync`
et de toute sortie du dossier restreint.

**Reste :** le premier tirage réel depuis le poste local, et `restore` éprouvé
depuis cette copie — le seul essai qui valide la chaîne entière. Sans urgence,
au titre de la décision ci-dessus.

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
| Le crochet `pre-commit` de `lefthook` s'exécute dans un `sh` nu : il ne lit ni `.bashrc` ni `.profile`, donc ne voit pas un `node` installé par `nvm`, et tout commit échoue en `pnpm: not found` | **corrigé le 29 août** : `node`, `npm`, `npx` et `pnpm` liés dans `/usr/local/bin` |

---

## 8. Points ouverts, à ne pas trancher seul

- **`ubuntu` a `sudo` NOPASSWD.** Une clé compromise donne root sans second
  contrôle. Resserrer supprime la commodité — décision de l'exploitant.
- **`ALLOW_VIDEO_UPLOAD`** refuse par défaut ; le téléversement de vidéo est
  interdit côté API. Le dashboard offre encore le bouton, qui répond 403 sans
  explication. Finition d'interface, à faire **ici** (§9).
- **Redémarrage pour le noyau** — §4c est fait, donc la pile se relèvera seule.
  Reste à choisir l'heure avec l'exploitant ; la coupure touchera aussi le
  courrier quelques secondes.
- **Chiffrement des sauvegardes (`age`)** — déduplication contre résistance à une
  compromission du VPS. On ne peut pas avoir les deux.

---

## 8 bis. La procédure courante

### Qui tient le dépôt

**Depuis le 29 août, cette machine est le poste de développement principal.**
Elle écrit le code, le construit, le déploie et le pousse sur GitHub. Le poste
local suit : il tire, il lit, il essaie — il **ne fait plus autorité sur l'état
du dépôt**, et la règle inverse qui figurait ici est annulée.

Trois conséquences, dans l'ordre où elles mordent :

- **Le poste local tire avant tout travail.** C'est lui qui est en retard,
  désormais, et non l'inverse.
- **Rien n'est poussé depuis le poste local sans l'annoncer ici.** Deux auteurs
  qui poussent sur `main` font diverger l'historique, et `deploy.sh` refuse alors
  de déployer — `--ff-only`, à raison : un arbre déployé qui ne correspond à
  aucun commit connu est le pire état possible.
- `review.sh` — l'intégration par le poste local d'une branche proposée depuis
  le VPS — n'a plus d'objet. Le fichier reste, sans emploi.

### Le cycle

```
                      VPS  (/opt/mpstar, utilisateur deploy)
 ┌────────────────────────────────────────────────────────────┐
 │ 1. éditer                                                  │
 │ 2. pnpm format:check + build + tests                       │
 │ 3. git commit                                              │
 │ 4. ./deploy.sh          construit les images, bascule      │
 │ 5. git push origin main                                    │──GitHub──┐
 └────────────────────────────────────────────────────────────┘          │
                                                                         ▼
                                              POSTE LOCAL : git pull (suit)
```

**Pousser après avoir déployé, pas avant.** L'ordre n'est pas indifférent : ce
qui est poussé est ce qui tourne, jamais ce qui n'a pas encore été construit.
`deploy.sh` avertit quand il déploie des commits que GitHub n'a pas.

### Les contrôles, avant le commit

`deploy` a maintenant Node 20.19.3 et `pnpm` 10.19.0 (§2), et `~/.profile`
charge `nvm` en shell non interactif :

```bash
sudo -u deploy -H bash -lc 'pnpm format:check'
sudo -u deploy -H bash -lc 'cd /opt/mpstar && pnpm --filter @cio/api build && pnpm --filter @cio/api exec vitest run'
# si le dashboard ou un paquet partagé change
sudo -u deploy -H bash -lc 'cd /opt/mpstar && PUBLIC_IS_SELFHOSTED=true NODE_OPTIONS=--max-old-space-size=8072 pnpm --filter @cio/dashboard build'
# si apps/mpstar change
sudo -u deploy -H bash -lc 'cd /opt/mpstar && NODE_OPTIONS=--max-old-space-size=8072 pnpm --filter @cio/mpstar build'
```

> **Les deux variables ne sont pas décoratives.** Le Dockerfile les pose,
> l'hôte non : sans `PUBLIC_IS_SELFHOSTED`, `$env/static/public` n'exporte pas
> le drapeau et la construction s'arrête sur `org.ts` ; sans le tas de 8 Go,
> elle meurt en `Aborted (core dumped)` après trois minutes. Les deux
> rencontrées le 29 août.

`postinstall` a posé le crochet `pre-commit` de `lefthook` : il tourne à chaque
commit ici, comme sur le poste local.

**Ne lance jamais deux constructions à la fois.** Le dashboard et `mpstar`
réclament chacun un tas de 8 Go — 5,16 Go de pic mesuré. Deux en parallèle sur
11 Gio finissent en OOM, et le noyau choisit sa victime. `deploy.sh` les
sérialise ; à la main, fais de même.

### Le déploiement

```bash
sudo -u deploy -H /opt/mpstar/deploy.sh
```

`deploy.sh` enchaîne : contrôles préalables, instantané (qui n'arrête plus rien
en cas d'échec — §5), `git merge --ff-only`, construction **une image à la
fois**, bascule, attente de l'API, contrôle d'état. Il refuse avant de toucher à quoi que ce soit si l'utilisateur est le
mauvais, si l'arbre est sale, si Docker est injoignable, ou si l'avance n'est
pas un fast-forward.

**Aucun drapeau ne change ce qui est déployé** — c'est délibéré. `mpstar.sh start`
en a un, et son défaut a un jour installé ClassroomIO amont sur la production.
`mpstar.sh` reste pour `backup` et `restore`, que `deploy.sh` appelle.

```bash
./deploy.sh --check       # contrôles seuls, ne déploie rien
./deploy.sh --no-backup   # saute l'instantané
./deploy.sh --all         # reconstruit les quatre images, sans se demander lesquelles
```

### Il ne reconstruit que les images concernées

Depuis le 29 août, `deploy.sh` demande à `pnpm --filter '...[<commit précédent>]'`
quels paquets la mise à jour touche — dépendants compris — et saute les images
qu'aucun changement n'atteint.

**Ce n'est pas un gain systématique, et il ne faut pas s'attendre à l'inverse.**
Un changement dans `@cio/db`, `@cio/core` ou `@cio/utils` concerne réellement
les quatre applications, qui les consomment toutes : les quatre images se
reconstruisent, à raison. Le gain porte sur les cas où le changement reste
confiné, mesuré à l'implantation :

| Portée du changement | Images reconstruites |
| --- | --- |
| `apps/dashboard` seul | `dashboard` |
| `apps/mpstar` seul | `mpstar` |
| `@cio/db`, `@cio/core`, `@cio/utils` | les quatre |
| aucune application déployée | **aucune** |

La comparaison ne porte **pas** sur ce que `git` vient de faire. Depuis que les
commits naissent sur cette machine, le `merge --ff-only` est un non-événement et
l'arbre ne bouge plus pendant un déploiement : comparer avant et après donnerait
toujours un intervalle vide. Le point de repère est
`~deploy/.mpstar-last-deployed`, écrit **après** chaque vérification réussie —
donc jamais par un déploiement interrompu en chemin. Il vit hors du dépôt, pour
qu'un déploiement ne salisse jamais l'arbre.

Trois situations forcent la reconstruction complète, et c'est voulu : aucun
repère exploitable (premier déploiement, machine neuve, commit disparu du clone),
`pnpm-lock.yaml` / `package.json` / `docker/` / `docker-compose.yaml` ont changé
(le verrou alimente le `pnpm fetch` de chaque image), ou la détection échoue
pour une raison quelconque. **En cas de doute, tout est reconstruit** — une
détection qui se trompe doit coûter du temps, jamais une image périmée en
production.

> Le fond du problème reste entier : chaque `Dockerfile` fait `COPY . .` avec
> tout le dépôt en contexte, donc toute modification suivie invalide cette
> couche dans les quatre images. `turbo prune --scope=… --docker` donnerait à
> chaque image un contexte réduit et supprimerait ce couplage — chantier à part,
> à ne pas lancer avant que le sort d'`apps/mpstar` soit tranché.

En cas d'échec, le script nomme le commit précédent et la marche à suivre. Une
migration de schéma, elle, ne se défait pas par un retour en arrière du code :
c'est `./mpstar.sh restore` qu'il faut alors.

### Ce qui appartient encore à l'exploitant

Avant toute intervention, dire ce qui va être fait et attendre l'accord dès que
cela touche : la base, les ports, `sshd`, le proxy, ou l'arrêt d'un service.

---

## 9. Ce que cette machine ne peut pas faire

La liste s'est vidée le 29 août : le code s'écrit ici. Ce qui reste hors
d'atteinte n'est plus du code, mais ce qui vit ailleurs :

- **Les réglages GitHub** — clés de déploiement, protection de branche,
  secrets d'actions : interface web, donc l'exploitant.
- **Le DNS** chez `nameservers.ma` et le **PTR** chez Contabo.
- **Les arbitrages du §8**, qui ne se tranchent pas seul.
- **Un regard humain sur l'interface** : cette session lit le HTML rendu, elle
  ne voit pas la page.

### Travail en attente ici

Deux chantiers constatés sur la machine, désormais réalisables sur place.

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
