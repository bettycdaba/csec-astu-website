# Computer Science and Engineering Club (CSEC) ASTU Portfolio Website

The project is scaffolded as separate React/Vite frontend and Express/TypeScript
backend applications. The product requirements are in [docs/SRS.md](docs/SRS.md).
This scaffold contains no product features, database models, or migrations.

## Requirements

- Node.js 24.13.0 (see `.nvmrc` and each app's `engines` field)
- npm

## Local setup

Install and build each application from its own directory:

```powershell
Set-Location frontend
npm install
npm run lint
npm run build

Set-Location ..\backend
npm install
npm run lint
npm run build
```

Copy the relevant `.env.example` to `.env` before configuring the application.
The examples intentionally contain empty values. The backend health endpoint
does not require database credentials.

Run the backend in development mode with `npm run dev` from `backend/`. Its
health check is `GET http://localhost:3000/api/v1/health`; setting `PORT` to an
empty value uses port 3000.

Generate the Prisma client with `npm run prisma:generate` from `backend/`.
`backend/prisma/schema.prisma` declares only the PostgreSQL datasource and
Prisma client generator. No migrations are included.

## Deployment and data recovery

Deployment, database provisioning, backups, and recovery procedures are not
configured by this structure-only scaffold. Configure them from approved
environment settings and the project SRS before deployment.

## Known issues

- `npm audit` reports 4 high-severity findings from `deepmerge-ts` and `effect`,
  pulled in by Prisma 6.19.3. Not force-upgraded because Prisma 8 is a breaking
  change. Recheck before release.
