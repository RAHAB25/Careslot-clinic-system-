import { AppointmentStatus } from '@prisma/client';

const { PENDING, CONFIRMED, CANCELLED, COMPLETED, NO_SHOW } = AppointmentStatus;

const ALLOWED: Record<AppointmentStatus, AppointmentStatus[]> = {
  [PENDING]: [CONFIRMED, CANCELLED],
  [CONFIRMED]: [COMPLETED, NO_SHOW, CANCELLED],
  [CANCELLED]: [],
  [COMPLETED]: [],
  [NO_SHOW]: [],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return ALLOWED[from].includes(to);
}