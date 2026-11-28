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

## Environment

See `.env.example`. On Render set: `DATABASE_URL` (Neon), `ADMIN_PASSWORD_HASH_B64`, `JWT_SECRET`,
`COOKIE_SECURE=true`, `NODE_ENV=production`.
