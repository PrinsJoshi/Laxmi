# Setup guide

Everything the site needs to run for real: Google Sheets (database), WhatsApp Cloud API (owner alerts),
admin login and Vercel hosting. Work through the sections in order; each ends with a quick check.

> **Local development works with none of this.** `npm run dev` stores bookings in `.data/store.json`,
> skips WhatsApp (it is logged as "Skipped") and lets you sign in with the `ADMIN_PASSWORD` from `.env.local`.

---

## 1. Run it locally

```bash
npm install
cp .env.example .env.local      # then set at least ADMIN_USERNAME and ADMIN_PASSWORD for local use
npm run dev                     # http://localhost:3000   (admin: /admin)
npm test                        # 74 unit/integration tests
```

---

## 2. Google Sheets (the database)

Bookings, settings (services, prices, hours...) and notification logs live in one Google Sheet. The website talks to it
**only from the server** with a service account, so the credentials never reach the browser.

1. **Create a Google Cloud project** at <https://console.cloud.google.com> (any name).
2. **Enable the API:** *APIs & Services -> Library -> "Google Sheets API" -> Enable*.
3. **Create a service account:** *IAM & Admin -> Service Accounts -> Create*. No roles are needed.
4. Open the service account -> **Keys -> Add key -> JSON**. A file downloads. You need two values from it:
   `client_email` and `private_key`. Keep the file private and do not commit it.
5. **Create a new Google Sheet** (blank). Copy its ID from the URL:
   `https://docs.google.com/spreadsheets/d/`**`THIS_PART`**`/edit`.
6. **Share the sheet** with the service account's `client_email` as **Editor** (the same way you would share with a person).
7. Set the environment variables:

   | Variable | Value |
   | --- | --- |
   | `GOOGLE_SHEETS_ID` | the ID from step 5 |
   | `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` from the JSON |
   | `GOOGLE_PRIVATE_KEY` | `private_key` from the JSON (keep the `\n`s; on Vercel you can paste it as-is) |

**Check:** open `/admin` -> the yellow "saved to a local file" banner disappears. Make a test booking: three tabs
(`Bookings`, `Settings`, `Notifications`) are created automatically with headers. The `Bookings` tab starts with the
columns you asked for - Booking ID, Customer Name, Phone, Services, Total Amount, Booking Date, Booking Time,
Assigned Barber, Booking Status, WhatsApp Status, Created At - followed by a few helper columns the app uses.

**Rules for the sheet (important):**

- **Do not sort, delete or insert rows** in `Bookings`. Row order records who booked a slot first. Use *Data -> Create a filter view* to sort/search safely.
- Do not rename the tabs or the header row. You can add your own columns to the right of the helper columns.
- You can edit a booking's status in the sheet, but prefer the admin panel (it also notifies the customer and re-checks availability).
- Phone numbers are personal data: share the sheet only with people who need it.

---

## 3. Admin login

