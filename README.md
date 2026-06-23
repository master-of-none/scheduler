# Schedule Enforcer

Desktop-only, cross-OS schedule enforcement app with VPS sync, structured problem logs, D2L notes, journaling, and weekly reviews.

## What Is Included

- `apps/desktop`: Electron + React desktop app.
- `apps/api`: Node.js + Express sync API.
- `packages/shared`: shared TypeScript types, validation, schedule generation, and metrics.
- `docker-compose.yml`: local/VPS Postgres + API deployment.

## First Run

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example` and change at least:

   ```bash
   JWT_SECRET=use-a-long-random-secret
   BOOTSTRAP_EMAIL=your-email@example.com
   BOOTSTRAP_PASSWORD=your-password
   ```

3. Start the VPS-style backend locally:

   ```bash
   docker compose up --build
   ```

4. In another terminal, run the desktop app:

   ```bash
   npm run dev:desktop
   ```

5. Login using the bootstrap email/password and API URL:

   ```text
   http://localhost:4020
   ```

## Development Commands

```bash
npm run dev:api
npm run dev:desktop
npm run typecheck
npm test
```

## Packaging

Linux is the first verified platform:

```bash
npm --workspace @scheduler/desktop run package:linux
```

Windows and macOS builder targets are configured but not verified in this Linux workspace:

```bash
npm --workspace @scheduler/desktop run package:win
npm --workspace @scheduler/desktop run package:mac
```

## VPS Notes

Run the API behind your reverse proxy with HTTPS. Set `PUBLIC_API_BASE_URL` to the external URL, for example:

```bash
PUBLIC_API_BASE_URL=https://schedule.your-domain.com
```

The desktop client can still operate from its local cache when offline. Mutating actions are queued locally and replayed on the next successful sync.
