import { AppointmentStatus, Prisma, PrismaClient, Role, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { addDays, localDateOf } from '../src/common/clinic-time';

const prisma = new PrismaClient();

const OFFSET = '+03:00'; // keep in sync with CLINIC_UTC_OFFSET
const DAYS_BACK = 28;
const DAYS_AHEAD = 3;
const DEMO_DOMAIN = '@demo.careslot.test';

const PATIENT_NAMES = [
  'Amani Kioko', 'Beatrice Wanjiru', 'Chidi Okafor',
  'Dalia Mutua', 'Elias Tesfaye', 'Faith Achieng',
];
const REASONS = ['Routine check-up', 'Follow-up visit', 'Consultation', 'Vaccination', 'Annual review'];

// Small seeded random generator: the same demo data on every run
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

async function main() {
  const rng = mulberry32(2026);
  const passwordHash = await bcrypt.hash('Password123', 10);

  const patients: User[] = [];
  for (const [index, name] of PATIENT_NAMES.entries()) {
    const email = `demo${index + 1}${DEMO_DOMAIN}`;
    patients.push(
      await prisma.user.upsert({
        where: { email },
        update: {},
        create: { name, email, password: passwordHash, role: Role.PATIENT },
      }),
    );
  }

  // Remove the demo appointments from any earlier run
  await prisma.appointment.deleteMany({
    where: { patient: { email: { endsWith: DEMO_DOMAIN } } },
  });

  const providers = await prisma.provider.findMany({ include: { availability: true } });
  if (providers.length === 0) throw new Error('No providers found. Run `npx prisma db seed` first.');

  const today = localDateOf(new Date(), OFFSET);
  const firstDate = addDays(today, -DAYS_BACK);
  const lastDate = addDays(today, DAYS_AHEAD);

  // Do not collide with appointments you created yourself while testing
  const existing = await prisma.appointment.findMany({
    where: {
      startTime: { gte: new Date(`${firstDate}T00:00:00${OFFSET}`) },
      status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
    },
    select: { providerId: true, startTime: true },
  });
  const taken = new Set(existing.map((e) => `${e.providerId}|${e.startTime.toISOString()}`));
  const patientBusy = new Set<string>();

  const rows: Prisma.AppointmentCreateManyInput[] = [];
  const now = Date.now();

  for (let date = firstDate; date <= lastDate; date = addDays(date, 1)) {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();

    for (const provider of providers) {
      const starts: string[] = [];
      for (const window of provider.availability.filter((a) => a.dayOfWeek === weekday)) {
        let minute = toMinutes(window.startTime);
        const end = toMinutes(window.endTime);
        while (minute + provider.slotMinutes <= end) {
          starts.push(`${date}T${pad(Math.floor(minute / 60))}:${pad(minute % 60)}:00${OFFSET}`);
          minute += provider.slotMinutes;
        }
      }

      // Shuffle the day's slots, then book between 2 and 5 of them
      for (let i = starts.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [starts[i], starts[j]] = [starts[j], starts[i]];
      }
      const count = 2 + Math.floor(rng() * 4);

      for (const iso of starts.slice(0, count)) {
        const start = new Date(iso);
        if (taken.has(`${provider.id}|${start.toISOString()}`)) continue;

        let patient: User | undefined;
        const offsetIndex = Math.floor(rng() * patients.length);
        for (let k = 0; k < patients.length; k++) {
          const candidate = patients[(offsetIndex + k) % patients.length];
          if (!patientBusy.has(`${candidate.id}|${start.toISOString()}`)) {
            patient = candidate;
            break;
          }
        }
        if (!patient) continue;
        patientBusy.add(`${patient.id}|${start.toISOString()}`);

        const roll = rng();
        let status: AppointmentStatus;
        if (start.getTime() < now) {
          status =
            roll < 0.68 ? AppointmentStatus.COMPLETED
            : roll < 0.83 ? AppointmentStatus.NO_SHOW
            : AppointmentStatus.CANCELLED;
        } else {
          status = roll < 0.6 ? AppointmentStatus.CONFIRMED : AppointmentStatus.PENDING;
        }

        rows.push({
          patientId: patient.id,
          providerId: provider.id,
          startTime: start,
          endTime: new Date(start.getTime() + provider.slotMinutes * 60_000),
          status,
          reason: REASONS[Math.floor(rng() * REASONS.length)],
        });
      }
    }
  }

  await prisma.appointment.createMany({ data: rows });
  console.log(`Demo data created: ${rows.length} appointments for ${patients.length} fake patients.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());