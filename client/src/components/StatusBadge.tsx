import type { AppointmentStatus } from '../types'

const LABELS: Record<AppointmentStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
  NO_SHOW: 'No-show',
}

export default function StatusBadge({ status }: { status: AppointmentStatus }) {
  const className = `status status-${status.toLowerCase().replace('_', '-')}`
  return <span className={className}>{LABELS[status]}</span>
}