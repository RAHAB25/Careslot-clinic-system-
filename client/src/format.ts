const TIME_ZONE =
  (import.meta.env.VITE_CLINIC_TIME_ZONE as string | undefined) ?? 'Africa/Nairobi'

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: TIME_ZONE,
  }).format(new Date(iso))
}

// Today's calendar date at the clinic, as YYYY-MM-DD
export function todayInClinic(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
}