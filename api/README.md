# rocky-api (portfolio/api)

Backend for Rocky's portfolio (https://rocky-world.rockyoperation.workers.dev):
admin login for `/admin`, job application tracker, portfolio visitor tracking.

NestJS 11 · Prisma · Postgres · Docker. Hosted on Render (API) + Neon (Postgres).

## Run locally (Docker only, nothing else needed)

```powershell
cd D:\Stored\CVForApplyingJob\portfolio\api
Copy-Item .env.example .env
docker compose build dev
docker compose run --rm dev npm install
docker compose run --rm dev npm run secrets   # paste the 2 lines into .env
docker compose run --rm dev npx prisma migrate dev
docker compose up dev                          # http://localhost:3000/api/health
```

## Endpoints

| Method | Path | Who | What |
|---|---|---|---|
| GET | /api/health | anyone | API + database status |
| POST | /api/auth/login | anyone (5 tries / 15 min) | `{ "password": "..." }` → sets the login cookie |
| POST | /api/auth/logout | anyone | clears the cookie |
| GET | /api/auth/me | admin | 200 if logged in, 401 if not |
| GET | /api/admin/applications | admin | list: `search, stage, result, level, source, companyId, sort, order, page, pageSize` |
| GET | /api/admin/applications/stats | admin | counts per stage / result / source |
| GET | /api/admin/applications/:id | admin | detail + timeline + interviews + visits |
| POST | /api/admin/applications | admin | create (`companyName` creates the company; warns if black-listed) |
| PATCH | /api/admin/applications/:id | admin | update; a stage/result change adds a timeline entry (`eventNote`) |
| DELETE | /api/admin/applications/:id | admin | delete |
| GET/POST/PATCH/DELETE | /api/admin/companies[/:id] | admin | companies + black list (`isBlacklisted`) |
| GET/POST/PATCH/DELETE | /api/admin/lookups[/:id] | admin | dropdown lists (LEVEL, STAGE, RESULT, SOURCE) |

## Import the Excel tracker

```powershell
cd D:\Stored\CVForApplyingJob\portfolio\api
docker compose run --rm -v "D:\Stored\CVForApplyingJob\Jobs_Applying_Status.xlsx:/data/jobs.xlsx:ro" dev npm run import:xlsx -- /data/jobs.xlsx --dry-run
```
Remove `--dry-run` to write. `--reset` deletes existing applications first; `--no-swap` keeps Excel dates as stored.

## Environment

See `.env.example`. On Render set: `DATABASE_URL` (Neon), `ADMIN_PASSWORD_HASH_B64`, `JWT_SECRET`,
`COOKIE_SECURE=true`, `NODE_ENV=production`.