1. `npm run admin:hash` -> type a password (min. 10 characters) -> copy the printed `ADMIN_PASSWORD_HASH=...` line.
2. `npm run secret` -> copy the output into `APP_SECRET`. (Run it again for `CRON_SECRET` and `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.)
3. Set `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` and `APP_SECRET` in Vercel.

Sessions last 12 hours, are stored in an HttpOnly, SameSite=Strict cookie and every admin page and action re-checks them.
Login attempts are rate-limited. In production the plain `ADMIN_PASSWORD` variable is ignored.

---

## 4. WhatsApp Cloud API (owner alerts)

The site messages the owner for every new booking. WhatsApp only lets a business start a conversation with an
**approved template message**, so there is a one-time approval step.

### 4.1 Create the app and number

1. Go to <https://developers.facebook.com> -> **Create app** -> type **Business** -> add the **WhatsApp** product.
2. Attach (or create) a **Meta Business portfolio**. Complete business verification if Meta asks for it.
3. Add the salon's sending phone number under *WhatsApp -> API Setup* and verify it by OTP.
   - For quick testing you can use Meta's free **test number**; it can only message up to five numbers you verify.
   - **The number that *sends* cannot be the same as the owner's *receiving* number.** A number registered on the Cloud API
     cannot also receive normal chats in the same app. Use a separate SIM/number for the API and keep the owner's personal
     WhatsApp number as the recipient.
4. Copy the **Phone number ID** (shown on the API Setup page) -> `WHATSAPP_PHONE_NUMBER_ID`.

### 4.2 Permanent access token

The 24-hour token on the API Setup page is for testing only. For production:

1. *business.facebook.com -> Business settings -> Users -> System users -> Add* (role: Admin).
2. **Add assets:** give the system user your app and your WhatsApp account with *Full control*.
3. **Generate token** -> choose your app -> tick `whatsapp_business_messaging` and `whatsapp_business_management` -> expiry **Never**.
4. Put it in `WHATSAPP_ACCESS_TOKEN` (server-side env only - it is never sent to the browser).

### 4.3 Message templates (category: **Utility**, language: English)

Create these in *WhatsApp Manager -> Message templates -> Create template*. The wording below matches the order of the
variables the code sends, so copy it exactly. Meta asks for an example value for each variable - use realistic ones.

**`new_booking_alert`** (sent to the owner)

```
New booking {{1}}
Customer: {{2}} ({{3}})
Services: {{4}}
Total: Rs {{5}} (pay at salon)
When: {{6}} at {{7}}
Barber: {{8}}. Open the admin panel to confirm.
```

Examples: `LHA-261205-K7M2`, `Rahul Sharma`, `9876543210`, `Premium Haircut, Beard Trimming`, `260`,
`Sat, 5 Dec 2026`, `6:30 PM`, `Barber 1`.

**`booking_update_customer`** (only used if customer WhatsApp updates are switched on and the customer opted in)

```
Hi {{1}}, your Laxmi Hair Art Salon booking {{2}} is {{3}}. Appointment: {{4}} at {{5}}. Total: Rs {{6}} (pay at salon). Thank you!
```

Examples: `Rahul`, `LHA-261205-K7M2`, `confirmed`, `Sat, 5 Dec 2026`, `6:30 PM`, `260`.

Notes: a variable cannot be the very first or last thing in a template body (that is why there is text around them).
If you change the wording, keep the variable **order**, or edit `ownerTemplateParams` / `customerTemplateParams` in
`src/lib/notifications/dispatch.ts`. Approval usually takes minutes to a day. If the template names differ, change them in
**Admin -> WhatsApp** or the `WHATSAPP_*_TEMPLATE` variables.

### 4.4 Configure

| Variable | Value |
| --- | --- |
| `WHATSAPP_ACCESS_TOKEN` | permanent token (4.2) |
| `WHATSAPP_PHONE_NUMBER_ID` | phone number ID (4.1) |
| `WHATSAPP_OWNER_NUMBER` | owner's number, e.g. `917737757026` (also editable in Admin -> WhatsApp) |
| `WHATSAPP_MODE` | `template` |

**Check:** *Admin -> WhatsApp* shows "Set" for the token and phone number ID -> press **Send test message**. A failure
shows Meta's exact error text (for example an unapproved template, wrong language code or an expired token).

### 4.5 Delivery receipts (optional, recommended)

So the admin can see *Delivered* / *Read* instead of just *Sent*:

1. *App Dashboard -> WhatsApp -> Configuration -> Webhook*: callback URL `https://YOUR-DOMAIN/api/whatsapp/webhook`,
   verify token = the value you put in `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
2. Subscribe to the **messages** field.
3. Put the *App secret* (App settings -> Basic) into `WHATSAPP_APP_SECRET`. Requests without a valid
   `X-Hub-Signature-256` are rejected.

### 4.6 What happens when WhatsApp fails

The booking is **always saved first**; notifications run after the response and can never undo or delay a booking.
Each attempt is logged (*Admin -> Notification logs*). Temporary failures (network, Meta 5xx, rate limits) are retried
automatically at 2, 10, 30 and 120 minutes (max. 5 attempts) - on the next booking, by the daily cron and whenever you press
**Retry**. Permanent failures (bad token, unapproved template) are shown with the reason and are not retried until you fix
the cause and press **Retry**. The dashboard warns you when anything is failing.

---

## 5. Deploy to Vercel

1. Push the project to GitHub and **Import** it in Vercel (framework: Next.js; defaults are fine).
2. Add **all** variables from `.env.example` (Settings -> Environment Variables). At minimum:
   `APP_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, the three `GOOGLE_*`, the two `WHATSAPP_*` credentials, `CRON_SECRET`,
   `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SALON_ADDRESS`.
3. Deploy. Then open `/admin`, sign in, send the WhatsApp test and make one real test booking.
4. **Cron:** `vercel.json` runs the retry sweep once a day (the Hobby plan only allows daily crons). On a Pro plan change
   the schedule to e.g. `*/10 * * * *`. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically when `CRON_SECRET` is set;
   without it the endpoint refuses all calls.
5. **Rate limiting:** by default limits are counted per serverless instance. For a shared counter create a free
   Upstash Redis database and set `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
6. Add your custom domain, then set `NEXT_PUBLIC_SITE_URL` to it (used for SEO, sitemap and share cards).

### SEO: what the site already does, and what only you can do

Already built in: one title/description/canonical per page, share cards (WhatsApp/Facebook previews) for every service,
structured data (salon, opening hours, every service with price, breadcrumbs), `sitemap.xml`, `robots.txt`, an installable
web manifest, `lang="en-IN"`, and `noindex` on private pages (admin, booking success, track). Prices in Google come from
*Admin -> Services & prices*, so they never go stale.

What only the owner can do (this is what actually gets the shop onto Google Maps and "salon near me" searches):

1. **Google Business Profile** (free, biggest local-SEO lever): https://business.google.com -> add *Laxmi Hair Art Salon*,
   category *Barber shop* (+ *Hair salon*), Tuesday closed, 9:00-22:00, phone, the booking link `https://<your-domain>/book`.
   Verify it by video/postcard. Use the **same name, address and phone** everywhere (site, Instagram, Justdial...).
2. Set `NEXT_PUBLIC_SALON_ADDRESS`, `NEXT_PUBLIC_SALON_POSTAL_CODE`, `NEXT_PUBLIC_SALON_LAT/LNG` and
   `NEXT_PUBLIC_SOCIAL_LINKS` (put the Google Business Profile / Instagram links there).
3. **Google Search Console**: https://search.google.com/search-console -> add property -> *URL prefix* -> choose
   *HTML tag*, copy only the `content` value into `GOOGLE_SITE_VERIFICATION`, redeploy, click *Verify*,
   then *Sitemaps* -> submit `sitemap.xml`. Use *URL inspection -> Request indexing* on the home page.
4. Ask happy customers for Google reviews (share the review link from your Business Profile). Real reviews matter more than
   any code change. Add the same real reviews to `src/config/testimonials.ts`.
5. Changed the logo/photos in `images/`? Run `npm run assets` to rebuild the optimised images and share cards.
6. Check a page: https://search.google.com/test/rich-results (structured data) and send a service link on WhatsApp to see its preview card.

### Go-live checklist

- [ ] Real **address** (`NEXT_PUBLIC_SALON_ADDRESS`) and **Google Maps link** (`NEXT_PUBLIC_MAPS_URL`)
- [ ] SEO: Google Business Profile created, Search Console verified, sitemap submitted (see above)
- [ ] Real **testimonials** in `src/config/testimonials.ts` (placeholders never show in production)
- [ ] Prices/services reviewed in *Admin -> Services & prices*; barbers in *Admin -> Staff*
- [ ] WhatsApp templates approved and the test message arrived
- [ ] One full test booking: appears in the sheet, owner alert received, confirm/reschedule/cancel work
- [ ] Privacy policy read by the owner (it is a sensible default, not legal advice)
- [ ] Share the Google Sheet only with people who need it

---

## 6. Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Booking form says "temporarily unavailable" | Google credentials wrong or the sheet is not shared with the service account email |
| `/admin` banner "saved to a local file" | `GOOGLE_*` variables missing in that environment |
| Cannot sign in in production | `ADMIN_PASSWORD_HASH` or `APP_SECRET` missing (plain `ADMIN_PASSWORD` is ignored in production) |
| WhatsApp test fails `(#132001)` | template name/language mismatch or not approved yet |
| WhatsApp test fails `(#190)` / `(#10)` | token expired or system user lacks the WhatsApp assets |
| WhatsApp test fails `(#131030)` | recipient not in the allowed list (test numbers only) |
| Prices changed but website looks old | pages refresh within about 2 minutes; the admin panel always shows live values |
