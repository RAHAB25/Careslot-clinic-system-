import { AppointmentStatus } from '@prisma/client';
import { buildStats, StatsAppointment } from './stats';

const { COMPLETED, NO_SHOW, CANCELLED, PENDING } = AppointmentStatus;

function appt(iso: string, status: AppointmentStatus, specialtyName: string): StatsAppointment {
  return { startTime: new Date(iso), status, specialtyName };
}

describe('buildStats', () => {
  const now = new Date('2026-12-10T09:00:00Z');
  const offset = '+03:00';

  const sample = [
    appt('2026-12-10T06:00:00Z', COMPLETED, 'General Practice'), // 09:00 on the 10th
    appt('2026-12-10T07:00:00Z', NO_SHOW, 'Dentistry'), // 10:00 on the 10th
    appt('2026-12-09T06:00:00Z', CANCELLED, 'Dentistry'),
    appt('2026-12-09T08:00:00Z', COMPLETED, 'General Practice'), // 11:00 on the 9th
    appt('2026-12-01T06:00:00Z', COMPLETED, 'General Practice'), // outside the window
  ];

  it('counts appointments by status inside the window only', () => {
    const stats = buildStats(sample, 3, offset, now);
    expect(stats.total).toBe(4);
    expect(stats.byStatus).toEqual({
      PENDING: 0,
      CONFIRMED: 0,
      CANCELLED: 1,
      COMPLETED: 2,
      NO_SHOW: 1,
    });
  });

  it('calculates the no-show rate from finished appointments', () => {
    expect(buildStats(sample, 3, offset, now).noShowRate).toBe(0.33);
  });

  it('returns a null no-show rate when nothing has finished', () => {
    const stats = buildStats([appt('2026-12-10T06:00:00Z', PENDING, 'Dentistry')], 3, offset, now);
    expect(stats.noShowRate).toBeNull();
  });

  it('lists every day in the window and leaves out cancelled appointments', () => {
    expect(buildStats(sample, 3, offset, now).perDay).toEqual([
      { date: '2026-12-08', count: 0 },
      { date: '2026-12-09', count: 1 },
      { date: '2026-12-10', count: 2 },
    ]);
  });

  it('groups by specialty, busiest first', () => {
    expect(buildStats(sample, 3, offset, now).bySpecialty).toEqual([
      { name: 'General Practice', count: 2 },
      { name: 'Dentistry', count: 1 },
    ]);
  });

  it('reports hours in the clinic time zone', () => {
    expect(buildStats(sample, 3, offset, now).byHour).toEqual([
      { hour: 9, count: 1 },
      { hour: 10, count: 1 },
      { hour: 11, count: 1 },
    ]);
  });

  it('handles an empty list', () => {
    const stats = buildStats([], 7, offset, now);
    expect(stats.total).toBe(0);
    expect(stats.perDay).toHaveLength(7);
    expect(stats.bySpecialty).toEqual([]);
  });
});