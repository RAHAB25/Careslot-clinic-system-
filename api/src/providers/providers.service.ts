import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppointmentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { generateSlots } from './slot-generator';

// Only expose what the public needs. Never return the whole user (it has the password hash).
const providerSelect = {
  id: true,
  bio: true,
  slotMinutes: true,
  specialty: true,
  user: { select: { id: true, name: true } },
} satisfies Prisma.ProviderSelect;

@Injectable()
export class ProvidersService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  findAll(specialtyId?: number, search?: string) {
    return this.prisma.provider.findMany({
      where: {
        ...(specialtyId ? { specialtyId } : {}),
        ...(search
          ? { user: { name: { contains: search, mode: 'insensitive' as const } } }
          : {}),
      },
      select: providerSelect,
      orderBy: { user: { name: 'asc' } },
    });
  }

  async findOne(id: number) {
    const provider = await this.prisma.provider.findUnique({
      where: { id },
      select: providerSelect,
    });
    if (!provider) throw new NotFoundException(`Provider ${id} not found`);
    return provider;
  }

  async getSlots(providerId: number, date: string) {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      throw new BadRequestException('Invalid date');
    }

    const provider = await this.prisma.provider.findUnique({ where: { id: providerId } });
    if (!provider) throw new NotFoundException(`Provider ${providerId} not found`);

    const offset = this.config.get<string>('CLINIC_UTC_OFFSET') ?? '+03:00';
    const dayOfWeek = parsed.getUTCDay(); // the weekday of a calendar date does not depend on time zone

    const windows = await this.prisma.availability.findMany({
      where: { providerId, dayOfWeek },
      orderBy: { startTime: 'asc' },
    });

    const dayStart = new Date(`${date}T00:00:00${offset}`);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    // Cancelled and no-show appointments do not block a slot
    const busy = await this.prisma.appointment.findMany({
      where: {
        providerId,
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
        startTime: { lt: dayEnd },
        endTime: { gt: dayStart },
      },
      select: { startTime: true, endTime: true },
    });

    return {
      date,
      providerId,
      slotMinutes: provider.slotMinutes,
      slots: generateSlots(date, windows, provider.slotMinutes, busy, offset),
    };
  }

  private async providerForUser(userId: number) {
    const provider = await this.prisma.provider.findUnique({ where: { userId } });
    if (!provider) throw new ForbiddenException('This account has no provider profile');
    return provider;
  }

  async getMyAvailability(userId: number) {
    const provider = await this.providerForUser(userId);
    return this.prisma.availability.findMany({
      where: { providerId: provider.id },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async setMyAvailability(userId: number, dto: UpdateAvailabilityDto) {
    const provider = await this.providerForUser(userId);

    const byDay = new Map<number, { startTime: string; endTime: string }[]>();
    for (const w of dto.windows) {
      if (w.endTime <= w.startTime) {
        throw new BadRequestException(`End time must be after start time (day ${w.dayOfWeek})`);
      }
      byDay.set(w.dayOfWeek, [...(byDay.get(w.dayOfWeek) ?? []), w]);
    }
    for (const [day, list] of byDay) {
      const sorted = [...list].sort((a, b) => a.startTime.localeCompare(b.startTime));
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].startTime < sorted[i - 1].endTime) {
          throw new BadRequestException(`Overlapping hours on day ${day}`);
        }
      }
    }

    // Replace the whole weekly schedule in one transaction
    await this.prisma.$transaction([
      this.prisma.availability.deleteMany({ where: { providerId: provider.id } }),
      this.prisma.availability.createMany({
        data: dto.windows.map((w) => ({ ...w, providerId: provider.id })),
      }),
    ]);

    return this.getMyAvailability(userId);
  }
}