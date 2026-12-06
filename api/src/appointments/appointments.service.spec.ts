import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppointmentStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProvidersService } from '../providers/providers.service';
import { AppointmentsService } from './appointments.service';

const HOUR = 60 * 60 * 1000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR);

describe('AppointmentsService', () => {
  const tx = { appointment: { findFirst: jest.fn(), create: jest.fn() } };
  const prisma = {
    provider: { findUnique: jest.fn() },
    appointment: { findUnique: jest.fn(), update: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const providers = { getSlots: jest.fn() };
  const config = { get: jest.fn() };

  let service: AppointmentsService;

  beforeEach(() => {
    jest.resetAllMocks();
    config.get.mockReturnValue('+03:00');
    prisma.$transaction.mockImplementation(
      async (callback: (client: typeof tx) => unknown) => callback(tx),
    );
    service = new AppointmentsService(
      prisma as unknown as PrismaService,
      providers as unknown as ProvidersService,
      config as unknown as ConfigService,
    );
  });

  describe('create', () => {
    const start = inHours(48);
    const dto = { providerId: 1, startTime: start.toISOString(), reason: 'Check-up' };

    function openSlot() {
      prisma.provider.findUnique.mockResolvedValue({ id: 1, slotMinutes: 30 });
      providers.getSlots.mockResolvedValue({
        slots: [
          {
            startTime: start.toISOString(),
            endTime: new Date(start.getTime() + 30 * 60_000).toISOString(),
          },
        ],
      });
    }

    it('books an open slot and derives the end time from the slot length', async () => {
      openSlot();
      tx.appointment.findFirst.mockResolvedValue(null);
      tx.appointment.create.mockResolvedValue({ id: 10 });

      await expect(service.create(7, dto)).resolves.toEqual({ id: 10 });

      expect(tx.appointment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            patientId: 7,
            providerId: 1,
            startTime: start,
            endTime: new Date(start.getTime() + 30 * 60_000),
            reason: 'Check-up',
          },
        }),
      );
    });

    it('rejects a time in the past', async () => {
      await expect(
        service.create(7, { providerId: 1, startTime: inHours(-1).toISOString() }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.provider.findUnique).not.toHaveBeenCalled();
    });

    it('rejects an unknown provider', async () => {
      prisma.provider.findUnique.mockResolvedValue(null);
      await expect(service.create(7, dto)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a time that is not an open slot', async () => {
      prisma.provider.findUnique.mockResolvedValue({ id: 1, slotMinutes: 30 });
      providers.getSlots.mockResolvedValue({ slots: [] });

      await expect(service.create(7, dto)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects when the provider was booked inside the transaction', async () => {
      openSlot();
      tx.appointment.findFirst.mockResolvedValueOnce({ id: 99 });

      await expect(service.create(7, dto)).rejects.toThrow('That slot was just taken');
      expect(tx.appointment.create).not.toHaveBeenCalled();
    });

    it('rejects a patient who already has an appointment at that time', async () => {
      openSlot();
      tx.appointment.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 98 });

      await expect(service.create(7, dto)).rejects.toThrow(
        'You already have an appointment at that time',
      );
      expect(tx.appointment.create).not.toHaveBeenCalled();
    });

    it('turns a database serialization failure into a conflict', async () => {
      openSlot();
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('write conflict', {
          code: 'P2034',
          clientVersion: 'test',
        }),
      );

      await expect(service.create(7, dto)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('cancel', () => {
    const patient = { userId: 7, role: Role.PATIENT };
    const upcoming = {
      id: 1,
      patientId: 7,
      status: AppointmentStatus.PENDING,
      startTime: inHours(24),
    };

    it('lets a patient cancel their own upcoming appointment', async () => {
      prisma.appointment.findUnique.mockResolvedValue(upcoming);
      prisma.appointment.update.mockResolvedValue({ ...upcoming, status: AppointmentStatus.CANCELLED });

      await service.cancel(1, patient);

      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 1 }, data: { status: AppointmentStatus.CANCELLED } }),
      );
    });

    it("hides another patient's appointment", async () => {
      prisma.appointment.findUnique.mockResolvedValue({ ...upcoming, patientId: 8 });

      await expect(service.cancel(1, patient)).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.appointment.update).not.toHaveBeenCalled();
    });

    it("lets an admin cancel anyone's appointment", async () => {
      prisma.appointment.findUnique.mockResolvedValue({ ...upcoming, patientId: 8 });
      prisma.appointment.update.mockResolvedValue({});

      await service.cancel(1, { userId: 99, role: Role.ADMIN });

      expect(prisma.appointment.update).toHaveBeenCalledTimes(1);
    });

    it('reports a missing appointment', async () => {
      prisma.appointment.findUnique.mockResolvedValue(null);
      await expect(service.cancel(1, patient)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses to cancel a finished appointment', async () => {
      prisma.appointment.findUnique.mockResolvedValue({
        ...upcoming,
        status: AppointmentStatus.COMPLETED,
      });
      await expect(service.cancel(1, patient)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses to cancel an appointment that already started', async () => {
      prisma.appointment.findUnique.mockResolvedValue({
        ...upcoming,
        status: AppointmentStatus.CONFIRMED,
        startTime: inHours(-1),
      });
      await expect(service.cancel(1, patient)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('updateStatus', () => {
    const provider = { userId: 5, role: Role.PROVIDER };
    const pending = {
      id: 1,
      status: AppointmentStatus.PENDING,
      startTime: inHours(24),
      provider: { userId: 5 },
    };

    it('lets a provider confirm their own appointment', async () => {
      prisma.appointment.findUnique.mockResolvedValue(pending);
      prisma.appointment.update.mockResolvedValue({});

      await service.updateStatus(1, { status: AppointmentStatus.CONFIRMED }, provider);

      expect(prisma.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: AppointmentStatus.CONFIRMED } }),
      );
    });

    it("hides another provider's appointment", async () => {
      prisma.appointment.findUnique.mockResolvedValue(pending);

      await expect(
        service.updateStatus(1, { status: AppointmentStatus.CONFIRMED }, { userId: 6, role: Role.PROVIDER }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lets an admin manage any appointment', async () => {
      prisma.appointment.findUnique.mockResolvedValue(pending);
      prisma.appointment.update.mockResolvedValue({});

      await service.updateStatus(1, { status: AppointmentStatus.CONFIRMED }, { userId: 99, role: Role.ADMIN });

      expect(prisma.appointment.update).toHaveBeenCalledTimes(1);
    });

    it('rejects an illegal transition', async () => {
      prisma.appointment.findUnique.mockResolvedValue(pending);

      await expect(
        service.updateStatus(1, { status: AppointmentStatus.COMPLETED }, provider),
      ).rejects.toThrow('Cannot change an appointment from PENDING to COMPLETED');
    });

    it('refuses to complete an appointment before it starts', async () => {
      prisma.appointment.findUnique.mockResolvedValue({
        ...pending,
        status: AppointmentStatus.CONFIRMED,
      });

      await expect(
        service.updateStatus(1, { status: AppointmentStatus.COMPLETED }, provider),
      ).rejects.toThrow('after it starts');
    });

    it('completes an appointment that has started', async () => {
      prisma.appointment.findUnique.mockResolvedValue({
        ...pending,
        status: AppointmentStatus.CONFIRMED,
        startTime: inHours(-1),
      });
      prisma.appointment.update.mockResolvedValue({});

      await service.updateStatus(1, { status: AppointmentStatus.COMPLETED }, provider);

      expect(prisma.appointment.update).toHaveBeenCalledTimes(1);
    });
  });
});