# Copilot Instructions for JobFinder

This document provides high-level guardrails for any AI-assisted coding sessions on JobFinder.

## Mission
- Aggregate remote, entry-level full stack engineer freelance opportunities.
- Respect platform policies with rate limits, polite scraping, and user-controlled credentials.
- Automate resume tailoring, batch application submission, and downstream tracking.

## Architectural Notes
- **Runtime:** Node.js + TypeScript (strict mode). Keep source inside `src/` when possible and expose entry-points through `index.ts`.
- **Server:** Express app serves REST endpoints. Prefer modular routers per domain (`scraper`, `jobs`, `apply`, `resume`, `applications`).
- **Database:** PostgreSQL via Prisma. Always update `schema.prisma`, run `npm run prisma:generate`, and add migrations.
- **Scraping:** Use Playwright with rotating user agents and optional proxy support. Honour `SCRAPE_RATE_LIMIT`.
- **Filtering:** Ensure pipelines prefer remote, junior-friendly full stack roles and drop senior or on-site listings.
- **NLP:** Use `natural` for keyword extraction, sentiment, or classification. Validate inputs with `zod`.

## Coding Guidelines
- Follow TypeScript strictness. Avoid `any`.
- Add small, meaningful comments before complex logic; keep functions focused.
- Centralize configuration in `config/` or environment helpers; never hardcode secrets.
- When adding scripts, update `package.json`, documentation, and provide tests (Vitest).
- Prefer async/await with proper error handling and logging.

## Testing & Tooling
- Use Vitest for unit tests. Group domain logic under `__tests__` mirroring source layout.
- Run `npm run lint` before committing once ESLint config is added.
- Mock external services during tests; never hit live job boards automatically.

## Roadmap Reminders
- Implement the Upwork/Behance scrapers first to validate architecture.
- Design Prisma schema for jobs, candidates, resumes, and application workflows.
- Build NLP pipeline to score and tag jobs, then integrate resume customization.
- Add notification integrations (Slack/email) once tracking is stable.

Keep changes incremental, documented in the README, and gated by tests wherever feasible.
