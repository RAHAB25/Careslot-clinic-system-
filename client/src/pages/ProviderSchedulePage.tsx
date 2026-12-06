import { useState } from 'react'
import { buildQuery } from '../api'
import AppointmentActions from '../components/AppointmentActions'
import StatusBadge from '../components/StatusBadge'
import { formatTime, todayInClinic } from '../format'
import { useApi } from '../hooks/useApi'
import type { Appointment } from '../types'

export default function ProviderSchedulePage() {
  const [date, setDate] = useState(todayInClinic)
  const [actionError, setActionError] = useState<string | null>(null)
  const { data, loading, error, reload } = useApi<Appointment[]>(
    `/appointments/schedule${buildQuery({ date })}`,
  )

  function handleChanged() {
    setActionError(null)
    reload()
  }

  return (
    <main className="container narrow">
      <h1>My schedule</h1>

      <div className="row">
        <label className="inline-label">
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button className="btn btn-secondary align-end" onClick={() => setDate(todayInClinic())}>
          Today
        </button>
      </div>
      <p className="muted">Clear the date to see every appointment.</p>

      {loading && <p>Loading...</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      {actionError && <p role="alert" className="form-error">{actionError}</p>}
      {!loading && !error && data?.length === 0 && <p>No appointments for this selection.</p>}

      <ul className="appointments">
        {data?.map((appointment) => (
          <li key={appointment.id} className="card">
            <div className="row between">
              <strong>
                {formatTime(appointment.startTime)} – {formatTime(appointment.endTime)}
              </strong>
              <StatusBadge status={appointment.status} />
            </div>
            <p>{appointment.patient.name}</p>
            {appointment.reason && <p className="muted">Reason: {appointment.reason}</p>}
            <AppointmentActions
              appointment={appointment}
              onChanged={handleChanged}
              onError={setActionError}
            />
          </li>
        ))}
      </ul>
    </main>
  )
}