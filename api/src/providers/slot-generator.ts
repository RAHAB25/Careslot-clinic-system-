export interface AvailabilityWindow {
  startTime: string; // "09:00", clinic-local time
  endTime: string; // "17:00"
}

export interface BusyRange {
  startTime: Date;
  endTime: Date;
}

export interface Slot {
  startTime: string; // ISO timestamp (UTC)
  endTime: string;
}

const MS_PER_MINUTE = 60_000;

function toInstant(date: string, time: string, utcOffset: string): number {
  return new Date(`${date}T${time}:00${utcOffset}`).getTime();
}

/**
 * Returns the free slots for one calendar day.
 * A slot is free when it fits inside an availability window, has not
 * started yet, and does not overlap any busy range.
 */
export function generateSlots(
  date: string, // "YYYY-MM-DD"
  windows: AvailabilityWindow[],
  slotMinutes: number,
  busy: BusyRange[],
  utcOffset: string, // e.g. "+03:00"
  now: Date = new Date(),
): Slot[] {
  const slots: Slot[] = [];
  const step = slotMinutes * MS_PER_MINUTE;

  for (const window of windows) {
    const windowEnd = toInstant(date, window.endTime, utcOffset);
    let cursor = toInstant(date, window.startTime, utcOffset);

    while (cursor + step <= windowEnd) {
      const start = cursor;
      const end = cursor + step;

      const alreadyStarted = start < now.getTime();
      const overlapsBooking = busy.some(
        (b) => b.startTime.getTime() < end && b.endTime.getTime() > start,
      );

      if (!alreadyStarted && !overlapsBooking) {
        slots.push({
          startTime: new Date(start).toISOString(),
          endTime: new Date(end).toISOString(),
        });
      }
      cursor = end;
    }
  }
  return slots;
}