import { useState } from 'react'
import { apiFetch } from '../api'
import { useApi } from '../hooks/useApi'
import type { AvailabilityWindow } from '../types'

const DAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
]

interface Row {
  key: string
  dayOfWeek: number
  startTime: string
  endTime: string
}

function toRows(windows: AvailabilityWindow[]): Row[] {
  return windows.map((w) => ({
    key: crypto.randomUUID(),
    dayOfWeek: w.dayOfWeek,
    startTime: w.startTime,
    endTime: w.endTime,
  }))
}

function validate(rows: Row[]): string | null {
  for (const day of DAYS) {
    const list = rows
      .filter((r) => r.dayOfWeek === day.value)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
    for (const row of list) {
      if (!row.startTime || !row.endTime) return `${day.label}: fill in both times`
      if (row.endTime <= row.startTime) return `${day.label}: end time must be after start time`
    }
    for (let i = 1; i < list.length; i++) {
      if (list[i].startTime < list[i - 1].endTime) return `${day.label}: hours overlap`
    }
  }
  return null
}

function Editor({ initial }: { initial: AvailabilityWindow[] }) {
  const [rows, setRows] = useState<Row[]>(() => toRows(initial))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  function update(key: string, patch: Partial<Row>) {
    setRows((previous) => previous.map((r) => (r.key === key ? { ...r, ...patch } : r)))
    setSaved(false)
  }

  function add(dayOfWeek: number) {
    setRows((previous) => [
      ...previous,
      { key: crypto.randomUUID(), dayOfWeek, startTime: '09:00', endTime: '17:00' },
    ])
    setSaved(false)
  }

  function remove(key: string) {
    setRows((previous) => previous.filter((r) => r.key !== key))
    setSaved(false)
  }

  async function save() {
    const problem = validate(rows)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    setSaving(true)
    try {
      const response = await apiFetch<AvailabilityWindow[]>('/providers/me/availability', {
        method: 'PUT',
        body: JSON.stringify({
          windows: rows.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
        }),
      })
      setRows(toRows(response))
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your hours')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {DAYS.map((day) => {
        const dayRows = rows.filter((r) => r.dayOfWeek === day.value)
        return (
          <section key={day.value} className="day-block">
            <div className="row between">
              <h3>{day.label}</h3>
              <button className="btn btn-secondary" onClick={() => add(day.value)}>
                Add hours
              </button>
            </div>
            {dayRows.length === 0 && <p className="muted">Not working</p>}
            {dayRows.map((row) => (
              <div key={row.key} className="row hours-row">
                <input
                  type="time"
                  value={row.startTime}
                  aria-label={`${day.label} start time`}
                  onChange={(e) => update(row.key, { startTime: e.target.value })}
                />
                <span>to</span>
                <input
                  type="time"
                  value={row.endTime}
                  aria-label={`${day.label} end time`}
                  onChange={(e) => update(row.key, { endTime: e.target.value })}
                />
                <button className="btn btn-danger" onClick={() => remove(row.key)}>
                  Remove
                </button>
              </div>
            ))}
          </section>
        )
      })}

      {error && <p role="alert" className="form-error">{error}</p>}
      {saved && <p className="form-success">Your hours have been saved.</p>}
      <button className="btn" onClick={save} disabled={saving}>
        {saving ? 'Saving...' : 'Save weekly hours'}
      </button>
    </>
  )
}

export default function AvailabilityPage() {
  const { data, loading, error } = useApi<AvailabilityWindow[]>('/providers/me/availability')

  return (
    <main className="container narrow">
      <h1>My weekly hours</h1>
      <p className="muted">
        Patients can only book inside these hours. Times are in the clinic's time zone.
      </p>
      {loading && <p>Loading...</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      {data && <Editor initial={data} />}
    </main>
  )
}