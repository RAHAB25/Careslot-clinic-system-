import { AppointmentStatus } from '@prisma/client';
import { addDays, localDateOf, offsetToMinutes } from '../common/clinic-time';

export interface StatsAppointment {
  startTime: Date;
  status: AppointmentStatus;
  specialtyName: string;
}

export interface Stats {
  days: number;
  total: number;
  byStatus: Record<AppointmentStatus, number>;
  noShowRate: number | null; // no-shows / (completed + no-shows); null if none finished
  perDay: { date: string; count: number }[];
  bySpecialty: { name: string; count: number }[];
  byHour: { hour: number; count: number }[];
}

/**
 * Summarises appointments over the last `days` calendar days at the clinic.
 * Cancelled appointments count in the status totals but not in the activity
 * charts (per day, per specialty, per hour), because they did not take up time.
 */
export function buildStats(
  appointments: StatsAppointment[],
  days: number,
  offset: string,
  now: Date = new Date(),
): Stats {
  const today = localDateOf(now, offset);
  const dates = Array.from({ length: days }, (_, i) => addDays(today, i - (days - 1)));
  const inWindow = new Set(dates);
  const offsetMs = offsetToMinutes(offset) * 60_000;

  const byStatus: Record<AppointmentStatus, number> = {
    PENDING: 0,
    CONFIRMED: 0,
    CANCELLED: 0,
    COMPLETED: 0,
    NO_SHOW: 0,
  };
  const perDay = new Map(dates.map((date) => [date, 0]));
  const bySpecialty = new Map<string, number>();
  const byHour = new Map<number, number>();
  let total = 0;

  for (const appointment of appointments) {
    const date = localDateOf(appointment.startTime, offset);
    if (!inWindow.has(date)) continue;

    total++;
    byStatus[appointment.status]++;
    if (appointment.status === AppointmentStatus.CANCELLED) continue;

    perDay.set(date, (perDay.get(date) ?? 0) + 1);
    bySpecialty.set(
      appointment.specialtyName,
      (bySpecialty.get(appointment.specialtyName) ?? 0) + 1,
    );
    const hour = new Date(appointment.startTime.getTime() + offsetMs).getUTCHours();
    byHour.set(hour, (byHour.get(hour) ?? 0) + 1);
  }

  const finished = byStatus.COMPLETED + byStatus.NO_SHOW;

  return {
    days,
    total,
    byStatus,
    noShowRate: finished === 0 ? null : Math.round((byStatus.NO_SHOW / finished) * 100) / 100,
    perDay: dates.map((date) => ({ date, count: perDay.get(date) ?? 0 })),
    bySpecialty: [...bySpecialty.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    byHour: [...byHour.entries()]
      .map(([hour, count]) => ({ hour, count }))
      .sort((a, b) => a.hour - b.hour),
  };
}