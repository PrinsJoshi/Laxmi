# Laxmi Hair Art Salon - booking website

Mobile-first booking website and salon admin panel for **Laxmi Hair Art Salon, Ajmer**.
Customers pick services, a date and a time and book in under a minute (no login, pay at the salon).
The owner gets a WhatsApp alert for every booking and manages everything from `/admin`.

**Stack:** Next.js 16 (App Router, Cache Components) - TypeScript - Tailwind CSS 4 - shadcn/ui (Radix) - lucide-react -
React Hook Form + Zod - Google Sheets as the database - Meta WhatsApp Cloud API - hosted on Vercel.
There is **no separate backend server**: everything runs in Next.js route handlers / server actions (Vercel serverless).

> Setup for Google Sheets, WhatsApp, admin login and deployment: **[docs/SETUP.md](docs/SETUP.md)**.
> Colours, theming and accessibility: **[docs/DESIGN.md](docs/DESIGN.md)**.

## What's inside

**Customer site** - Home (hero, popular services, price list, about, gallery, testimonials, hours, Google Map, WhatsApp),
Services + service detail pages, **Booking** (4-step wizard), booking confirmation, **Track booking**, Contact, Privacy policy.
Day (light) and night (dark) themes, SEO (per-page metadata, share cards, structured data, sitemap - see docs/SETUP.md "SEO"), sticky mobile "Book Now".

**Admin panel (`/admin`)** - dashboard, bookings (today / pending / confirmed / completed / cancelled, search, confirm,
complete, cancel, reschedule, undo), services & prices, staff & days off, opening hours + holidays + booking rules,
WhatsApp settings + test message, notification logs with retry.

## Business rules (all enforced on the server)

- Open **9:00 AM - 10:00 PM**. **Every Tuesday is closed** and cannot be re-opened (the admin switch is locked).
- Past dates and past times are rejected; bookings must fit fully inside opening hours.
- Slots are built from the **total duration** of the selected services. At any time there can be at most as many
  overlapping bookings as there are working barbers; a free barber is assigned automatically.
- Services, prices, durations, staff, hours, holidays and rules are editable data (Admin), with defaults in `src/config/defaults.ts`.
- Guest booking: name + 10-digit Indian mobile (+ optional note). Booking IDs look like `LHA-261205-K7M2`.

## How double-booking is prevented

Google Sheets has no transactions, so the app combines four layers (`src/lib/booking/`):

1. **Shared source of truth** - availability is computed on the server from the Sheet, never from the browser.
2. **Per-date lock** inside the running instance (`mutex.ts`) so concurrent requests on one server queue up.
3. **Write-then-verify** for requests landing on *different* serverless instances: after appending the row the booking
   re-reads the sheet; if more people claimed the slot than barbers exist, the one whose row came first keeps it and the
   other is re-assigned to a free barber or rejected with "slot taken" (and marked `Rejected` in the sheet).
4. **Idempotency key** per booking attempt: refreshing, double-clicking or retrying on a bad connection returns the same
   booking instead of creating a second one. A phone number can hold only a few active bookings at once.

## Security notes

- Zod validation on every input, on client **and** server; bodies are size-capped; the booking form has a honeypot.
- Rate limiting on booking, availability, tracking and login (in-memory; shared via Upstash when configured).
- Admin: scrypt password hash, signed HttpOnly SameSite=Strict cookie, 12-hour expiry, `requireAdmin()` in every page and
  server action (the `proxy.ts` redirect is only a convenience), `noindex` + `no-store` on all admin responses.
- Secrets (`GOOGLE_PRIVATE_KEY`, `WHATSAPP_ACCESS_TOKEN`, `APP_SECRET`) exist only in server environment variables.
  The admin WhatsApp page shows only "Set / Not set".
- Customers can look up a booking only with **both** the booking ID and the phone number; the page shows a masked number.
- Spreadsheet-formula injection is neutralised in stored text; security headers (CSP frame/base/form, HSTS, nosniff...) are set in `next.config.ts`.
- Customer WhatsApp messages are sent **only** when the feature is on *and* the customer ticked the consent box.

## Project layout

```
src/
  app/(site)/        public pages  (home, services, book, booking/success, track, contact, privacy)
  app/admin/         admin login + (panel)/ pages, server actions in actions.ts
  app/api/           availability, bookings, bookings/track, cron/retry-notifications, whatsapp/webhook
  components/        site/ booking/ admin/ ui/ (shadcn)
  config/            salon.ts (business info), defaults.ts (services, hours, rules), testimonials.ts
  lib/booking/       engine.ts (slots + barber assignment), service.ts (create / status / reschedule), public.ts
  lib/storage/       sheets.ts (Google Sheets), json-store.ts (file + memory for dev/tests), index.ts (driver choice)
  lib/notifications/ whatsapp.ts (Cloud API client), dispatch.ts (send, log, retry)
  proxy.ts           optimistic /admin gate
tests/               vitest: engine, service (concurrency, duplicates), notifications (failures), validation, auth
scripts/             prepare-assets.mjs (image pipeline), hash-password.mjs
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server (file-based store, WhatsApp skipped) |
| `npm run build` / `npm start` | Production build / server |
| `npm test` | Unit + integration tests (booking engine, concurrency, duplicates, notification failures, validation, auth) |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm run admin:hash` | Generate `ADMIN_PASSWORD_HASH` |
| `npm run secret` | Generate a random secret (`APP_SECRET`, `CRON_SECRET`, ...) |
| `npm run assets` | Re-generate optimised photos, logos, icons and OG image from `images/` |

## Customising

- **Business info** (name, phone, address, map): `src/config/salon.ts` + the `NEXT_PUBLIC_*` variables.
- **Services / prices / hours**: Admin panel (stored in the Sheet). First-run defaults: `src/config/defaults.ts`.
- **Testimonials**: `src/config/testimonials.ts` - add only real reviews; placeholders are hidden in production.
- **Photos & logo**: put new files in `images/`, adjust `scripts/prepare-assets.mjs`, run `npm run assets`.
- **Colours**: CSS variables at the top of `src/app/globals.css`.

## Known limitations

- Google Sheets is a good fit for a single salon (hundreds of bookings a month). Past ~10k rows or several simultaneous
  locations, move to a real database - the `Store` interface in `src/lib/types.ts` is the only thing to re-implement.
- Online payment is intentionally not included (pay at the salon).
- Customers cannot cancel/reschedule themselves; they call or WhatsApp the salon, and staff do it in the admin panel.
