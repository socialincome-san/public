# Social Income

Open-source platform for unconditional basic income. Read the
`AGENTS.md` next to the code you change.

- `design-system/`: generic React components, design tokens, Storybook
- `website/`: Next.js app (public site, portal, dashboard, partner
  space, API) and its backend
- `recipients_app/`: Flutter app, own rules
- `seed/`: Firebase emulator seed data

## Architecture

- Every visual building block lives in `design-system/`: generic, styled
  only with tokens, unaware of Storyblok, Prisma, actions, i18n or the
  website. `website/` composes these components and feeds them data.
  Need something that looks new? Build or extend it in the design
  system.
- The website backend is a modular monolith: `src/modules` (business
  logic), `src/integrations` (external APIs), `src/lib` (domain-free
  kernel). Expected failures are returned as `Result<T>`, not thrown.
- Writes to data people edit are audited through
  `*.repository.write.ts` (`website/src/lib/audit/README.md`).
- ESLint enforces most of this. Fix the code, never disable a rule:
  lint rejects `eslint-disable` comments and unsafe `as` casts. Existing
  exceptions are listed in `eslint-suppressions.json`; never add to it.
  When you remove one, run `npx eslint --prune-suppressions` there.

## Working Rules

- Read the relevant code before editing. Reuse what exists before
  adding.
- Change only what the task needs. Keep it simple; no speculative
  abstractions or single-use helpers.
- Comment only what the code cannot say: a non-obvious why, a browser
  quirk, a trap for the next person. Never restate what the code, a
  name or a type already says. When in doubt, leave it out.
- Never edit `website/src/generated/**` or applied Prisma migrations.

## TypeScript And React

- No `any`, `@ts-ignore` or `@ts-expect-error`. Prefer type guards over
  `as`.
- Arrow functions, named exports, `type` over `interface`,
  `import { type X }` for types.
- Compose with `children` and slot props; boolean props only for clear
  states such as `disabled`.
- Keep state minimal and derive the rest during render. Use `useReducer`
  when several updates belong together.
- `useEffect` only to sync with something outside React. Not for derived
  values, event responses or resetting state (use `key`).

## Commands

Install once from the root with `npm ci`. Run everything else inside the
workspace (`website/` or `design-system/`). Before finishing, run in
each workspace you changed: `npm run lint`, `npm run typecheck`,
`npm run test:unit`, `npm run format:check` (`format:fix` to fix) and
`npm run check:unused`. With Claude Code, a hook runs typecheck, lint and
related unit tests on your changes before you finish. Setup and local
login: `README.md`.
