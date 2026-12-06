import { addDays, localDateOf, offsetToMinutes } from './clinic-time';

describe('clinic-time', () => {
  it('converts offsets to minutes', () => {
    expect(offsetToMinutes('+03:00')).toBe(180);
    expect(offsetToMinutes('-05:30')).toBe(-330);

  });

  it('rejects a malformed offset', () => {
    expect(() => offsetToMinutes('3')).toThrow();
  });

  it('returns the clinic-local calendar date', () => {
    expect(localDateOf(new Date('2026-12-10T20:59:00Z'), '+03:00')).toBe('2026-12-10');
    expect(localDateOf(new Date('2026-12-10T21:00:00Z'), '+03:00')).toBe('2026-12-11');
    expect(localDateOf(new Date('2026-12-10T02:00:00Z'), '-05:00')).toBe('2026-12-09');
  });
  
    it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});