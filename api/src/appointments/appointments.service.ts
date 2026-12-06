import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppointmentStatus, Prisma, Role } from '@prisma/client';
import { AuthUser } from '../auth/auth-user.interface';
import { localDateOf } from '../common/clinic-time';
import { PrismaService } from '../prisma/prisma.service';
import { ProvidersService } from '../providers/providers.service';
import { canTransition } from './appointment-transitions';
import { AppointmentsQueryDto } from './dto/appointments-query.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto';

// Pending and confirmed appointments hold their time slot
const ACTIVE = [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED];

// Names only: never expose emails or password hashes
const appointmentInclude = {
  provider: {
    select: {
      id: true,
      specialty: true,
      user: { select: { id: true, name: true } },
    },
  },
  patient: { select: { id: true, name: true } },
} satisfies Prisma.AppointmentInclude;

@Injectable()
export class AppointmentsService {
  constructor(
    private prisma: PrismaService,
    private providers: ProvidersService,
    private config: ConfigService,
  ) {}

  private get offset(): string {
    return this.config.get<string>('CLINIC_UTC_OFFSET') ?? '+03:00';
  }

  async create(patientId: number, dto: CreateAppointmentDto) {
    const start = new Date(dto.startTime);
    if (start.getTime() <= Date.now()) {
      throw new BadRequestException('You cannot book a time in the past');
    }

    const provider = await this.prisma.provider.findUnique({
      where: { id: dto.providerId },
    });
    if (!provider) throw new NotFoundException(`Provider ${dto.providerId} not found`);

    // The requested time must be one of the provider's open slots
    const date = localDateOf(start, this.offset);
    const { slots } = await this.providers.getSlots(provider.id, date);
    const isOpen = slots.some((s) => new Date(s.startTime).getTime() === start.getTime());
    if (!isOpen) {
      throw new ConflictException(
        'That time is not available (already booked, or outside the provider\'s hours)',
      );
    }

    const end = new Date(start.getTime() + provider.slotMinutes * 60_000);

    try {
      // Serializable: if two patients grab the same slot at the same instant,
      // the database lets only one transaction succeed.
      return await this.prisma.$transaction(
        async (tx) => {
          const providerBusy = await tx.appointment.findFirst({
            where: {
              providerId: provider.id,
              status: { in: ACTIVE },
              startTime: { lt: end },
              endTime: { gt: start },
            },
          });
          if (providerBusy) throw new ConflictException('That slot was just taken');

          const patientBusy = await tx.appointment.findFirst({
            where: {
              patientId,
              status: { in: ACTIVE },
              startTime: { lt: end },
              endTime: { gt: start },
            },
          });
          if (patientBusy) {
            throw new ConflictException('You already have an appointment at that time');
          }

          return tx.appointment.create({
            data: {
              patientId,
              providerId: provider.id,
              startTime: start,
              endTime: end,
              reason: dto.reason?.trim() || undefined,
            },
            include: appointmentInclude,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034') {
        throw new ConflictException('That slot was just taken, please pick another');
      }
      throw e;
    }
  }

  findMine(patientId: number, query: AppointmentsQueryDto) {
    return this.prisma.appointment.findMany({
      where: { ...this.buildWhere(query), patientId },
      include: appointmentInclude,
      orderBy: { startTime: 'desc' },
    });
  }

  async findSchedule(userId: number, query: AppointmentsQueryDto) {
    const provider = await this.prisma.provider.findUnique({ where: { userId } });
    if (!provider) throw new ForbiddenException('This account has no provider profile');

    return this.prisma.appointment.findMany({
      where: { ...this.buildWhere(query), providerId: provider.id },
      include: appointmentInclude,
      orderBy: { startTime: 'asc' },
    });
  }

  findAll(query: AppointmentsQueryDto) {
    return this.prisma.appointment.findMany({
      where: this.buildWhere(query),
      include: appointmentInclude,
      orderBy: { startTime: 'desc' },
    });
  }

  async cancel(id: number, user: AuthUser) {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });

    // A patient asking about someone else's appointment just gets "not found"
    if (!appointment || (user.role === Role.PATIENT && appointment.patientId !== user.userId)) {
      throw new NotFoundException(`Appointment ${id} not found`);
    }
    if (!canTransition(appointment.status, AppointmentStatus.CANCELLED)) {
      throw new BadRequestException(
        `A ${appointment.status.toLowerCase()} appointment cannot be cancelled`,
      );
    }
    if (appointment.startTime.getTime() <= Date.now()) {
      throw new BadRequestException('Past appointments cannot be cancelled');
    }

    return this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.CANCELLED },
      include: appointmentInclude,
    });
  }

  async updateStatus(id: number, dto: UpdateAppointmentStatusDto, user: AuthUser) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: { provider: true },
    });

    // A provider can only manage their own appointments; admins can manage all
    if (
      !appointment ||
      (user.role === Role.PROVIDER && appointment.provider.userId !== user.userId)
    ) {
      throw new NotFoundException(`Appointment ${id} not found`);
    }
    if (!canTransition(appointment.status, dto.status)) {
      throw new BadRequestException(
        `Cannot change an appointment from ${appointment.status} to ${dto.status}`,
      );
    }

        const finishing =
      dto.status === AppointmentStatus.COMPLETED || dto.status === AppointmentStatus.NO_SHOW;
    if (finishing && appointment.startTime.getTime() > Date.now()) {
      throw new BadRequestException(
        'An appointment can only be marked completed or no-show after it starts',
      );
    }

    return this.prisma.appointment.update({
      where: { id },
      data: { status: dto.status },
      include: appointmentInclude,
    });
  }

  private buildWhere(query: AppointmentsQueryDto): Prisma.AppointmentWhereInput {
    const where: Prisma.AppointmentWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.providerId) where.providerId = query.providerId;
    if (query.date) {
      const dayStart = new Date(`${query.date}T00:00:00${this.offset}`);
      if (Number.isNaN(dayStart.getTime())) throw new BadRequestException('Invalid date');
      where.startTime = {
        gte: dayStart,
        lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000),
      };
    }
    return where;
  }
}