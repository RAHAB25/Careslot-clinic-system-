import { generateSlots } from './slot-generator';

describe('generateSlots', () => {
  const date = '2026-12-10';
  const offset = '+03:00';
  const longAgo = new Date('2026-01-01T00:00:00Z');
  const window = [{ startTime: '09:00', endTime: '10:00' }];
  const starts = (slots: { startTime: string }[]) => slots.map((s) => s.startTime);

  it('splits an availability window into slots of the given length', () => {
    expect(starts(generateSlots(date, window, 30, [], offset, longAgo))).toEqual([
      '2026-12-10T06:00:00.000Z',
      '2026-12-10T06:30:00.000Z',
    ]);
  });

  it('removes a slot that is already booked', () => {
    const busy = [
      { startTime: new Date('2026-12-10T06:30:00Z'), endTime: new Date('2026-12-10T07:00:00Z') },
    ];
    expect(starts(generateSlots(date, window, 30, busy, offset, longAgo))).toEqual([
      '2026-12-10T06:00:00.000Z',
    ]);
  });

  it('removes every slot touched by a partially overlapping booking', () => {
    const busy = [
      { startTime: new Date('2026-12-10T06:15:00Z'), endTime: new Date('2026-12-10T06:45:00Z') },
    ];
    expect(generateSlots(date, window, 30, busy, offset, longAgo)).toEqual([]);
  });

  it('does not offer slots that have already started', () => {
    const now = new Date('2026-12-10T06:10:00Z');
    expect(starts(generateSlots(date, window, 30, [], offset, now))).toEqual([
      '2026-12-10T06:30:00.000Z',
    ]);
  });

  it('ignores leftover time shorter than one slot', () => {
    const shortWindow = [{ startTime: '09:00', endTime: '09:45' }];
    expect(starts(generateSlots(date, shortWindow, 30, [], offset, longAgo))).toEqual([
      '2026-12-10T06:00:00.000Z',
    ]);
  });

  it('returns no slots when the provider has no hours that day', () => {
    expect(generateSlots(date, [], 30, [], offset, longAgo)).toEqual([]);
  });
});