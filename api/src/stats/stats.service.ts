import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, localDateOf } from '../common/clinic-time';
import { PrismaService } from '../prisma/prisma.service';
import { buildStats } from './stats';

@Injectable()
export class StatsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  async getStats(days: number) {
    const offset = this.config.get<string>('CLINIC_UTC_OFFSET') ?? '+03:00';
    const today = localDateOf(new Date(), offset);
    const from = new Date(`${addDays(today, -(days - 1))}T00:00:00${offset}`);
    const to = new Date(`${addDays(today, 1)}T00:00:00${offset}`);

    const rows = await this.prisma.appointment.findMany({
      where: { startTime: { gte: from, lt: to } },
      select: {
        startTime: true,
        status: true,
        provider: { select: { specialty: { select: { name: true } } } },
      },
    });

    return buildStats(
      rows.map((row) => ({
        startTime: row.startTime,
        status: row.status,
        specialtyName: row.provider.specialty.name,
      })),
      days,
      offset,
    );
  }
}
