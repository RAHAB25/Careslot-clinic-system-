import { useState } from 'react'
import { buildQuery } from '../api'
import AppointmentActions from '../components/AppointmentActions'
import StatusBadge from '../components/StatusBadge'
import { formatDateTime } from '../format'
import { useApi } from '../hooks/useApi'
import type { Appointment, AppointmentStatus, Provider } from '../types'

const STATUSES: AppointmentStatus[] = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW', 'CANCELLED']

export default function AdminAppointmentsPage() {
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [providerId, setProviderId] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  const providers = useApi<Provider[]>('/providers')
  const { data, loading, error, reload } = useApi<Appointment[]>(
    `/appointments${buildQuery({ date, status, providerId })}`,
  )

  function handleChanged() {
    setActionError(null)
    reload()
  }

  return (
    <main className="container">
      <h1>All appointments</h1>

      <div className="controls">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Filter by date" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace('_', ' ').toLowerCase()}</option>
          ))}
        </select>
        <select value={providerId} onChange={(e) => setProviderId(e.target.value)} aria-label="Filter by provider">
          <option value="">Any provider</option>
          {providers.data?.map((p) => (
            <option key={p.id} value={p.id}>{p.user.name}</option>
          ))}
        </select>
      </div>

      {loading && <p>Loading...</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      {actionError && <p role="alert" className="form-error">{actionError}</p>}
      {!loading && !error && data?.length === 0 && <p>No appointments match these filters.</p>}

      {data && data.length > 0 && (
        <>
          <p className="muted">{data.length} appointments</p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Patient</th>
                  <th>Provider</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a.id}>
                    <td>{formatDateTime(a.startTime)}</td>
                    <td>{a.patient.name}</td>
                    <td>
                      {a.provider.user.name}
                      <div className="muted">{a.provider.specialty.name}</div>
                    </td>
                    <td><StatusBadge status={a.status} /></td>
                    <td>
                      <AppointmentActions appointment={a} onChanged={handleChanged} onError={setActionError} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  )
}