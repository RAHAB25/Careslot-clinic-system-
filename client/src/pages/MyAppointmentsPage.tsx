import { useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api'
import StatusBadge from '../components/StatusBadge'
import { formatDateTime } from '../format'
import { useApi } from '../hooks/useApi'
import type { Appointment } from '../types'

export default function MyAppointmentsPage() {
  const { data, loading, error, reload } = useApi<Appointment[]>('/appointments/mine')
  const [actionError, setActionError] = useState<string | null>(null)

  async function handleCancel(id: number) {
    if (!window.confirm('Cancel this appointment?')) return
    setActionError(null)
    try {
      await apiFetch(`/appointments/${id}/cancel`, { method: 'PATCH' })
      reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not cancel')
    }
  }

  function canCancel(appointment: Appointment): boolean {
    return (
      (appointment.status === 'PENDING' || appointment.status === 'CONFIRMED') &&
      new Date(appointment.startTime).getTime() > Date.now()
    )
  }

  return (
    <main className="container narrow">
      <h1>My appointments</h1>

      {loading && <p>Loading...</p>}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {actionError && (
        <p role="alert" className="form-error">
          {actionError}
        </p>
      )}
      {!loading && !error && data?.length === 0 && (
        <p>
          You have no appointments yet. <Link to="/">Find a doctor</Link>
        </p>
      )}

      <ul className="appointments">
        {data?.map((appointment) => (
          <li key={appointment.id} className="card">
            <div className="row between">
              <strong>{formatDateTime(appointment.startTime)}</strong>
              <StatusBadge status={appointment.status} />
            </div>
            <p>
              {appointment.provider.user.name} ·{' '}
              <span className="muted">{appointment.provider.specialty.name}</span>
            </p>
            {appointment.reason && <p className="muted">Reason: {appointment.reason}</p>}
            {canCancel(appointment) && (
              <button className="btn btn-danger" onClick={() => handleCancel(appointment.id)}>
                Cancel appointment
              </button>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}