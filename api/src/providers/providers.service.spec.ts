import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { ProvidersService } from './providers.service';

describe('ProvidersService', () => {
  const prisma = {
    provider: { findUnique: jest.fn() },
    availability: { findMany: jest.fn(), deleteMany: jest.fn(), createMany: jest.fn() },
    appointment: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const config = { get: jest.fn() };

  let service: ProvidersService;

  beforeEach(() => {
    jest.resetAllMocks();
    config.get.mockReturnValue('+03:00');
    service = new ProvidersService(
      prisma as unknown as PrismaService,
      config as unknown as ConfigService,
    );
  });

  describe('getSlots', () => {
    it('rejects impossible dates', async () => {
      await expect(service.getSlots(1, '2026-13-45')).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.getSlots(1, '2026-02-30')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('does not offer slots that are already booked', async () => {
      prisma.provider.findUnique.mockResolvedValue({ id: 1, slotMinutes: 30 });
      prisma.availability.findMany.mockResolvedValue([{ startTime: '09:00', endTime: '10:00' }]);
      prisma.appointment.findMany.mockResolvedValue([
        { startTime: new Date('2099-12-08T06:00:00Z'), endTime: new Date('2099-12-08T06:30:00Z') },
      ]);

      const result = await service.getSlots(1, '2099-12-08');

      expect(result.slots.map((slot) => slot.startTime)).toEqual(['2099-12-08T06:30:00.000Z']);
    });
  });

  describe('setMyAvailability', () => {
    const win = (dayOfWeek: number, startTime: string, endTime: string) => ({
      dayOfWeek,
      startTime,
      endTime,
    });

    it('rejects an account without a provider profile', async () => {
      prisma.provider.findUnique.mockResolvedValue(null);
      await expect(service.setMyAvailability(5, { windows: [] })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('rejects an end time that is not after the start time', async () => {
      prisma.provider.findUnique.mockResolvedValue({ id: 1 });
      await expect(
        service.setMyAvailability(5, { windows: [win(1, '12:00', '09:00')] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects overlapping hours on the same day', async () => {
      prisma.provider.findUnique.mockResolvedValue({ id: 1 });
      await expect(
        service.setMyAvailability(5, { windows: [win(1, '09:00', '12:00'), win(1, '11:00', '13:00')] }),
      ).rejects.toThrow('Overlapping hours');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('replaces the whole schedule in one transaction', async () => {
      prisma.provider.findUnique.mockResolvedValue({ id: 1 });
      prisma.$transaction.mockResolvedValue([]);
      prisma.availability.findMany.mockResolvedValue([]);

      await service.setMyAvailability(5, {
        windows: [win(1, '09:00', '12:00'), win(1, '13:00', '17:00')],
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });
});