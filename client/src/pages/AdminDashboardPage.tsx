import { useState } from 'react'
import { BarChart, HorizontalBars } from '../components/Charts'
import { useApi } from '../hooks/useApi'
import type { Stats } from '../types'

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  NO_SHOW: 'No-show',
  CANCELLED: 'Cancelled',
}

export default function AdminDashboardPage() {
  const [days, setDays] = useState(30)
  const { data, loading, error } = useApi<Stats>(`/stats?days=${days}`)

  const labelEvery = days <= 14 ? 1 : days <= 30 ? 3 : 7

  return (
    <main className="container">
      <div className="row between">
        <div>
          <h1>Clinic dashboard</h1>
          <p className="muted">How appointments are going, and where capacity is being wasted.</p>
        </div>
        <label className="inline-label">
          Period
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </div>

      {loading && !data && <p>Loading...</p>}
      {error && <p role="alert" className="form-error">{error}</p>}

      {data && (
        <>
          <div className="stat-grid">
            <div className="card stat">
              <span className="stat-value">{data.total}</span>
              <span className="muted">Appointments</span>
            </div>
            <div className="card stat">
              <span className="stat-value">{data.byStatus.COMPLETED}</span>
              <span className="muted">Completed</span>
            </div>
            <div className="card stat">
              <span className="stat-value">
                {data.noShowRate === null ? '—' : `${Math.round(data.noShowRate * 100)}%`}
              </span>
              <span className="muted">No-show rate</span>
            </div>
            <div className="card stat">
              <span className="stat-value">{data.byStatus.CANCELLED}</span>
              <span className="muted">Cancelled</span>
            </div>
          </div>

          <section className="card">
            <h2>Appointments per day</h2>
            <BarChart
              ariaLabel="Appointments per day"
              labelEvery={labelEvery}
              data={data.perDay.map((d) => ({
                label: d.date.slice(8),
                value: d.count,
                title: `${d.date}: ${d.count}`,
              }))}
            />
            <p className="muted">Cancelled appointments are not counted. Labels show the day of the month.</p>
          </section>

          <div className="two-col">
            <section className="card">
              <h2>Busiest hours</h2>
              {data.byHour.length === 0 ? (
                <p className="muted">No data yet.</p>
              ) : (
                <BarChart
                  ariaLabel="Appointments by hour of day"
                  data={data.byHour.map((h) => ({ label: `${h.hour}:00`, value: h.count }))}
                />
              )}
            </section>

            <section className="card">
              <h2>By specialty</h2>
              {data.bySpecialty.length === 0 ? (
                <p className="muted">No data yet.</p>
              ) : (
                <HorizontalBars data={data.bySpecialty.map((s) => ({ label: s.name, value: s.count }))} />
              )}
            </section>
          </div>

          <section className="card">
            <h2>Outcomes</h2>
            <HorizontalBars
              data={Object.entries(data.byStatus).map(([status, count]) => ({
                label: STATUS_LABELS[status] ?? status,
                value: count,
              }))}
            />
            <p className="muted">
              No-show rate = no-shows ÷ (completed + no-shows). Tracking it shows how much
              clinic capacity goes unused, so staff can act on it.
            </p>
          </section>
        </>
      )}
    </main>
  )
}