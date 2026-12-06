import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const PASSWORD = 'Password123'; // fake accounts for local testing only

const specialties = [
  'General Practice',
  'Pediatrics',
  'Dentistry',
  'Dermatology',
  'Mental Health',
];

const providers = [
  { name: 'Dr. Grace Mwangi', email: 'grace@careslot.test', specialty: 'General Practice', bio: 'Family doctor focused on everyday care and prevention.' },
  { name: 'Dr. Samuel Okoye', email: 'samuel@careslot.test', specialty: 'Pediatrics', bio: 'Child health, vaccinations and growth checks.' },
  { name: 'Dr. Lina Hassan', email: 'lina@careslot.test', specialty: 'Dentistry', bio: 'Check-ups, cleanings and dental pain.' },
  { name: 'Dr. Peter Njoroge', email: 'peter@careslot.test', specialty: 'Dermatology', bio: 'Skin, hair and nail conditions.' },
  { name: 'Dr. Aisha Bello', email: 'aisha@careslot.test', specialty: 'Mental Health', bio: 'Counselling and stress support.' },
];

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);

  const specialtyIds = new Map<string, number>();
  for (const name of specialties) {
    const s = await prisma.specialty.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    specialtyIds.set(name, s.id);
  }

  await prisma.user.upsert({
    where: { email: 'admin@careslot.test' },
    update: {},
    create: { name: 'Clinic Admin', email: 'admin@careslot.test', password: hash, role: Role.ADMIN },
  });

  await prisma.user.upsert({
    where: { email: 'patient@careslot.test' },
    update: {},
    create: { name: 'Test Patient', email: 'patient@careslot.test', password: hash, role: Role.PATIENT },
  });

  for (const p of providers) {
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: { name: p.name, email: p.email, password: hash, role: Role.PROVIDER },
    });

    const provider = await prisma.provider.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        specialtyId: specialtyIds.get(p.specialty)!,
        bio: p.bio,
      },
    });

    // Monday to Friday, 09:00 to 17:00
    await prisma.availability.deleteMany({ where: { providerId: provider.id } });
    await prisma.availability.createMany({
      data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        providerId: provider.id,
        dayOfWeek,
        startTime: '09:00',
        endTime: '17:00',
      })),
    });
  }

  const [users, specs, provs] = await Promise.all([
    prisma.user.count(),
    prisma.specialty.count(),
    prisma.provider.count(),
  ]);
  console.log('Seed finished. Counts:', { users, specialties: specs, providers: provs });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());