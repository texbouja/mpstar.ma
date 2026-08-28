# MPStar.ma

Plateforme web du centre de classes préparatoires **MPStar** — gestion des classes,
des cours et des sujets de concours.

> **Statut : en construction.** La charpente fonctionnelle est en place ; le
> déploiement et la chaîne CI/CD ne le sont pas encore.

## Ce que fait la plateforme

**Espace de classe** (authentifié)

- **Classes** — chaque classe (cohorte) porte ses droits ; l'équipe enseignante
  d'une classe est propagée aux cours qui lui sont rattachés.
- **Cours** — un cours par (matière × classe). Chapitres, leçons, exercices.
- **Leçons** — rédigées dans l'éditeur TipTap, formules composées par KaTeX à
  l'affichage.
- **Exercices et copies** — l'élève répond, le professeur note question par
  question avec appréciation ; le total est recalculé côté serveur.
- **Suivi** — barre de progression pour l'élève, carnet de notes classe ×
  exercices pour le professeur.
- **Documents** — fichiers joints à une leçon, stockés en objet, liens re-signés
  à chaque affichage.

**Espace public**

- **Bibliothèque de sujets de concours** — énoncés et corrigés, classés par
  matière, filière, concours, année et épreuve.

## Deux canaux éditoriaux

Le contenu entre par deux voies distinctes, et c'est délibéré :

| Canal | Rédaction | Moteur mathématique | Rendu |
| --- | --- | --- | --- |
| Synthèse dans l'application | éditeur TipTap | KaTeX | dans le navigateur |
| Contenu académique lourd | azprose, application externe (markdown/LaTeX) | MathJax | **figé à l'ingestion**, SVG en ligne |

La composition à l'ingestion est le point qui compte : une page publique de sujet
ne charge **aucune bibliothèque mathématique**. Elle est du HTML simple, rapide et
indexable — ce qui importe pour un site de prépa consulté depuis un téléphone.
MathJax apporte en outre ce que KaTeX ne sait pas faire : les macros LaTeX à
argument optionnel, et des extensions comme `physics` ou `mathtools`.

Un dépôt d'archive (`bundle.json`, markdown, figures) importe un sujet complet :
les figures partent au stockage objet, leurs chemins sont réécrits, les formules
sont composées, et un ré-import de la version corrigée met à jour sans dupliquer.

## Origine et licence

