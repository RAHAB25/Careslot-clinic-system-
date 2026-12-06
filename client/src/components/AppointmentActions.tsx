import { useState } from 'react'
import { apiFetch } from '../api'
import type { Appointment, AppointmentStatus } from '../types'

interface Props {
  appointment: Appointment
  onChanged: () => void
  onError: (message: string) => void
}

export default function AppointmentActions({ appointment, onChanged, onError }: Props) {
  const [busy, setBusy] = useState(false)
  const started = new Date(appointment.startTime).getTime() <= Date.now()
  const { status } = appointment

  async function change(next: AppointmentStatus, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(true)
    try {
      await apiFetch(`/appointments/${appointment.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      })
      onChanged()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not update the appointment')
    } finally {
      setBusy(false)
    }
  }

  const canCancel = status === 'PENDING' || (status === 'CONFIRMED' && !started)

  return (
    <div className="row">
      {status === 'PENDING' && (
        <button className="btn" disabled={busy} onClick={() => change('CONFIRMED')}>
          Confirm
        </button>
      )}
      {status === 'CONFIRMED' && started && (
        <>
          <button className="btn" disabled={busy} onClick={() => change('COMPLETED')}>
            Complete
          </button>
          <button className="btn btn-secondary" disabled={busy} onClick={() => change('NO_SHOW')}>
            No-show
          </button>
        </>
      )}
      {canCancel && (
        <button
          className="btn btn-danger"
          disabled={busy}
          onClick={() => change('CANCELLED', 'Cancel this appointment?')}
        >
          Cancel
        </button>
      )}
    </div>
  )
}