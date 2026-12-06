# Deployment

| Part | Host | URL |
|------|------|-----|
| Database | Neon (PostgreSQL) | private |
| API (`api/`) | Render web service (free) | https://YOUR-API.onrender.com |
| Client (`client/`) | Vercel | https://YOUR-APP.vercel.app |

## API (api/)
1. Created a Neon project and copied the direct connection string.
2. From my machine, ran `npx prisma migrate deploy`, `npx prisma db seed` and
   `npx ts-node prisma/seed-demo.ts` against the Neon database.
3. Created a Render web service from the GitHub repo with Root Directory `api`.
   - Build: `npm ci --include=dev && npx prisma generate && npm run build`
   - Start: `npx prisma migrate deploy && node dist/main`
   - Health check: `/health`
4. Set the environment variables `DATABASE_URL`, `JWT_SECRET`,
   `CLINIC_UTC_OFFSET` and `CORS_ORIGIN`.

## Client (client/)
1. Created a Vercel project from the same repo with Root Directory `client`
   and the Vite preset.
2. Set `VITE_API_URL` and `VITE_CLINIC_TIME_ZONE`.
3. Added `client/vercel.json` so deep links such as `/providers/1` load.
4. Set `CORS_ORIGIN` on Render to the Vercel URL.

## Environment variables
See `api/.env.example` and `client/.env.example`. Real values are never committed.

## Known behaviour of the free tier
The API sleeps after 15 minutes without traffic, so the first request after a
pause can take up to a minute. The database also pauses when idle.

