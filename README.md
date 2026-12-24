# Kalibër Motors

Standalone dealership site: a 3D showroom you can sit in, stock with search and comparison, finance calculator, test-drive booking, holds, trade-ins, "tell me when" alerts, owner panel, email and WhatsApp alerts. Albanian, English, German.
Next.js 16, Three.js, Postgres (Supabase), hosted on Vercel.

## Put it online
1. **Hosting.** Import this repository in Vercel.
2. **Database.** Any Postgres works. Everything lives in its own schema (`kb`), so this site can share a Supabase project with another site without touching its tables: paste the same connection string. Nothing to run by hand; the first deploy creates the tables and demo cars (`scripts/migrate.mjs`).
3. **Environment variables** in Vercel (Production), then redeploy:

| Name | What it is |
|---|---|
| `POSTGRES_URL` or `DATABASE_URL` | Supabase connection string, "Transaction pooler" (port 6543) |
| `SETUP_CODE` | Any long phrase you invent. Needed once, to create the owner account |
| `CRON_SECRET` | Another long random phrase. Protects the morning job |
| `SITE_URL` | The real address, e.g. `https://kaliber.example` (used in email links) |
| `SMTP_USER`, `SMTP_PASS` | Gmail address and its 16-character **app password**. Other mail servers: also `SMTP_HOST`, `SMTP_PORT` |
| `SESSION_SECRET` | Optional. Without it the login key is derived from the database address |

4. Open `/admin/setup`, enter the setup code, create the owner account.
5. In **Cilësimet** send a test email, fill in phone, WhatsApp and address, and switch on "Faqja është e hapur për klientë". Until then the site shows a demo note and is hidden from Google.

Instead of SMTP, `RESEND_API_KEY` + `MAIL_FROM` also work.

## WhatsApp alerts (optional)
Meta's official WhatsApp Cloud API: set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID`. Meta charges per delivered message. Template `kaliber_alert`, category Utility, language Albanian (`sq`), body:

> Kalibër: {{1}}. Kodi {{2}}. Makina: {{3}}. Koha: {{4}}. Klienti: {{5}}. Hapeni panelin për detajet.

Without it, every request in the panel and in the alert email has a button that opens WhatsApp with the message already written.

## How it behaves
- **A car is never in two test drives at once**, and neither is an advisor: the database itself refuses (`one_drive_per_car`, `one_drive_per_advisor`). As many drives run at the same time as there are active advisors.
- **Holds** go to the owner first; one press puts the car "on hold" on the site until the time runs out, then it frees itself.
- **"Tell me when" alerts**: publishing a car emails everyone who asked for one like it, once.
- **Private numbers** (buying price, costs, VIN, notes) never leave the panel, and staff accounts don't see them.
- **Messages** are saved in the same step as the request (`outbox`), then sent, and retried if the mail server is down.
- **Morning job** (`/api/cron`, 05:00 UTC): reminders, the day's list, ends holds, tidies up.

## The 3D car
`src/lib/showroom.ts` is plain Three.js; `src/components/Showroom.tsx` is the page around it. It loads after the page is usable, lowers its resolution on slow phones, waits for a tap when data saving is on, and the page works without it.
The model is "Car Concept" by Unity Fan and Eric Chadwick / Darmstadt Graphics Group, **CC BY 4.0** (credit is shown under the car; keep it). `tools/build-car.mjs` is how `public/3d/car.glb` was made from it: brand marks replaced, parts merged, compressed. It is a concept model, not a car from the stock.

## Work on it locally
`npm install`, `npm run db:local` (real Postgres on port 5435), then `SETUP_CODE=x npm run dev`. `tests/e2e.py` is the full browser test (local database only; see the top of the file).
Photos: Unsplash, see `public/img/CREDITS.md`.
