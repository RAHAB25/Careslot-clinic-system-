import { AppointmentStatus } from '@prisma/client';
import { canTransition } from './appointment-transitions';

const { PENDING, CONFIRMED, CANCELLED, COMPLETED, NO_SHOW } = AppointmentStatus;

describe('canTransition', () => {
  it('lets a pending appointment be confirmed or cancelled', () => {
    expect(canTransition(PENDING, CONFIRMED)).toBe(true);
    expect(canTransition(PENDING, CANCELLED)).toBe(true);
  });

  it('lets a confirmed appointment be completed, marked no-show or cancelled', () => {
    expect(canTransition(CONFIRMED, COMPLETED)).toBe(true);
    expect(canTransition(CONFIRMED, NO_SHOW)).toBe(true);
    expect(canTransition(CONFIRMED, CANCELLED)).toBe(true);
  });

  it('does not allow skipping confirmation', () => {
    expect(canTransition(PENDING, COMPLETED)).toBe(false);
    expect(canTransition(PENDING, NO_SHOW)).toBe(false);
  });

  it('treats finished appointments as final', () => {
    for (const from of [CANCELLED, COMPLETED, NO_SHOW]) {
      for (const to of Object.values(AppointmentStatus)) {
        expect(canTransition(from, to)).toBe(false);
      }
    }
  });
});