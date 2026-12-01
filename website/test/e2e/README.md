# End-to-end tests

Playwright tests of the public website, portal, dashboard, partner space
and mobile app API, against a production build with the Firebase
emulators and Storyblok fixtures (`E2E_STORYBLOK_MOCK`).

## Run

Needs Docker. In `website/`:

```bash
npm run test:e2e                    # services up, build, all tests
npx playwright test portal/admin    # after a build: only matching files, no rebuild
npm run test:e2e:changed            # after a build: test files changed against origin/main
npx playwright test --last-failed   # after a build: only the tests that failed last time
npm run test:e2e:update             # write screenshots after an intended change
npm run test:e2e:ui                 # Playwright UI mode
npm run test:e2e:debug              # headed in a local browser (npx playwright install chromium), no screenshots
npx playwright show-report          # HTML report of the last run
npm run e2e:down                    # stop the Docker services
```

`npm run test:e2e` builds every time. When only test code changed,
`npx playwright test` reuses the last build. Rebuild with
`npm run e2e:build` after changing `src/`: the global setup stops the
run when a file in `src/` or `design-system/src/`, or `.env.test`, was
changed, added or deleted since the build started (`build-sources.ts`).
`test:e2e:changed` picks test files and the test helpers they import,
not the code under `src/` they cover.

When a test fails, read `test-results/<test>/error-context.md` first:
the error and the page as an accessibility tree, as text. The same
folder has the screenshot, video and trace
(`npx playwright show-trace <trace.zip>`).

Locally the tests need no `.env.local`: `.env.test` has everything
except Stripe. Without `STRIPE_SECRET_KEY` the Stripe donation tests are
skipped.

## How it works

- `stack.ts`: ports, databases and worker count.
- Every Playwright worker has its own database (`e2e_worker_<n>`) and
  its own `next start` (port 3100 + n). Test files run in parallel, the
  tests of a file in order. Every test starts on a freshly seeded
  database and may write freely: no other worker sees it. `E2E_WORKERS`
  sets the count (default: 3 in CI, up to 4 locally); use it instead of
  `--workers`, which cannot start more servers.
- `global-setup.ts`: checks that the build is current, creates
  `e2e_template` (migrated and seeded), clones it per worker, sends a
  first request to the main routes of every server (the first one of a
  route is slow) and reads the sitemap for
  `projects/website/pages.e2e.ts`.
- The Firebase emulators are shared by all workers. A test that creates,
  changes or deletes auth users uses identities no other file uses (a
  `Date.now()` email, its own phone numbers). Never change the auth
  users of the login actors (`setup/utils.ts`): every worker uses their
  sessions.
- `setup/setup-auth.ts` logs the actors in once and stores their
  sessions in `playwright/.auth/`.
- `playwright.config.ts` points each worker's browser and Prisma at its
  server and database (workers load the config with their index).
- `test.ts`: the `test` every file imports, with these fixtures:
  - reseeds the worker's database before each test (`seedDatabase`
    empties every table except `audit_event` and the exchange rates);
    `test.use({ seed: false })` turns it off in files whose tests do not
    depend on the data (they see what the worker's last test left).
  - `form` (`form.ts`): the portal's record dialog. `fill`, `clear`,
    `select`, `selectMany` by field name (`contact.email` opens its
    section), `save`, `saveExpectingError`, `delete`.
  - `firebase` (`firebase.ts`): `user({ email } | { phone })` reads an
    auth user, `claim(...)` removes the identities a test creates before
    and after it.
  - `smoke` (`smokeFixtures` of `@smartive/utils`): fails a test on its
    `page`'s browser errors and warnings, uncaught exceptions and
    first-party responses >= 400, and blocks requests to other hosts. A
    test that expects such an issue asserts on `smoke.issues` and
    empties it.
- `projects/website/pages.e2e.ts`: opens every page of the sitemap and
  runs axe on it (`a11y.ts`, WCAG 2 A and AA). Call
  `expectNoA11yViolations(page)` in other tests too, e.g. with a dialog
  open.
- `projects/access/`: who may do what. `areas.e2e.ts` is a matrix of
  areas and actors (anonymous, `contributor`, `partner`, `member` =
  portal user without admin role, `user` = admin); a new area or role
  gets a row. `organizations.e2e.ts` checks that an organization sees no
  data of others. `api.e2e.ts` finds every route under `src/app/api` and
  expects it to turn away a request without credentials, unless it is
  listed as public there. The recipient app's routes need a Firebase App
  Check token, which the emulators cannot issue, so only their rejection
  is tested here.

## Writing tests

- A file per page under `projects/<project>/`, on the path of its route
  (`portal/admin/users.e2e.ts` for `/portal/admin/users`).
- Test titles: `<area> <entity>: <behavior>`, e.g.
  `admin users: adding a user creates the Firebase user`. Screenshot
  files are named after them.
- Assert the outcome where it lands: the database through `prisma`, auth
  users through `firebase`. A screenshot alone proves little, because CI
  rewrites changed screenshots instead of failing.
- Campaigns show their slug: the Storyblok fixtures have no campaign
  stories.
- Generic table behaviour (search, sorting) is covered once in
  `projects/portal/admin/tables.e2e.ts`; a table needs no screenshot per
  URL parameter.
- Repeated steps of a file go into a local helper
  (`addUser(page, form, …)`); `projects/portal/admin/users.e2e.ts` is a
  compact example.

Screenshots always come from the Linux Chromium of the Playwright image:
locally it runs in Docker (`playwright-browser` in
`docker-compose.yml`), in CI the job runs in that image. So there is one
set of screenshots, valid on every machine. With `E2E_LOCAL_BROWSER=1`
(`test:e2e:debug`) they are not compared.

Locally the services run on their own ports (Postgres 5442, browser
3910, servers 3100+), so a running `mise dev` and its database stay
untouched. Its Firebase emulators are reused if they run.

## CI

`.github/workflows/website.yml` runs three shards and a job for the
`@stripe` tests in parallel, each with its own Postgres, emulators and
servers. The Stripe tests run real checkouts (~40s each), so in a shard
they would make it much slower than the others. The required check "🏗️
Website Build & 📸 E2E Tests" merges their reports (artifact
`playwright-report-<sha>` on failure) and commits updated screenshots.

Changed screenshots never fail the check. Instead "💬 E2E Screenshot &
Flaky Test Comment" keeps one comment on the PR up to date: every
screenshot the PR changes, before and after, and the tests that only
passed on their retry. CI needs no Storyblok or GitHub token: the
servers must not depend on outside services.
