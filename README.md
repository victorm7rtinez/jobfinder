# JobFinder

JobFinder is a Node.js + TypeScript backend that aggregates remote, entry-level full stack engineer freelance gigs. It scrapes listings, classifies them, and filters aggressively so only junior-friendly, remote-eligible opportunities make it through for automated follow-up.

> **Heads-up:** For a living snapshot of what was last deployed/tested, see `STATUS.md`.

## Features (Planned)
- Respectful, rate-limited scraping with Playwright (Upwork scraper implemented first).
- Keyword-driven filtering tuned for full stack engineering skill sets.
- Heuristics that promote roles marked remote and entry-level while filtering out senior postings.
- Template-based resume customization and automated batch submission workflows.
- Application tracking and status notifications to keep follow-ups organized.

## Tech Stack
- Runtime: Node.js with TypeScript
- Framework: Express.js
- Scraping: Playwright
- Data: PostgreSQL with Prisma ORM
- NLP & Validation: `natural` and `zod`

## Getting Started
1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Copy environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your database URL, platform credentials, etc.
   ```
   - Fill in `CANDIDATE_*` variables with your contact info, skills, and branding.
   - Adjust `AUTO_APPLY_*` flags to control how many applications can be queued automatically.
3. **Launch Postgres (optional if you already have a DB)**
   ```bash
   npm run db:up
   # or start your own Postgres and ensure DATABASE_URL points to it
   ```
4. **Apply the Prisma schema**
   ```bash
   npm run db:migrate
   ```
5. **Run in development mode**
   ```bash
   npm run dev
   ```

## Available Scripts
- `npm run dev` – Start the Express API with automatic restarts via `ts-node-dev`.
- `npm run build` – Compile TypeScript to JavaScript in the `dist/` folder.
- `npm start` – Launch the compiled server.
- `npm run scrape:dry-run` – Execute the Upwork scraper in dry-run mode, returning sample remote junior full stack roles.
- `npm run jobs:process` – Kick off the job processing pipeline (classification, scoring).
- `npm run jobs:dedupe` – Run cross-platform deduplication logic.
- `npm run resume:customize` – Generate tailored cover letters + resume snippets for unsent jobs (writes to `outputs/applications` and queues applications in Prisma).
- `npm run apply:batch` – Process queued applications; logs approvals required or marks them submitted when auto-approve is enabled.
- `npm run track:status` – Update and notify on application statuses.
- `npm run prisma:generate` / `npm run prisma:migrate` – Manage Prisma schema and migrations.
- `npm run prisma:migrate:deploy` – Apply migrations in production-safe mode.
- `npm run db:up` / `npm run db:down` – Start and stop the local Postgres container.
- `npm run db:migrate` – Bring Postgres up (if needed) and run migrations once it is ready.
- `npm run scrape:auto` – Start the background scheduler that periodically runs the scraper (respects `SCRAPER_AUTO_*` env vars).

> The domain-specific scripts are scaffolds and log TODO messages until their implementations land.

## Frontend Dashboard
- Visit `http://localhost:4000/dashboard` to open the lightweight control panel (served from `frontend/`).
- When running the Docker stack, rebuild with `docker compose -f docker-compose.prod.yml up --build -d` after UI changes so the static assets are copied into the container.
- Buttons allow you to:
  - Check API health and load recent jobs.
  - Trigger the Upwork scraper with custom search term, limit, and persistence settings.
  - Run the resume customization workflow (generates assets in `outputs/applications/`).
  - Execute the batch application workflow (approval-aware).
- The “Output” panel shows JSON responses so you can confirm each workflow completed successfully.

### HTTP Endpoints
- `GET /health` – Lightweight liveness probe.
- `GET /` – Project overview payload.
- `GET /api/jobs` – Fetch up to 50 most recent jobs (requires configured database).
- `POST /api/scrape/upwork` – Trigger the Upwork scraper. Accepts JSON body:
  ```json
  {
    "dryRun": true,
    "searchTerm": "unity developer",
    "limit": 10,
    "persist": false
  }
  ```
  Dry-run defaults to `false`; persistence requires a valid `DATABASE_URL`.
