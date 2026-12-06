import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type { Server } from 'http';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { addDays, localDateOf } from '../src/common/clinic-time';
import { PrismaService } from '../src/prisma/prisma.service';

const OFFSET = '+03:00';
const PASSWORD = 'Password123';
const SLOT_MS = 30 * 60_000;

describe('CareSlot API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;

  // A day three days from now, at the clinic
  const date = addDays(localDateOf(new Date(), OFFSET), 3);
  const at = (time: string) => new Date(`${date}T${time}:00${OFFSET}`).toISOString();

  let providerOne: { id: number };
  let providerTwo: { id: number };
  let patientToken: string;
  let patient2Token: string;
  let providerOneToken: string;
  let providerTwoToken: string;
  let adminToken: string;
  let appointmentId: number;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function login(email: string): Promise<string> {
    const res = await request(server)
      .post('/auth/login')
      .send({ email, password: PASSWORD })
      .expect(201);
    return res.body.access_token as string;
  }

  async function createProvider(name: string, email: string, specialtyId: number, hash: string) {
    const user = await prisma.user.create({
      data: { name, email, password: hash, role: Role.PROVIDER },
    });
    // open every day, 09:00 to 17:00, so the tests work on any weekday
    return prisma.provider.create({
      data: {
        userId: user.id,
        specialtyId,
        availability: {
          create: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            startTime: '09:00',
            endTime: '17:00',
          })),
        },
      },
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    server = app.getHttpServer() as Server;
    prisma = app.get(PrismaService);

    // Start from an empty database
    await prisma.appointment.deleteMany();
    await prisma.availability.deleteMany();
    await prisma.provider.deleteMany();
    await prisma.specialty.deleteMany();
    await prisma.user.deleteMany();

    const hash = await bcrypt.hash(PASSWORD, 4);
    const specialty = await prisma.specialty.create({ data: { name: 'General Practice' } });
    providerOne = await createProvider('Dr. Test One', 'one@test.dev', specialty.id, hash);
    providerTwo = await createProvider('Dr. Test Two', 'two@test.dev', specialty.id, hash);
    await prisma.user.create({
      data: { name: 'Test Admin', email: 'admin@test.dev', password: hash, role: Role.ADMIN },
    });

    providerOneToken = await login('one@test.dev');
    providerTwoToken = await login('two@test.dev');
    adminToken = await login('admin@test.dev');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('auth', () => {
    it('registers a patient and ignores any attempt to choose a role', async () => {
      const res = await request(server)
        .post('/auth/register')
        .send({ name: 'Pat One', email: 'pat1@test.dev', password: PASSWORD, role: 'ADMIN' })
        .expect(201);

      expect(res.body.user.role).toBe('PATIENT');
      expect(res.body.access_token).toEqual(expect.any(String));
      patientToken = res.body.access_token;
    });

    it('registers a second patient', async () => {
      const res = await request(server)
        .post('/auth/register')
        .send({ name: 'Pat Two', email: 'pat2@test.dev', password: PASSWORD })
        .expect(201);
      patient2Token = res.body.access_token;
    });

    it('rejects a duplicate email', async () => {
      await request(server)
        .post('/auth/register')
        .send({ name: 'Pat One', email: 'pat1@test.dev', password: PASSWORD })
        .expect(409);
    });

    it('rejects an invalid email', async () => {
      await request(server)
        .post('/auth/register')
        .send({ name: 'X', email: 'not-an-email', password: PASSWORD })
        .expect(400);
    });

    it('rejects a wrong password', async () => {
      await request(server)
        .post('/auth/login')
        .send({ email: 'pat1@test.dev', password: 'wrong-password' })
        .expect(401);
    });
  });

  describe('providers and slots', () => {
    it('lists providers without exposing emails or password hashes', async () => {
      const res = await request(server).get('/providers').expect(200);

      expect(res.body).toHaveLength(2);
      expect(JSON.stringify(res.body)).not.toMatch(/password|@/);
    });

    it('lists specialties', async () => {
      const res = await request(server).get('/specialties').expect(200);
      expect(res.body).toHaveLength(1);
    });

    it('returns 16 half-hour slots for a working day', async () => {
      const res = await request(server)
        .get(`/providers/${providerOne.id}/slots?date=${date}`)
        .expect(200);
      expect(res.body.slots).toHaveLength(16);
    });

    it('rejects a bad or missing date', async () => {
      await request(server).get(`/providers/${providerOne.id}/slots?date=2026-13-45`).expect(400);
      await request(server).get(`/providers/${providerOne.id}/slots`).expect(400);
    });

    it('returns 404 for an unknown provider', async () => {
      await request(server).get('/providers/999999').expect(404);
    });
  });

  describe('booking', () => {
    const body = (startTime: string) => ({ providerId: 0, startTime });

    it('requires a login', async () => {
      await request(server)
        .post('/appointments')
        .send({ providerId: providerOne.id, startTime: at('09:00') })
        .expect(401);
    });

    it('does not let a provider book', async () => {
      await request(server)
        .post('/appointments')
        .set(auth(providerOneToken))
        .send({ providerId: providerOne.id, startTime: at('09:00') })
        .expect(403);
    });

    it('lets a patient book an open slot', async () => {
      const res = await request(server)
        .post('/appointments')
        .set(auth(patientToken))
        .send({ providerId: providerOne.id, startTime: at('09:00'), reason: 'Check-up' })
        .expect(201);

      expect(res.body.status).toBe('PENDING');
      expect(new Date(res.body.endTime).getTime()).toBe(new Date(at('09:00')).getTime() + SLOT_MS);
      appointmentId = res.body.id;
    });

    it('rejects a second booking of the same slot', async () => {
      await request(server)
        .post('/appointments')
        .set(auth(patient2Token))
        .send({ providerId: providerOne.id, startTime: at('09:00') })
        .expect(409);
    });

    it('rejects a time that is not on the slot grid', async () => {
      await request(server)
        .post('/appointments')
        .set(auth(patient2Token))
        .send({ providerId: providerOne.id, startTime: at('09:10') })
        .expect(409);
    });

    it('rejects a time in the past', async () => {
      await request(server)
        .post('/appointments')
        .set(auth(patientToken))
        .send({ ...body(new Date(Date.now() - 86_400_000).toISOString()), providerId: providerOne.id })
        .expect(400);
    });

    it('removes the booked slot from the open slots', async () => {
      const res = await request(server)
        .get(`/providers/${providerOne.id}/slots?date=${date}`)
        .expect(200);

      expect(res.body.slots).toHaveLength(15);
      expect(res.body.slots.map((s: { startTime: string }) => s.startTime)).not.toContain(at('09:00'));
    });

    it('lets only one of two simultaneous bookings win the same slot', async () => {
      const book = (token: string) =>
        request(server)
          .post('/appointments')
          .set(auth(token))
          .send({ providerId: providerOne.id, startTime: at('11:00') });

      const [first, second] = await Promise.all([book(patientToken), book(patient2Token)]);

      expect([first.status, second.status].sort()).toEqual([201, 409]);
    });
  });

  describe('roles and the status workflow', () => {
    it('keeps the full appointment list admin-only', async () => {
      await request(server).get('/appointments').set(auth(patientToken)).expect(403);
      const res = await request(server).get('/appointments').set(auth(adminToken)).expect(200);
      expect(res.body).toHaveLength(2);
    });

    it('shows a patient only their own appointments', async () => {
      const res = await request(server)
        .get('/appointments/mine')
        .set(auth(patientToken))
        .expect(200);
      expect(res.body.some((a: { id: number }) => a.id === appointmentId)).toBe(true);
    });

    it('does not let a patient change a status', async () => {
      await request(server)
        .patch(`/appointments/${appointmentId}/status`)
        .set(auth(patientToken))
        .send({ status: 'CONFIRMED' })
        .expect(403);
    });

    it("hides one provider's appointment from another provider", async () => {
      await request(server)
        .patch(`/appointments/${appointmentId}/status`)
        .set(auth(providerTwoToken))
        .send({ status: 'CONFIRMED' })
        .expect(404);
    });

    it('lets the provider confirm', async () => {
      const res = await request(server)
        .patch(`/appointments/${appointmentId}/status`)
        .set(auth(providerOneToken))
        .send({ status: 'CONFIRMED' })
        .expect(200);
      expect(res.body.status).toBe('CONFIRMED');
    });

    it('rejects an illegal status change', async () => {
      await request(server)
        .patch(`/appointments/${appointmentId}/status`)
        .set(auth(providerOneToken))
        .send({ status: 'PENDING' })
        .expect(400);
    });

    it('rejects completing an appointment that has not started', async () => {
      await request(server)
        .patch(`/appointments/${appointmentId}/status`)
        .set(auth(providerOneToken))
        .send({ status: 'COMPLETED' })
        .expect(400);
    });
  });

  describe('cancelling', () => {
    it("hides another patient's appointment", async () => {
      await request(server)
        .patch(`/appointments/${appointmentId}/cancel`)
        .set(auth(patient2Token))
        .expect(404);
    });

    it('lets the patient cancel, and frees the slot again', async () => {
      const res = await request(server)
        .patch(`/appointments/${appointmentId}/cancel`)
        .set(auth(patientToken))
        .expect(200);
      expect(res.body.status).toBe('CANCELLED');

      const slots = await request(server)
        .get(`/providers/${providerOne.id}/slots?date=${date}`)
        .expect(200);
      expect(slots.body.slots.map((s: { startTime: string }) => s.startTime)).toContain(at('09:00'));
    });

    it('does not cancel twice', async () => {
      await request(server)
        .patch(`/appointments/${appointmentId}/cancel`)
        .set(auth(patientToken))
        .expect(400);
    });
  });

  describe('provider availability', () => {
    const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay();

    it('is not editable by a patient', async () => {
      await request(server)
        .put('/providers/me/availability')
        .set(auth(patientToken))
        .send({ windows: [] })
        .expect(403);
    });

    it('rejects overlapping hours', async () => {
      await request(server)
        .put('/providers/me/availability')
        .set(auth(providerTwoToken))
        .send({
          windows: [
            { dayOfWeek, startTime: '09:00', endTime: '12:00' },
            { dayOfWeek, startTime: '11:00', endTime: '13:00' },
          ],
        })
        .expect(400);
    });

    it('replaces the weekly hours, and the open slots follow', async () => {
      await request(server)
        .put('/providers/me/availability')
        .set(auth(providerTwoToken))
        .send({ windows: [{ dayOfWeek, startTime: '10:00', endTime: '11:00' }] })
        .expect(200);

      const slots = await request(server)
        .get(`/providers/${providerTwo.id}/slots?date=${date}`)
        .expect(200);
      expect(slots.body.slots).toHaveLength(2);
    });
  });

  describe('stats', () => {
    it('is admin-only', async () => {
      await request(server).get('/stats').set(auth(patientToken)).expect(403);
      await request(server).get('/stats').expect(401);
    });

    it('returns the dashboard numbers', async () => {
      const res = await request(server).get('/stats?days=7').set(auth(adminToken)).expect(200);
      expect(res.body.perDay).toHaveLength(7);
      expect(typeof res.body.total).toBe('number');
    });

    it('rejects a period that is too short', async () => {
      await request(server).get('/stats?days=3').set(auth(adminToken)).expect(400);
    });
  });
});