MPStar.ma est un fork de **[ClassroomIO](https://github.com/classroomio/classroomio)**,
dont il reprend le socle : monorepo Turborepo/pnpm, API Hono, tableau de bord
SvelteKit, Drizzle/PostgreSQL, Better Auth. Le travail propre à ce dépôt porte sur
les classes de prépa, les sujets de concours et la chaîne d'ingestion MathJax.

Le projet conserve la licence de ClassroomIO : **GNU AGPL v3.0** — voir
[`LICENSE`](LICENSE).

L'AGPL comporte une obligation qui vaut d'être connue : **exploiter une version
modifiée en tant que service réseau oblige à en proposer le code source complet
aux utilisateurs de ce service** (article 13). Cela s'applique que ce dépôt soit
public ou privé.

> **Note :** le champ `"license"` de `package.json` porte encore `MIT`, hérité tel
> quel de l'amont. Le fichier `LICENSE` (AGPL-3.0) fait foi ; l'incohérence vient
> de ClassroomIO et n'a pas été introduite ici.

## Getting Started

To get a local copy up and running, please follow these simple steps.

### Prerequisites

Here is what you need to be able to run MPStar.ma

- **[Node.js](https://nodejs.org/)** (Version: >=20.19.3) — _required_
- **[pnpm](https://pnpm.io/installation)** (v10) — _required_; the package scripts call `pnpm` directly, so npm/yarn are not substitutes
- **[Docker](https://docs.docker.com/engine/install/)** — _required_; runs Postgres + Redis (no local install of those needed)

### Project Structure

This repo is a monorepo that consists of these primary apps:

1. `website`: The landing page of MPStar hosted [here](https://mpstar.ma)
2. `api`: The api service that handles PDF, video processing, Emailing and Notifications.
3. `dashboard`: The web application that runs the learning management system hosted [here](https://app.mpstar.ma).
4. `docs`: Official documentation of MPStar hosted [here](https://mpstar.ma/docs)

The repository also contains shared packages under `packages/` (for example `packages/db`, `packages/utils`, and `packages/ui`).

## Development

### Local Setup

> **Before you start:** make sure **pnpm** and **Docker** are installed (see
> [Prerequisites](#prerequisites)). New to the project? Read
> [`DEV_SETUP_NOTES.md`](DEV_SETUP_NOTES.md) first — it's a full step-by-step
> walkthrough with a troubleshooting reference for the errors you're likely to hit.

1. Cloner le dépôt :

   ```bash
   git clone https://github.com/texbouja/mpstar.ma.git
   ```

2. Go to project folder:

   ```bash
   cd mpstar.ma
   ```

3. Set up Node (using `nvm`):

   ```bash
   nvm use
   ```

   You first might need to install the specific version and then use it:

   ```bash
   nvm install && nvm use
   ```

   You can install nvm from [here](https://github.com/nvm-sh/nvm).

4. Install dependencies:

   ```bash
   pnpm i
   ```

5. Set up your `.env` files:

   Each app reads its **own** `.env`. In `apps/api`, `apps/jobs` and `apps/dashboard`, duplicate
   `.env.example` to `.env` and fill the values below (host ports). The secret values are
   placeholders — **generate each one** with `openssl rand -hex 32` rather than copying
   the example text. The two `PRIVATE_SERVER_KEY` values **must match** — they
   authenticate the dashboard's server-to-server calls to the API, so generate it once
   and paste the same value into both files.

   - `apps/api/.env`:

     ```bash
     DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mpstar"
     REDIS_URL="redis://localhost:6379"
     PUBLIC_SERVER_URL="http://localhost:3002"
     TRUSTED_ORIGINS="http://localhost:5173"        # the dashboard dev origin
     BETTER_AUTH_SECRET="<generate-with-openssl-rand-hex-32>"
     PRIVATE_SERVER_KEY="<generate-with-openssl-rand-hex-32>"   # generate once; use the SAME value in the dashboard
     DASHBOARD_ORIGIN="http://localhost:5173"        # optional; used for invite/email links back to the dashboard
     ```

   - `apps/jobs/.env`:
      The jobs service handles background tasks (emails, media processing, analytics rollups, etc.).

      **Recommended setup** (simplest):

      ```bash
      cd apps/jobs
      ln -s ../../apps/api/.env .env  
     ```

   - `apps/dashboard/.env`:

     ```bash
     PUBLIC_SERVER_URL="http://localhost:3002"
     PRIVATE_SERVER_URL="http://localhost:3002"      # used by the SSR auth proxy — required, or login returns "API upstream not configured"
     PRIVATE_SERVER_KEY="<generate-with-openssl-rand-hex-32>"   # must match the API (paste the value generated above)
     PUBLIC_IS_SELFHOSTED=false
     ```

   - Running the background workers? Also create `apps/jobs/.env` (e.g. `cp apps/api/.env apps/jobs/.env`); it needs `REDIS_URL`. The `packages/db/.env` used by the DB scripts is set up in step 6.
   - Optional for self-hosted Enterprise-only features (SSO, token-auth, no-tracking): set `LICENSE_KEY` in `apps/api/.env`.
   - Optional upload size limits: set matching `UPLOAD_MAX_*_MB` values in **both** `apps/api/.env` and `apps/dashboard/.env` (see `apps/api/.env.example`). Defaults are 5 MB documents, 2 MB assignment files, 800 MB videos.

6. Start local infrastructure for API (Postgres + Redis) and seed the DB:

   ```bash
   docker compose -f docker-compose.yaml up -d postgres redis
   cp packages/db/.env.example packages/db/.env   # one-time (Windows: Copy-Item)
   pnpm --filter @cio/db db:setup:seed
   ```

   - Connect with `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/mpstar`
   - Connect with `REDIS_URL=redis://localhost:6379`
   - `db:setup:seed` creates the schema and seeds demo data once Postgres is up. The db scripts run with their own working directory, so they read `DATABASE_URL` from `packages/db/.env` (not `apps/api/.env`).

7. (Optional) Start MinIO locally for object storage (media/documents):

   ```bash
   docker compose -f docker-compose.yaml --profile minio up -d minio minio-init
   ```

   - Console Web UI: http://localhost:9001 (user/pass default `minioadmin` / `minioadmin`). Open in browser and select **Object Browser** to view buckets and uploaded files.
   - S3 endpoint: http://localhost:9000
   - Buckets created by `minio-init`: `videos`, `documents`, `media`
   - Browser presigned uploads work out of the box: Compose passes `MINIO_API_CORS_ALLOW_ORIGIN` (default `*`) from the **root `.env`** to the MinIO container — set it there if you need to restrict origins.
   - Add to `apps/api/.env` when using MinIO locally:
     - `OBJECT_STORAGE_ENDPOINT=http://localhost:9000`
     - `OBJECT_STORAGE_PUBLIC_ENDPOINT=http://localhost:9000`
     - `OBJECT_STORAGE_ACCESS_KEY_ID=minioadmin`
     - `OBJECT_STORAGE_SECRET_ACCESS_KEY=minioadmin`
     - `OBJECT_STORAGE_FORCE_PATH_STYLE=true`
     - `OBJECT_STORAGE_MEDIA_PUBLIC_BASE_URL=http://localhost:9000/media`

8. Run the local app services in separate terminals:

   ```bash
   pnpm api:dev
   ```

   ```bash
   pnpm dashboard:dev
   ```

   - If you see `Failed to resolve entry for package "@cio/..."`, the shared workspace packages haven't been built yet (their `dist/` is missing). Build them once with `pnpm build`, then re-run the dev commands.

9. Default local URLs:

   - `api`: [http://localhost:3002](http://localhost:3002)
   - `dashboard`: [http://localhost:5173](http://localhost:5173)

10. Optional: run other apps:

   - **website**: `pnpm website:dev`
   - **docs**: `pnpm dev --filter=@cio/docs`

11. Login into `dashboard`:

    - Visit [http://localhost:5173/login](http://localhost:5173/login)
    - Enter email: `admin@test.com`
    - Enter password: `123456`

    To learn more about how to login with a dummy account, [go here.](https://mpstar.ma/docs/contributor-guides/demo-accounts)

### Enabling the AI Course Assistant

The in-course AI chat (course authoring, plan generation, lesson edits) is **disabled by default**. Enable it by setting at least one provider API key in `apps/api/.env` (or the root `.env` for the Docker stack):

```bash
# Pick one or more — the dashboard model picker exposes Gemini 2.5 Flash and GPT-4o.
OPENAI_API_KEY=sk-...        # enables GPT-4o
GOOGLE_API_KEY=AIza...       # enables Gemini 2.5 Flash (default model in the picker)
ANTHROPIC_API_KEY=sk-ant-... # supported in code; not currently in the picker UI
```

Notes:
- The `GET /agent/status` endpoint flips to `enabled: true` as soon as any of those keys is set, which is what the dashboard checks before showing the AI button on a course.
- Each chat request sends the user-selected `model` (persisted in `localStorage` as `classroomio-ai-chat-model`). The API resolves the provider for that model (`packages/utils/src/agent-models`) and returns 503 `AI_NOT_CONFIGURED` if that provider's key is missing.
- Optional Tinybird observability: set `TINYBIRD_TOKEN` (and optionally `TINYBIRD_BASE_URL`) in `apps/api/.env`. Events are silently skipped when the token is absent.
- More detail on architecture, tools, and routes lives in [`prd/ai-course-assistant [DONE]/README.md`](prd/ai-course-assistant%20[DONE]/README.md).

### Docker Compose (Full Stack)

```bash
cp .env.example .env   # copy env template, edit for your domain
./mpstar.sh start           # pulls pre-built images; use --build to build from source
```

The script reads root `.env` via `docker compose --env-file .env` and auto-generates a secure `PRIVATE_SERVER_KEY` (and `BETTER_AUTH_SECRET`) when missing. Run `./mpstar.sh` with no arguments for the full lifecycle menu (install, start, stop, restart, upgrade, logs, backup).

See [`.env.example`](.env.example) for the full list of environment variables with required/optional grouping, and [`docker/docs/SELF_HOST.md`](docker/docs/SELF_HOST.md) for the complete Docker self-hosting guide. To raise upload caps (documents, videos, assignment files), set the `UPLOAD_MAX_*_MB` vars in `.env` — see the [docs](https://mpstar.ma/docs/self-hosted/configuration/storage#upload-file-size-limits).