- `POST /api/tools/resume` – Generate application materials for queued jobs.
- `POST /api/tools/apply` – Run the batch application workflow (approval-aware).

## Project Structure
```
.
├── index.ts                  # Express bootstrap + sample health route
├── src/
│   ├── scraper/              # Scraper orchestration (stubs)
│   ├── jobs/                 # Classification & dedupe pipeline (stubs)
│   ├── apply/                # Application submission logic (stubs)
│   ├── resume/               # Resume customization utilities (stubs)
│   └── applications/         # Application tracking utilities (stubs)
├── copilot-instructions.md   # Guidelines for AI pair-programming tools
├── package.json              # Dependencies and npm scripts
├── tsconfig.json             # TypeScript configuration
├── .env.example              # Environment variable template
├── docker-compose.yml        # Local Postgres service definition
├── docker-compose.prod.yml   # API + Postgres for production (Docker)
├── Dockerfile                # Multi-stage build for containerized API
├── .dockerignore             # Docker build context exclusions
├── prisma/
│   ├── schema.prisma         # Prisma data model
│   └── migrations/           # SQL migrations (manual diff output for now)
└── README.md
```

## Production Deployment (Docker)
1. **Build and start the stack**
   ```bash
   # Stop the dev Postgres container if it's already running
   npm run db:down  # optional

   docker compose -f docker-compose.prod.yml up --build -d
   ```
   This launches the API and a production Postgres instance. Override `DATABASE_URL` or other secrets via environment variables or a `.env` file referenced with `--env-file`.

2. **Run database migrations**
   The API container runs `npx prisma migrate deploy` automatically on start. To re-run manually:
   ```bash
   docker compose -f docker-compose.prod.yml exec api npx prisma migrate deploy
   ```

3. **Tail logs**
   ```bash
   docker compose -f docker-compose.prod.yml logs -f api
   ```

4. **Stop services**
   ```bash
   docker compose -f docker-compose.prod.yml down
   ```

> Deploying to cloud? Push this repository to GitHub and connect it to Render, Railway, or Fly.io. Each supports Docker builds—point to the `Dockerfile`, set `DATABASE_URL`, and bring up a managed Postgres database. Use `npm run prisma:migrate:deploy` (or Render's "Deploy Hook") whenever schema changes ship.

### Automatic Scraping Scheduler
- Configure behavior via environment variables:
  - `SCRAPER_AUTO_ENABLED` – enable/disable the scheduler (`true`/`false`).
  - `SCRAPER_INTERVAL_MINUTES` – minutes between runs (default 360).
  - `SCRAPER_AUTO_LIMIT` – max jobs fetched per run (default 20).
  - `SCRAPER_AUTO_DRY_RUN` – run without persistence (default `false`).
- Locally, run `npm run scrape:auto` to keep the scraper cycling.
- In Docker production, the `scraper` service automatically runs the scheduler alongside the API.

### Auto-Application Pipeline
- Populate `CANDIDATE_*` variables with your personal details.
- Tune `AUTO_APPLY_*` safeguards (approval requirements, daily caps, notification email, output path, auto-submit toggle).
- `npm run resume:customize` (or `docker compose -f docker-compose.prod.yml exec api node dist/src/resume/customize.js`) generates cover letters + resume snippets per job and stores them in `outputs/applications/<job-id>/`.
- `npm run apply:batch` reviews queued applications. With approval on, it logs a checklist; with approval off, it marks them as submitted (no platform automation yet).
- Scheduler chain (`scrape:auto`) now runs scraper ➝ material generation ➝ optional batch processing. Actual platform submission still requires manual action/credentials.

## Next Steps
- (If using external infra) Update `DATABASE_URL` to point at your managed Postgres and run `npm run prisma:migrate`.
- Extend heuristics/NLP to better score junior remote full stack roles versus noise.
- Add additional platforms that consistently post remote entry-level full stack gigs.
- Connect application workflows to automated resume customization and submission tasks.
