# JobFinder – Current Status (2025-10-16)

## Environment & Deployment
- Docker production stack running locally via `docker compose -f docker-compose.prod.yml up -d`.
- Services: `api` (Express + Prisma), `scraper` (scheduler loop), `postgres` (Postgres 16).
- Postgres exposed on `localhost:5432`; API on `localhost:4000`.
- Generated application assets live under `outputs/applications/` (mounted into containers).
- Most recent scripts executed:
  - `docker compose -f docker-compose.prod.yml exec api node dist/src/resume/customize.js`
  - `docker compose -f docker-compose.prod.yml exec api node dist/src/apply/batch-submit.js`
  - `npm run lint`, `npm run build`

## Data Snapshot
- Two seeded jobs in the database (LaunchLabs & BrightPath Studios) marked `READY_TO_SUBMIT`.
- Application assets created for both jobs:
  - `outputs/applications/upwork-Entry-Level-Full-Stack-Engineer-for-SaaS-MVP-cmgsex`
  - `outputs/applications/upwork-Junior-MERN-Stack-Developer-Contract-cmgsex`
- Materials include `cover-letter.md`, `resume-snippet.md`, and `metadata.json`.

## Automation Pipeline
1. Scraper (scheduler) → filters jobs → persists to Postgres.
2. `customizeResume()` generates tailored assets & queues applications (status `READY_TO_SUBMIT`).
3. `runBatchApplications()` reports pending approvals. Auto-submit remains disabled.
4. Environment toggles (see `.env` or `docker-compose.prod.yml`):
   - `AUTO_APPLY_GENERATE_MATERIALS=true`
   - `AUTO_APPLY_AUTO_SUBMIT=false` (manual approval required)
   - Daily cap: `AUTO_APPLY_MAX_PER_DAY=3`

## Outstanding Work / TODO
- **Scraper reliability:** Upwork requests currently time out (`waitForLoadState`). Needs login handling, longer waits, or proxy rotation.
- **Application submission:** No platform-specific automation yet. Implement once you are comfortable providing credentials & defining per-site flows.
- **Notifications:** Add email/Slack hooks so approval-ready applications trigger alerts.
- **Data hygiene:** Consider clearing out placeholder jobs before production usage.
- **Testing:** Add unit/integration tests for resume generator & batch submission logic.

## Quick Start After Returning
```bash
# Ensure containers are running
docker compose -f docker-compose.prod.yml up -d

# Check job queue & generated assets
docker compose -f docker-compose.prod.yml exec api node dist/src/apply/batch-submit.js

# Run scraper + material generation manually (optional)
docker compose -f docker-compose.prod.yml exec scraper node dist/src/scheduler/scrape-cron.js

# View API data
curl http://localhost:4000/api/jobs
```

Keep this file updated as features evolve. Copy/paste into your prompt next session for a quick refresher.*** End Patch
- Frontend dashboard available at `http://localhost:4000/dashboard` (static assets in `frontend/`).
- Dashboard buttons map to:
  - Health check (`GET /health`)
  - Job list (`GET /api/jobs`)
  - Scraper trigger (`POST /api/scrape/upwork`)
  - Material generator (`POST /api/tools/resume`)
  - Batch workflow (`POST /api/tools/apply`)
- Latest restart: `docker compose -f docker-compose.prod.yml up --build -d` (ensures dashboard assets are baked into the image).
