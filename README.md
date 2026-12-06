# CareSlot

A clinic appointment booking app: patients find a provider, see real open times
and book; providers manage their schedule and hours; clinic staff see everything
and track how the clinic is doing.

**Live demo:** [frontend](https://YOUR-APP.vercel.app) · [API](https://YOUR-API.onrender.com/health)

> The API runs on a free host that sleeps when idle, so the first request can
> take up to a minute.
> All data is fake. Please do not enter real personal or medical information.

## SDG alignment
**SDG 3: Good Health and Well-being.** CareSlot makes health services easier to
reach by letting people see real availability and book without phone calls, and
it reduces wasted capacity by tracking no-shows and busy hours.

## Features
**Patients**
- Browse providers with a specialty filter and debounced name search
- See real open slots for any date, shown in the clinic's time zone
- Book and cancel appointments, protected against double-booking

**Providers**
- Daily schedule with confirm, complete, no-show and cancel actions
- Edit weekly working hours; open slots update immediately

**Admins**
- Table of all appointments, filtered by date, status and provider
- **Advanced feature: analytics dashboard**, with appointments per day, busiest
  hours, bookings by specialty, outcomes and the no-show rate

**Platform**
- JWT authentication with patient, provider and admin roles, enforced on the API
- Validation on every request, and responses that never expose emails or password hashes

## Screenshots
| | |
|---|---|
| ![Find a doctor](docs/screenshots/find-a-doctor.png) | ![Booking](docs/screenshots/booking.png) |
| ![My appointments](docs/screenshots/my-appointments.png) | ![Provider schedule](docs/screenshots/provider-schedule.png) |
| ![Weekly hours](docs/screenshots/weekly-hours.png) | ![Admin appointments](docs/screenshots/admin-appointments.png) |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Mobile view](docs/screenshots/mobile.png) |

## Tech stack
- **API:** NestJS, TypeScript, Prisma, PostgreSQL, JWT (Passport), class-validator, bcrypt
- **Client:** React, TypeScript, Vite, React Router
- **Testing:** Jest (unit and end-to-end), Supertest
- **Hosting:** Vercel (client), Render (API), Neon (database)

## Data model
`User` (role: patient, provider, admin) · `Specialty` · `Provider` (one per
provider user) · `Availability` (weekly hours) · `Appointment` (status:
pending, confirmed, cancelled, completed, no-show)

## API overview
| Endpoint | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `POST /auth/login` | anyone | accounts and JWT |
| `GET /specialties`, `GET /providers`, `GET /providers/:id` | anyone | browse |
| `GET /providers/:id/slots?date=` | anyone | open times for a day |
| `GET`/`PUT /providers/me/availability` | provider | weekly hours |
| `POST /appointments` | patient | book |
| `GET /appointments/mine` | patient | own appointments |
| `PATCH /appointments/:id/cancel` | patient, admin | cancel |
| `GET /appointments/schedule` | provider | own agenda |
| `PATCH /appointments/:id/status` | provider, admin | confirm, complete, no-show |
| `GET /appointments` | admin | all appointments, with filters |
| `GET /stats?days=` | admin | dashboard data |

## Getting started
Requires Node.js 20 and PostgreSQL.

1. `cd api`, copy `.env.example` to `.env` and fill in the values
2. `npm install`
3. `npx prisma migrate dev`, then `npx prisma db seed`
4. Optional demo data for the dashboard: `npx ts-node prisma/seed-demo.ts`
5. `npm run start:dev` (API on http://localhost:3001)
6. In a second terminal: `cd client`, copy `.env.example` to `.env`, `npm install`, `npm run dev`
7. Open http://localhost:5173

## Demo accounts
Password for all of them: `Password123`

| Role | Email |
|---|---|
| Admin | admin@careslot.test |
| Provider | grace@careslot.test |
| Patient | patient@careslot.test |

## Running tests
- Unit tests (mocked database): `cd api && npm test`
- Coverage: `npm run test:cov`
- End-to-end tests (needs a separate `careslot_test` database, see `api/.env.test.example`):
  `npm run test:db:migrate`, then `npm run test:e2e`

The riskiest logic is covered by tests: slot generation, double-booking
protection (including two simultaneous bookings), status rules, permissions,
fine-grained validation and the dashboard calculations.

## Deployment
See [DEPLOYMENT.md](DEPLOYMENT.md).

## Schema Decisions
- **Slots are calculated, not stored.** We store each provider's weekly hours
  and their appointments, and compute free slots on request. This avoids
  thousands of pre-generated rows, and a change to a provider's hours applies
  immediately.
- **Availability is a separate table** (one row per block of hours) so a
  provider can have several blocks per day, such as a lunch break.
- **Availability times are clinic-local**, converted with a configured UTC
  offset, while appointment times are stored as UTC timestamps.
- **Booking is protected against double-booking in two layers.** The service
  checks that the requested time is an open slot, then re-checks for overlapping
  appointments inside a Serializable transaction, so two patients grabbing the
  same slot at the same instant cannot both succeed.
- **The client sends only a start time.** The end time comes from the
  provider's slot length, so appointment lengths cannot be forged.
- **Pending and confirmed appointments hold their slot**; cancelled ones free it.
- **Status changes follow an explicit state machine** (pending → confirmed →
  completed or no-show; cancellation allowed before completion), and finished
  appointments are final.
- **Responses include names only**, never emails or password hashes, and
  registration can only create patients, so nobody can choose their own role.
- **The dashboard is computed from appointments, not stored**, by a pure,
  unit-tested function, so it never drifts out of sync. No-show rate =
  no-shows ÷ (completed + no-shows).

## Known limitations and future work
- The admin table has no pagination.
- Email or SMS reminders are not implemented.
- Sessions last one day, with no refresh tokens.
- No password reset flow.
- Rate limiting and security headers would be added before any real use.

## Team
Solo project by YOUR NAME. See [CONTRIBUTIONS.md](CONTRIBUTIONS.md).