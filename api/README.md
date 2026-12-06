# CareSlot

A clinic appointment booking app: patients find a provider, see real open
times and book; providers manage their schedule; clinic staff see everything.

**SDG 3: Good Health and Well-being.** CareSlot makes health services easier
to reach and reduces wasted capacity by tracking no-shows.

> All data in the live demo is fake. Do not enter real personal or medical information.

## Features
- Browse providers with a specialty filter and debounced name search
- See real open appointment slots for any date, shown in the clinic's time zone
- Book and cancel appointments, with protection against double-booking
- Role-based accounts: patient, provider and admin
- Provider schedule with confirm, complete, no-show and cancel actions
- Providers edit their weekly hours, and open slots update immediately
- Admin appointments table with filters by date, status and provider
- **Advanced feature: analytics dashboard** with appointments per day, busiest hours, bookings by specialty and the no-show rate

## Tech stack
NestJS, Prisma, PostgreSQL, React, TypeScript, JWT authentication

## Setup
1. `cd api`, copy `.env.example` to `.env` and fill in the values
2. `npm install`, then `npx prisma migrate dev` and `npx prisma db seed`
3. `npm run start:dev`
4. In a second terminal: `cd client`, `npm install`, `npm run dev`

## Screenshots


## Live URLs


## Schema Decisions
- **Slots are calculated, not stored.** We store each provider's weekly hours
  and their appointments, and compute free slots on request. This avoids
  thousands of pre-generated rows, and a change to a provider's hours applies
  immediately.
- **Availability times are clinic-local**, converted using a configured UTC
  offset, while appointment times are stored as UTC timestamps.

  - **Booking is protected against double-booking in two layers.** The service
  checks that the requested time is an open slot, then re-checks for overlapping
  appointments inside a Serializable database transaction, so two patients
  grabbing the same slot at the same instant cannot both succeed.
- **The client sends only a start time.** The end time comes from the
  provider's slot length, so appointment lengths cannot be forged.
- **Pending and confirmed appointments hold their slot**; cancelled ones free it.
- **Status changes follow an explicit state machine** (pending → confirmed →
  completed / no-show; cancellation allowed before completion), and finished
  appointments are final.
- **Appointment responses include names only**, never emails or password hashes.
- **The dashboard is computed from appointments, not stored.** Statistics are
  calculated on request by a pure, unit-tested function, so they can never
  drift out of sync with the data. Cancelled appointments count in the outcome
  totals but not in activity charts, because they did not use clinic time.
- **No-show rate = no-shows ÷ (completed + no-shows).** Upcoming and cancelled
  appointments are excluded, so the rate only reflects visits that actually happened.

## Demo data
All data is fake. To fill the dashboard with realistic demo appointments:
`cd api && npx prisma db seed && npx ts-node prisma/seed-demo.ts`
Demo accounts (password `Password123`): admin@careslot.test,
grace@careslot.test (provider), patient@careslot.test.