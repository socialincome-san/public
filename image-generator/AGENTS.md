# Image Generator

Next.js app (port 3001) that generates Social Income watercolor
illustrations and shows a gallery of earlier ones. The website reads
the gallery through its API. Setup, environment variables and details:
`README.md`.

- `src/lib/`: all logic. `prompts.ts` holds every prompt text,
  `database.ts` the PostgreSQL queries. Routes in `src/app/api` only
  validate input and call `src/lib/`.
- Plain SQL, no Prisma. The `generated_images` table is managed by
  hand: schema changes go into `migrations/*.sql` and need a maintainer
  to apply them.
- UI uses `@socialincome/design-system`; build missing pieces there,
  as the root `AGENTS.md` describes.
- Images go to a public Vercel Blob store. Never point local runs at
  the production store.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
