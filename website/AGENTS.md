# Website

Next.js app: public site (`src/app/[lang]/[currency]`), portal,
dashboard, partner space, API routes (`src/app/api`) and backend.

- `src/app`: routes, pages, route handlers
- `src/components`: composition of design-system components with data
- `src/modules/<domain>`: business logic
- `src/integrations/<vendor>`: external APIs and provider SDKs
- `src/emails`: React Email templates, rendered by `src/modules/mail`
  only; inline styles allowed, because mail clients ignore stylesheets
- `src/lib`: shared kernel (Result, i18n, utils, Prisma client)
- `src/server`: request helpers (`requireSession`, scheduler auth)
- `src/generated`: Prisma and Storyblok output, never edit

Rules live in `eslint.config.mjs` and
`eslint-rules/backend-architecture.mjs`. Read them when an error is
unclear.

## Backend

Why: each domain stays in one folder with fixed file roles, so changes
stay local and reviewers know where validation, authorization and
queries are. Vendors (Stripe, Twilio, SendGrid, Firebase Admin) are
reachable only through `src/integrations`, so their SDKs, secrets and
error shapes stay in one place. `src/lib` only holds code that still
makes sense after deleting any product area; it imports no modules, app,
components or `src/server`.

Module files (`src/modules/recipients` is the reference):

- `*.actions.ts`: trust boundary for client calls. `'use server'`, async
  exports named `…Action`, params typed `unknown` or `FormData`. Resolve
  session, parse with Zod, call the service, then `revalidatePath` or
  `redirect`.
- `*.service.ts`: use case, business rules and authorization. Never
  throws, never uses `next/cache` or `next/navigation`.
- `*.cache.ts`: `'use cache'` wrappers around the module's public,
  session-free service reads, each with `cacheLife` and `cacheTag`.
  Callers that need cached data import these instead of the service.
- `*.repository.ts`: the only Prisma access. Exports start with
  `find|create|update|delete|remove|count|group`, use `select` (never
  `include`), return raw data.
- `*.repository.read.ts` / `*.repository.write.ts`: modules whose data
  people edit split their repository. Each write export takes an
  `AuditContext` first and writes through `auditedWrite`; lint rejects
  writes to audited models elsewhere. See `src/lib/audit/README.md`.
- `*.permissions.ts`: pure predicates `can…|has…|is…|assert…`.
- `*.schemas.ts`: Zod schemas named `…Schema` and their inferred types.
- `*.types.ts`: serializable DTOs and inert constants, no functions.
- `*.test.ts`: Jest, next to the tested file.

Integrations: `src/integrations/<vendor>/<name>.integration.ts`. No
Prisma, modules, app, components or `next/*` APIs.

Dependency direction:

- app → services, caches, actions, `src/server`
- components → actions, `*.types`, type-only `*.schemas`
- actions → services, caches
- caches → own service
- services → own repository and permissions, other modules' services and
  caches, integrations
- Across modules: only `*.service`/`*.cache`, or type-only
  `*.types`/`*.schemas`

Services, caches, actions and async integration exports return
`Result<T>` from `src/lib/result.ts`: `resultOk(data)` or
`resultFail('Fixed message.')`. Never put `error.message` or
interpolated text in `resultFail`; log details with `console.error`.
Clients unwrap with `handleResult` (`src/lib/result-client.ts`). Route
handlers return generic JSON errors and call `sendSlackAlert` for
production failures that must not stay silent.

In modules and integrations: arrow functions, named exports, no classes,
no `as` (except `as const`), no `!`. All paths under `src` are
kebab-case.

Lint cannot check these, so verify them yourself:

- authorization happens in the service, not only in the UI;
- every untrusted field is validated on the server;
- business rules stay in the service;
- DTOs sent to the client contain only what it may see.

Prisma schema: `src/lib/database/schema.prisma`. Create migrations with
`npm run db:migrate:create`. They must stay backwards compatible,
because the previous deployment runs against the migrated schema.

## Frontend

UI comes from the design system. Read `design-system/AGENTS.md` first.

1. Use an existing design-system component.
2. If it almost fits, add a variant or prop there.
3. Otherwise create a generic component with a story there, then use it.

The website side is composition and data:

- Pages are server components: `requireSession` from `src/server`, call
  services, pass plain data down.
- `src/components` maps data to design-system props. Storyblok blocks
  turn CMS content into props, flows such as wizards hold state and call
  actions, text is translated here.
- Allowed here: layout glue (flex, grid, gap, spacing) and thin type
  adapters such as `src/components/country-flag.tsx`.
- Not allowed here: new visual elements (cards, panels, heroes, step
  indicators) built from raw markup. Older components still do this;
  don't copy them, and move their visuals to the design system when you
  touch them.
- Never pass a Storyblok story, blok or Prisma type to a design-system
  component.

The same lint rules as in the design system apply: no `className` or
`style` props, tokens only for colors, font sizes, radii and shadows.

Text: translations live in
`src/lib/i18n/locales/<lang>/<namespace>.json` and use ICU MessageFormat
(`{name}`, `{count, plural, one {…} other {…}}`). Translate with
next-intl: `getTranslations('namespace')` in server components,
`useTranslations('namespace')` in client components. The locale comes
from `next/root-params`, which throws in route handlers and server
actions, so pass it there (`getTranslations({ locale, namespace })`) and
use `createTranslator` with `loadMessages` in services. Pass values to
`t()` instead of replacing placeholders, use `t.rich` for markup, and
add new keys to every language that has the namespace.

## Commands

- `mise dev`: Postgres, Firebase emulators, Next.js on :3000
- Before finishing: `npm run check:changed` from the root. For a single
  step or a fix: `lint`, `lint:fix`, `typecheck`, `test:unit`,
  `format:fix`, `check:unused`
- `npm run test:e2e`: Playwright in Docker, see `test/e2e/README.md`.
  After a build, `npx playwright test <file>`,
  `npm run test:e2e:changed` or `npx playwright test --last-failed` run
  without rebuilding; after changing `src/`, rebuild with
  `npm run e2e:build` (the run stops on an outdated build). On a
  failure, read `test-results/<test>/error-context.md`. Changed
  screenshots are in `test/__screenshots__`: look at them before you
  commit. E2E tests import `test` from `test/e2e/test.ts` (fresh seed
  per test, `form` and `firebase` fixtures); conventions in
  `test/e2e/README.md` under "Writing tests".
- `npm run check:links [-- <origin>]`: crawls every sitemap page of
  production (or the given deployment) and fails on internal links that
  do not end on a page. Run it before a release.
- `npm run db:seed`, `db:migrate:create`, `db:studio`,
  `storyblok:generate` (maintainer credentials)

Local test users are in the README; while the emulators run they are at
http://localhost:4000/auth.

Next.js is hoisted to the repo root, so the paths in the block below
start at `../node_modules/next/`, not at `website/node_modules`.

<!-- prettier-ignore-start -->
<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
<!-- prettier-ignore-end -->
