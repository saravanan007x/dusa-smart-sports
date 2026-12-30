# DUSA Smart Sports Management

Presentation demo proposed by Web D3 Tech for DUSA Sports Academy, Madurai. All people, payments and notifications are fictional. No external payment or messaging services are connected.

**Live demo:** https://saravanan007x.github.io/dusa-smart-sports/

The live demo has no server: it runs the same screens with records kept in your own browser, so changes are not shared between visitors. Rebuild it with `npm run build:pages`.

## Start

Requires Node.js 22+ and npm.

```sh
npm install
npx prisma migrate deploy
npm run seed
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The development command starts the Express API on port 4000 and Vite together. Vite proxies `/api` to the API. SQLite data is stored in `prisma/demo.db` and persists across restarts. Run `npm run seed` to restore the starting dataset. The Owner can also use Settings → Reset demo data.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Owner | owner@dusa.demo | Demo@123 |
| Receptionist | reception@dusa.demo | Demo@123 |
| Customer | customer@dusa.demo | Demo@123 |

## Verification

`npm run build` checks TypeScript and creates the production client. With the API running, `npm run test:integration` verifies booking conflicts, renewal records and revenue changes. The test adds fictional records; restore the seed afterward if desired.

The architecture, workflows, schema outline, page inventory, acceptance checklist and eight minute presentation route are in [PLAN.md](PLAN.md).
