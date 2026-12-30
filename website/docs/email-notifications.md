# Email Notifications: Inventory and Concept

Status: draft for discussion, 18 November 2026. The first pull request
implements steps 1 to 3 of section 4 and the email catalog; sections 1
and 2 describe the state before it.

This document lists every email Social Income sends today and proposes
one path through which all of them go. It builds on the team's existing
draft in Discussion
[#3356 "Transactional Architecture"](https://github.com/orgs/socialincome-san/discussions/3356)
and only repeats it where needed; read both together.

## 1. Inventory

Legend: 🟢 live · 🟠 switched off · 🔵 open PR or planned · ❓ to
confirm with the team (lives outside the repository).

| Email                                 | Trigger                                                                                                                                                                   | Receiver                                                   | Sent from                                                                                                                                                                            | Logged in `sent_email`                     | Languages                          | State                                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Monthly summary                       | Vercel cron, 1st of month 08:00 (`src/app/api/v1/monthly-summary/route.ts`)                                                                                               | Staff, `MONTHLY_SUMMARY_RECIPIENTS`                        | `sendMail` → SendGrid dynamic template (ID in env), text fallback built in code                                                                                                      | Yes, text fallback only; dedupe by subject | en                                 | 🟢                                                                                                              |
| Campaign edited                       | Contributor edits own campaign in the dashboard (`campaign-edit.service.ts`)                                                                                              | Staff, `CAMPAIGN_EDIT_NOTIFICATION_RECIPIENTS`             | `sendMail`, plain text                                                                                                                                                               | Yes                                        | en                                 | 🔵 PR [#3444](https://github.com/socialincome-san/public/pull/3444)                                             |
| Campaign created                      | —                                                                                                                                                                         | —                                                          | No email exists; staff learn about new campaigns elsewhere ❓                                                                                                                        | —                                          | —                                  | missing                                                                                                         |
| Donation certificate ready            | Vercel cron, daily in January (`/api/v1/donation-certificates/annual-email`)                                                                                              | Contributors with a certificate for last year              | `sendMail`, plain text                                                                                                                                                               | Yes; dedupe by recipient + subject         | en                                 | 🔵 PR [#3346](https://github.com/socialincome-san/public/pull/3346)                                             |
| Magic login link                      | Login form in the browser (`src/components/login/send-magic-login-link.ts`)                                                                                               | Contributors, portal and partner users                     | Firebase Auth client SDK `sendSignInLinkToEmail`, Firebase Console template ❓                                                                                                       | No                                         | Firebase default copy ❓           | 🟢; branded version planned in #3144                                                                            |
| Welcome series 1–4                    | SendGrid Automations "Welcome Series (EN/DE/FR)", entered once via segments "Welcome Automation EN/DE/FR": `contributor = 'no'`, language, created after June/August 2024 | New newsletter contacts that are not marked as contributor | SendGrid Marketing, sender Aurélie, day 0, 4, 8, 12, suppression group "Welcome Emails", category `welcome`                                                                          | No                                         | de, en, fr (no Italian automation) | 🟠 paused since 24 Nov 2026, replaced by `newsletter-welcome-1..4` in the code (3.6); to be deleted in SendGrid |
| Donor welcome series                  | SendGrid Automation "Donor Welcome Series", entry segment matches one test address                                                                                        | Contributors (planned)                                     | SendGrid Marketing; day 0, 2, 5, 31: "Your donation is already on its way", "Five principles, one honest model", "There is never just one route out of poverty", "If not now, when?" | No                                         | en                                 | SendGrid draft, replaced by `donor-welcome-1..4` in the code (3.6); to be deleted in SendGrid                   |
| First payout confirmation             | Legacy Firebase cron on the 16th (not in this repository any more)                                                                                                        | Contributors, about one month after the first donation     | SendGrid dynamic templates "First payout email (de/en)", last edited April 2024; HTML in `website/emails/transactional/payout-email-*` (de, en, fr, it)                              | No                                         | de, en in SendGrid                 | 🟠 per #3356 and #1574                                                                                          |
| Fundraiser start / end / thanks       | Unknown; no code references them                                                                                                                                          | Campaign creators or donors ❓                             | SendGrid dynamic templates "Fundraiser start (en)", "Fundraiser end (en)", "Fundraiser thanks for donation (en)", created Nov–Dec 2024                                               | No                                         | en                                 | ❓ probably unused                                                                                              |
| Monthly newsletter                    | Person, manual Single Send                                                                                                                                                | Newsletter list minus suppression group                    | SendGrid Marketing; archive in `website/emails/newsletter`, built with the `monthly-newsletter` skill                                                                                | No (SendGrid stats only)                   | en                                 | 🟢                                                                                                              |
| Campaign news                         | —                                                                                                                                                                         | Followers of a campaign                                    | Only the campaign ID is stored in the SendGrid custom field `campaign_news` (`sendgrid-subscription.integration.ts`); nothing sends yet                                              | —                                          | —                                  | 🔵 #1026                                                                                                        |
| Stripe payment receipt                | Successful card payment                                                                                                                                                   | Contributors paying by card                                | Stripe itself, if "Email customers about successful payments" is on. The code sets no `receipt_email` and sends no receipt of its own                                                | No (Stripe dashboard only)                 | Stripe's locale handling ❓        | ❓                                                                                                              |
| Stripe failed payment / card expiring | Subscription payment fails or card expires                                                                                                                                | Contributors with a monthly donation                       | Stripe Billing customer emails, if enabled. The webhook handles `charge.failed` but sends nothing                                                                                    | No                                         | ❓                                 | ❓                                                                                                              |
| Simple template                       | —                                                                                                                                                                         | —                                                          | `website/emails/transactional/simple-template.html`, generic letter layout with placeholders, not used by code                                                                       | —                                          | en                                 | draft                                                                                                           |

Related, but not email:

- **Newsletter subscription.** `subscribeToNewsletter` adds the contact
  to the SendGrid list and removes it from the suppression group;
  unsubscribe adds it to the group
  (`src/integrations/sendgrid/sendgrid-subscription.integration.ts:40`).
  Callers: footer signup, donation wizard onboarding, dashboard profile,
  and bank-transfer contributor creation
  (`src/modules/contributors/contributor.service.ts:667`), which
  subscribes without an explicit opt-in. A new contact enters the
  welcome series unless it was created with `contributor = 'yes'`, which
  only the dashboard profile sets. So contributors who sign up through
  the donation wizard or bank transfer get the series meant for
  non-contributors. Donors received emails asking them to donate, which
  is why Sandino paused all three automations on 24 November 2026. Both
  series now run from the code (3.6), which reads our own contributions
  and ignores the `contributor` field.

### SendGrid setup (read via API, 18 November 2026)

- **Lists:** "Newsletter" (4,321 contacts, `SENDGRID_LIST_ID`),
  "studienstiftung" (170), "Delete later" (1). Segments by language on
  the newsletter list (English 3,544, German 216, French 13, Italian 1),
  engagement segments ("Engaged (Newsletter Click)" 743), staff and test
  segments.
- **Suppression groups:** "Monthly Newsletter" (943 unsubscribed,
  `SENDGRID_SUPPRESSION_LIST_ID`), "Welcome Emails" (52), "Transactional
  Emails" (35), "Campaign News" (0, prepared for #1026). Global
  suppressions: 168 unsubscribes, 161 bounces, 21 spam reports.
- **Automations:** the three live welcome series and the donor draft
  above. No other automation.
- **Single Sends:** 83, almost all newsletter issues plus copies and
  test sends to staff segments.
- **Dynamic templates:** `monthly-summary`, first payout (de, en),
  fundraiser start, end and thanks (en).
- **Senders:** Aurélie, Sandino and "Social Income"
  (hello@socialincome.org), all verified. Domain socialincome.org is
  authenticated (`em` subdomain).
- **Tracking:** open tracking on, click tracking off, so clicks in
  automations are only partly measurable. Categories in use:
  `newsletter` and `welcome`; API mails (monthly summary) have none.
- **Event Webhook:** disabled.
- **Volume:** about 3,600 requests in a month with a newsletter, about 2
  % blocked, under 10 bounces.
- **SMS and WhatsApp** via Twilio are logged per message in
  `MessagingJob` and `MessageLog` with delivery status. They are the
  model to copy, not part of this concept.
- **Slack alerts** for failed crons (`sendSlackAlert`).

### What the inventory shows

- Four places hold content: SendGrid dynamic templates, SendGrid
  Marketing, plain strings in TypeScript, the Firebase Console.
- `sent_email` sees only what goes through `sendMail`. It stores the
  text fallback, not what the person saw, and has no type, status or
  provider ID. Deduplication relies on subject text, which breaks when a
  subject is reworded.
- Every email built in code is English only.
- Staff emails use one env var per email for their receivers.
- Nothing tells us whether an email arrived or bounced: the SendGrid
  Event Webhook is disabled.
- The welcome logic (who enters, when) lives in SendGrid segments that
  depend on a custom field the website sets only in one of four signup
  paths.

## 2. What the Discussions say

**[#3356 Transactional Architecture](https://github.com/orgs/socialincome-san/discussions/3356)**
(Sandino, 1 November 2026, no comments yet). A full draft with the same
goal. Its main points, which this concept adopts:

- Keep SendGrid as the only provider. Move every code-triggered email
  into the repository as React Email templates; copy in next-intl locale
  files (`emails` namespace); the newsletter stays a SendGrid Single
  Send.
- Four classes with fixed rules: **authentication** (no signer, bypass
  suppression, link redacted in the log), **lifecycle** (signed by a
  person, own suppression group, never the newsletter one), **internal**
  (staff, plain), **editorial** (newsletter, SendGrid).
- Separate content, layout (_letter_, _notice_, _plain_), identity (a
  signer registry with name, translated role, portrait, reply-to) and
  delivery.
- Extend `SentEmail` with template key, category, locale, signer, a
  unique dedupe key, status, provider message ID and the rendered HTML.
- SendGrid Event Webhook at `POST /api/v1/sendgrid/events`.
- A "Messages" tab on contributor, recipient and local partner dialogs
  that merges emails and SMS per contact; richer admin page.
- Local transports (`console`, `file`), preview server, snapshot and
  screenshot tests; rate limiting and Turnstile for public triggers.
- Phased plan of 17–25 developer days; nine open decisions (sender
  addresses, From name, signers, welcome series, one-time code,
  lifecycle unsubscribe, campaign followers, look, retention).

**[#174 React as Template Engine for Emails & PDFs](https://github.com/orgs/socialincome-san/discussions/174)**
(2022, closed). Proposed React templates for payment confirmation, first
payout and failed payments; the team chose MJML in 2024. Sandino asked
for a web-view link per email. #3356 now recommends React Email instead,
because the MJML and Handlebars setup in the legacy functions was
abandoned.

Related issues: #1574 (transactional emails plan), #3144 (branded magic
link), #1984 (yearly certificate email), #1026 (campaign news).

## 3. Concept

One module through which every email the platform sends goes. It follows
#3356 and adds what this task asks for on top: an audience per type,
per-category preferences, scheduled sequences, and a campaign view.

### 3.1 Module

`src/modules/mail` owns the registry, the log and the preferences and
exposes one function:

```ts
await sendNotification({
	type: 'campaign-created',
	to: { contactId }, // or { email } for staff and bare addresses
	data: { campaignId, title },
	related: { campaignId },
	idempotencyKey: `campaign-created:${campaignId}`,
});
```

The service validates `data` against the type's schema, checks the
opt-out rule and the idempotency key, resolves locale and signer,
renders, sends through `src/integrations/sendgrid`, and writes the log
row. It lives in the existing `src/modules/mail` module, as #3356
proposes; `sendMail` is gone.

### 3.2 Type registry

Every email is a typed entry in code:

| Field      | Values                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| `key`      | stable, e.g. `donation-thank-you`                                                                            |
| `audience` | `contributor` · `staff` · `recipient` · `partner`                                                            |
| `category` | `auth` · `transactional` · `marketing` · `internal` (maps to the #3356 classes; _transactional_ = lifecycle) |
| `optOut`   | `never` (auth, legal receipts) · `category` (follows the person's preference) · `list` (SendGrid group)      |
| `layout`   | `letter` · `notice` · `plain`                                                                                |
| `signer`   | default signer key, none for auth and internal                                                               |
| `schema`   | Zod schema of the data                                                                                       |
| `redact`   | what the log may not keep (login links, codes)                                                               |

Staff types also name their receivers through one setting per type
instead of one env var per email (`NOTIFICATION_STAFF_RECIPIENTS` plus
optional per-type overrides), so new staff emails need no new variable.

### 3.3 Log and outbox

Extend `SentEmail` (`src/lib/database/schema.prisma`) instead of adding
a second table, so the admin page and seeds keep working. New nullable
columns, backwards compatible:

| Column                                        | Purpose                                                                                                                                                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `type`                                        | registry key; null for legacy rows                                                                                                                                                                                                   |
| `category`, `locale`, `signerKey`             | what was sent and how                                                                                                                                                                                                                |
| `status`                                      | `queued` · `sent` · `failed` · `deferred` · `delivered` · `opened` · `bounced` · `dropped` · `spam_reported`; `scheduled` (planned, not sent yet) and `skipped` (no longer applies, with the reason in `errorMessage`) for sequences |
| `scheduledFor`, `attempts`, `data`            | turn a row into an outbox entry: when it is due (after a failure: when to retry), how often it failed, and what the template needs that the contact does not hold (the first name of a subscriber)                                   |
| `providerMessageId`                           | SendGrid `X-Message-Id`, to find the email in SendGrid; set once SendGrid accepted it                                                                                                                                                |
| `idempotencyKey` (unique)                     | replaces subject-based dedupe                                                                                                                                                                                                        |
| `campaignId`, `contributionId`, …             | related entity, so the campaign view can query by foreign key                                                                                                                                                                        |
| `bodyHtml`, `errorMessage`, `statusUpdatedAt` | preview and troubleshooting                                                                                                                                                                                                          |

The idempotency key stops a second send once the row has a provider
message ID, is sent or further along, or is `queued`. A failed row is
sent again, unless its delivery is unknown. A row that stays `queued`
was claimed by a run that died during or after the SendGrid call, or
SendGrid accepted the email but storing its message ID failed. It is
never sent again: when a send reuses its key after more than 15 minutes,
e.g. a manual rerun of the monthly summary, the row ends as `failed`
with its delivery unknown, the send reports a failure and a Slack alert
names the row. Later sends with the same key skip it. A later SendGrid
event still moves it on, e.g. to `delivered`. Check SendGrid's activity
feed before sending such an email by hand.

One gap remains: SendGrid accepts an email but the request fails anyway
(a timeout). That marks the row failed and a retry sends it again.
SendGrid has no idempotency key of its own to close this gap, so
contributor emails such as receipts must tolerate a rare duplicate.

`contactId` is passed by the caller; matching by address stays the
fallback. Writes go through a `*.repository.write.ts` only if the table
becomes audited data; it is a log, so a plain repository is enough.

### 3.4 Delivery status

`POST /api/v1/sendgrid/events` verifies the signed SendGrid Event
Webhook, rejects requests signed more than 10 minutes ago, and updates
`status` by the custom argument `sent_email_id`, which
`sendNotification` attaches to every email: delivered, bounce, dropped,
deferred, open, spamreport. Events without it (newsletter, automations)
are ignored. A status only replaces a lower one, because events arrive
out of order. Opens are unreliable (Apple Mail Privacy Protection) and
shown as a hint only. A bounce or spam report on a contact is surfaced
in the portal. The Twilio status route is the pattern.

### 3.5 Templates and translation

As in #3356: React Email templates under `src/emails`, three layouts
ported from `simple-template.html`, copy in
`src/lib/i18n/locales/<lang>/emails.json` (de, en, fr, it), loaded with
`createTranslator` and `loadMessages` in the service. Links in copy use
next-intl rich text tags. A preview (`npm run email:dev` plus a portal
page under admin that renders any type with fixtures in every language)
and snapshot tests per type and language. Each email gets a web-view
link to its archived copy (idea from #174).

Built so far: the _letter_ layout (`src/emails/letter-layout.tsx`) and
the newsletter and donor welcome series (four emails each, four
languages, same sender and unsubscribe group), previewed under Admin ›
Emails with a language switch. Types other than staff types take
`to: { contactId }` (email and language from the contact, English when
the contact has none of the four) or `to: { email, language }`. The log
stores `language` and `bodyHtml`. Marketing emails name their own sender
and send through the SendGrid unsubscribe group in the environment
variable their type names (`SENDGRID_WELCOME_GROUP_ID` for the welcome
series, "Welcome Emails"). They refuse to send without it, because
SendGrid would leave the unsubscribe links empty. There is no
`email:dev` server; the portal preview replaces it.

### 3.6 Sequences

Built (`src/modules/mail/mail-sequences.service.ts`). A sequence is a
list of `{ type, delayMinutes, condition }` in `mail.types.ts`:

| Sequence             | Steps                         | Condition         | Starts                                                                 |
| -------------------- | ----------------------------- | ----------------- | ---------------------------------------------------------------------- |
| `newsletter-welcome` | day 0, 4, 8, 12               | `has-not-donated` | `subscribeToNewsletter`, when the address is new in SendGrid           |
| `donor-welcome`      | 30 minutes, then day 2, 5, 31 | `has-donated`     | first successful contribution: Stripe charge webhook, bank file import |

`has-not-donated` means no pending or succeeded contribution under the
address, `has-donated` at least one succeeded. Both read our
contributions by the contact's email address, never the SendGrid
`contributor` field.

`enrollInSequence` checks the condition of the first step and writes one
`scheduled` row per step, with `scheduledFor`, an empty subject and body
and the idempotency key `sequence:<type>:<address>` for a subscriber or
`sequence:<type>:contact:<id>` for a contributor. The key makes a series
start once per address or contact, ever, even after a contributor
changes their email address. A row holds the language and first name of
a subscriber, a contributor's come from the contact when the email is
sent.

Who gets which series:

- A subscriber who has not donated gets the newsletter series. A first
  donation skips what is left of it and starts the donor series.
- A donor's first successful contribution starts the donor series. The
  30 minutes let the onboarding step store the language and first name.
  Every older succeeded contribution of the contributor counts as given
  before, whatever its date, and so does a newer one created more than
  14 days ago. A newer one from the last 14 days does not: two webhooks
  can store two donations before either checks, and each would see the
  other. Then the older one starts the series. If the newer one started
  it already, the idempotency key keeps it from starting twice.
- Someone who chooses a bank transfer gets nothing until the payment
  arrives: the pending contribution blocks the newsletter series, and
  the import of the payment starts the donor series. Never paid, no
  series.
- A Stripe event on a charge older than 14 days starts nothing, so an
  edit in the Stripe dashboard does not welcome an old donor.
  Contributions added in the portal start nothing either.
- Nobody was enrolled for the time the automations were paused (24
  November 2026 until the release). See open question 13.

Enrollment only runs where `WELCOME_SEQUENCES_ENABLED` is `true`.
Without it nobody is enrolled and the cron finds nothing to send, so a
release does not start the series. It is set for Vercel previews
(staging included) and stays unset on production until the go-live.
Switching off only the cron would be worse: people would still be
enrolled, and their whole series would go out at once when it is back.
Until then the portal catalog lists both series as planned. Admin ›
Emails › Series shows each series with its start, steps, conditions,
whether enrollment is on and the rows per status. Its wording lives in
`emailSequenceDescriptions` in `mail.types.ts`.

Vercel runs crons on production deployments only. On staging nobody
sends the planned rows by itself: call the dispatch with the scheduler
secret,
`curl -H "Authorization: Bearer $CRON_SECRET" <staging URL>/api/v1/notifications/dispatch`.

A Vercel cron (`/api/v1/notifications/dispatch`, every 15 minutes,
scheduler auth) takes up to 50 due rows and for each:

1. re-checks the condition, by the linked contact if there is one, so a
   changed email address still matches, otherwise by address. If it no
   longer holds, the row and the rest of the series become `skipped`
   with the reason. The rest of the series is matched the same way: by
   the linked contact, otherwise by address;
2. asks SendGrid whether the address is unsubscribed from the group of
   the type (`GET /v3/asm/suppressions/{email}`). If so, the row and the
   rest of the series become `skipped`. The email is sent anyway when
   the check itself fails, because SendGrid drops a suppressed email on
   its side;
3. renders the email in the contact's current language and sends it to
   the contact's current address, or to the stored one without a
   contact;
4. on a failure, including a failed condition check, sets `failed`,
   counts the attempt and moves `scheduledFor` by 15 minutes times 2 to
   the power of the attempts. After 5 attempts the row stays `failed`.
   One Slack alert per run lists the rows that gave up. If the run fails
   before it could confirm in the log that a row whose last attempt
   failed is still `failed`, the alert lists that row apart as
   unconfirmed.

The cron only picks up rows with `scheduledFor`, so it does not resend
failed emails of other types. A row that stayed `queued` for more than
15 minutes is never sent again, whatever its attempt. The function died
mid-send, or SendGrid accepted the email but storing its message ID
failed, so a resend could deliver it twice. The row ends as `failed`
with its delivery unknown and without `scheduledFor`, and shows up in
the Slack alert. A later SendGrid event for it still moves it on, e.g.
to `delivered`. So that a run is rarely killed mid-send, it stops taking
rows after 4 minutes and leaves the rest to the next one (the route
allows 5).

`attempts` also fences parallel runs. Claiming a row for a send counts
the attempt and only succeeds with the count the run read, so one run
wins. The failure write after a send, a retry and a skip of the row
itself only match that count and an unclaimed status, so a run never
releases or skips a row another run is sending.

### 3.7 Visibility in the portal

- `/portal/admin/emails` (built): a catalog of every email from the
  registry, plus planned ones and those SendGrid, Firebase and Stripe
  send today, with trigger, audience, languages, sent count, problems in
  the last 30 days and last sent date. The detail page shows a preview
  with sample data, the receivers and the log of that type; for SendGrid
  automations it reads status and steps live from SendGrid. Planned
  emails of a sequence show in the log as `scheduled` with their planned
  time, skipped ones as `skipped` with the reason. Neither counts as
  sent. Admins can send the preview as a test email to any address. It
  goes out with the real sender and unsubscribe group, "[Test]" before
  the subject (SendGrid templates keep their own subject) and the
  SendGrid category `test`, and it stays out of the log.
- `/portal/admin/sent-mails`: columns for type, category, language,
  status; filters by type, status and date; preview on row click; link
  to the contact.
- "Emails" tab on the contributor dialog (or "Messages" merged with SMS,
  as #3356 proposes) and on campaigns, reading by `contactId` and
  `campaignId`.
- Staff can resend a failed transactional email from the preview.

### 3.8 Preferences

Contributors manage their emails under Dashboard › Email preferences.
SendGrid's unsubscribe groups are the only store, so the page, the
unsubscribe links in the emails and the SendGrid preference page always
agree:

- _Monthly newsletter_: group "Monthly Newsletter"
  (`SENDGRID_SUPPRESSION_LIST_ID`), the toggle that was in the profile.
  When its status cannot be read, the other rows still work. SendGrid
  finds a new contact only after about a minute, so a cookie keeps the
  row on "Subscribed" for the first five minutes.
- _Welcome series_: the donor series, with how many of its emails the
  person received. Stop unsubscribes from "Welcome Emails"
  (`SENDGRID_WELCOME_GROUP_ID`) and skips the rest. Resume subscribes
  again and plans the rest from now with the same gaps, also to the last
  email sent. Start enrolls someone who has donated but never had it.
  While `WELCOME_SEQUENCES_ENABLED` is off, only a running series is
  shown, so it can be stopped. A series with nothing left to send counts
  as completed, even if an email bounced or its delivery is unknown.
- _Donations & impact_: group in `SENDGRID_DONATIONS_GROUP_ID`, shown
  only when it is set.
- "Unsubscribe from all optional emails" leaves the groups above, also
  before the welcome series has started. Auth emails and receipts send
  without a group and cannot be turned off.

### 3.9 Catalogue

Source: **T** = this task, **D** = Discussion #3356, **#n** = issue.

| Type                                           | Audience                | Category                 | Trigger                                   | Source          |
| ---------------------------------------------- | ----------------------- | ------------------------ | ----------------------------------------- | --------------- |
| Login link                                     | all users               | auth                     | login form                                | D, #3144        |
| Login one-time code                            | all users               | auth                     | login form                                | D               |
| Account created                                | portal, partner users   | auth                     | user created in portal                    | D, #1574        |
| Thank you for your donation                    | contributor             | transactional            | Stripe `charge.succeeded`, bank import    | T, #174         |
| Monthly donation started / changed / cancelled | contributor             | transactional            | subscription webhooks                     | T, D            |
| Subscription payment failed                    | contributor             | transactional            | `charge.failed` on a subscription         | T, #174         |
| First payout confirmation                      | contributor             | transactional            | payout confirmed after first contribution | D, #1574        |
| Donation certificate ready                     | contributor             | transactional            | January cron                              | T, D, #1984     |
| Welcome series 1–4                             | contributor, subscriber | marketing                | sequence on first contribution or signup  | T, D (existing) |
| Campaign created                               | staff + creator         | internal / transactional | campaign submitted                        | T               |
| Campaign edited                                | staff                   | internal                 | contributor edits campaign                | T, PR #3444     |
| Campaign approved / published                  | creator                 | transactional            | staff publishes                           | T               |
| Campaign milestone (50 %, goal)                | creator, donors         | transactional            | contribution crosses threshold            | T, D            |
| Campaign ending soon / ended                   | creator                 | transactional            | daily cron on end date                    | T               |
| Campaign news                                  | followers               | marketing                | creator or staff posts update             | D, #1026        |
| Bounce on a contributor address                | staff                   | internal                 | webhook                                   | T               |
| Monthly summary                                | staff                   | internal                 | monthly cron                              | existing        |

## 4. Migration

Small steps, each shippable on its own:

Steps 1 to 3 and the email catalog of step 5 are implemented in the
first pull request (only staff types so far; the per-type receiver
variables stay until a settings page replaces them). Certificate ready
(#3346) moves onto the new path when that PR is rebased. Step 4 has
started: receivers with a language, the letter layout and the first
welcome email (see 3.5), and the staff emails use the letter design. Of
step 8 the sequences, the dispatch cron and both welcome series are
built (3.6); preferences and the campaign emails are not. Step 7 is
built: the server creates the Firebase sign-in link and sends it through
`sendNotification` in the letter design (`src/emails/login-link.tsx`),
at most three per address in 15 minutes. The log keeps the email without
the link, and SendGrid click tracking is off for it. A limit per IP
address is not built.

The series go live when `WELCOME_SEQUENCES_ENABLED=true` is set for
production in Vercel and production is redeployed, not with a release
alone. To do in SendGrid at that point (Sandino or Kevin): delete the
three paused automations "Welcome Series (EN/DE/FR)", the draft "Donor
Welcome Series" and the segments "Welcome Automation EN/DE/FR". Then
remove the two catalog entries `welcome-series` and
`donor-welcome-series` from `otherEmails` in `mail.types.ts`. The
unsubscribe group "Welcome Emails" stays, the code sends through it.

1. **Foundation with the existing emails.** Registry,
   `sendNotification`, `SentEmail` columns, idempotency key. Move
   monthly summary and campaign edited onto it, still as plain text and
   English. Removes subject-based dedupe.
2. **Campaign created** staff email: first new type, proves the
   registry.
3. **Delivery status:** SendGrid Event Webhook, status in the admin
   page.
4. **Templates:** React Email layouts, `emails` namespace, preview and
   tests; convert the three emails, then add translations.
5. **Portal views:** admin page filters and preview, "Emails" tab on
   contributor and campaign.
6. **Donation emails:** thank you, failed subscription payment, first
   payout confirmation. Decide with the team which Stripe emails to turn
   off.
7. **Auth:** branded login link (#3144) with rate limiting.
8. **Preferences and sequences:** dashboard settings, dispatch cron,
   welcome series moved from SendGrid Automation into code; then
   campaign milestone, ending and news emails. Two welcome series: one
   for subscribers without a contribution, one for contributors (Lea's
   draft). Whether someone has contributed comes from our contributions
   at send time, not from the SendGrid `contributor` field.

Once a step replaces an email in SendGrid or Stripe, turn the old one
off in the same release and delete its HTML from
`website/emails/transactional`.

## 5. Open questions for the team

1. **Welcome series:** answered by Sandino on 10 December 2026. The
   series is meant for newsletter subscribers who have not donated.
   Contributors counting as "no" is a bug, and the automations stay
   paused until the series runs from the code. Contributors get their
   own series, Lea's "Donor Welcome Series", first with the first name
   only and later from the portal with amount and currency. The monthly
   newsletter stays a manual Single Send in SendGrid: the team knows the
   process well, and moving it into the code adds little compared to
   other work (Sandino, 11 December 2026). It is on the longlist
   for 2027. Still open: why Italian has no automation.
2. **Template sources:** are `website/emails/transactional/*` the
   current copies of what is in SendGrid, or have they drifted? Are the
   fundraiser templates used anywhere, or can they go? Is the payout
   confirmation really off?
3. **Stripe:** are successful-payment receipts, failed-payment and
   card-expiry emails enabled in the dashboard? In which languages? Do
   we keep them or replace them with our own thank-you email?
4. **Firebase:** has the magic-link email template been customised or
   translated in the Firebase Console?
5. **Bank-transfer contributors** are subscribed to the newsletter
   without an opt-in (`contributor.service.ts:667`). Intended?
6. **Campaign created:** who should be notified, and should the creator
   get a confirmation? Is there an approval step today?
7. **Portal tab:** merge emails and SMS in one "Messages" tab or keep an
   "Emails" tab?
8. The nine decisions listed in #3356 §12 (sender addresses, From name,
   signers, welcome series in code or SendGrid, one-time code, lifecycle
   unsubscribe, campaign followers, look, retention).
9. **Preferences:** which categories, and which emails count as required
   (receipts, certificates)?
10. **Recipients:** should recipients or local partners ever get email,
    or stay on SMS and WhatsApp?
11. **Video anchors:** done on 11 December 2026. Donor welcome 1 and 3
    link to `/videos#changes` and `/videos#edward`. The videos page in
    Storyblok had its anchors only in English. All six (`changes`,
    `money`, `explained`, `agnes`, `edward`, `hannah`) are now published
    in German, French and Italian too.
12. **HTML in the log:** each sent email keeps about 10 KB of HTML in
    `body_html`, so the welcome series alone adds about 40 KB per
    subscriber. How long do we keep it before clearing it to `null`?
13. **Backfill:** people who subscribed or first donated while the
    automations were paused (since 24 November 2026) got no welcome
    series and are not enrolled by the release. Enroll them once with a
    script, or leave them out?
14. **Newsletter toggle and the welcome series:** turning the newsletter
    off in the dashboard unsubscribes from the group "Monthly
    Newsletter" only. The welcome series stops through the unsubscribe
    link in its own emails (group "Welcome Emails"). Should the toggle
    stop both?
15. **Footer signup language:** the footer form sends `de` or `en` only,
    so a French or Italian visitor gets the newsletter series in
    English.
