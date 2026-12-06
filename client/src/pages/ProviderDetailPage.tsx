import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth/useAuth'
import { formatDateTime, formatTime, todayInClinic } from '../format'
import { useApi } from '../hooks/useApi'
import type { Provider, Slot, SlotsResponse } from '../types'

interface Message {
  type: 'success' | 'error'
  text: string
}

export default function ProviderDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [date, setDate] = useState(todayInClinic)
  const [selected, setSelected] = useState<Slot | null>(null)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)

  const provider = useApi<Provider>(id ? `/providers/${id}` : null)
  const slots = useApi<SlotsResponse>(id && date ? `/providers/${id}/slots?date=${date}` : null)

  function handleDateChange(value: string) {
    setDate(value)
    setSelected(null)
    setMessage(null)
  }

  function handleSelect(slot: Slot) {
    if (!user) {
      navigate('/login', { state: { from: location } })
      return
    }
    if (user.role !== 'PATIENT') {
      setMessage({ type: 'error', text: 'Only patient accounts can book appointments.' })
      return
    }
    setMessage(null)
    setSelected(slot)
  }

  async function handleBook(event: FormEvent) {
    event.preventDefault()
    if (!selected || !provider.data) return
    setSubmitting(true)
    setMessage(null)
    try {
      await apiFetch('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          providerId: provider.data.id,
          startTime: selected.startTime,
          reason: reason.trim() || undefined,
        }),
      })
      setMessage({
        type: 'success',
        text: `Booked for ${formatDateTime(selected.startTime)}. You can see it under My appointments.`,
      })
      setSelected(null)
      setReason('')
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Booking failed' })
      setSelected(null)
    } finally {
      setSubmitting(false)
      slots.reload() // show the slots as they are now
    }
  }

  if (provider.loading) return <main className="container"><p>Loading...</p></main>
  if (provider.error || !provider.data) {
    return (
      <main className="container">
        <p role="alert" className="form-error">
          {provider.error ?? 'Provider not found'}
        </p>
        <Link to="/">Back to all doctors</Link>
      </main>
    )
  }

  return (
    <main className="container">
      <Link to="/">← All doctors</Link>
      <h1>{provider.data.user.name}</h1>
      <span className="badge">{provider.data.specialty.name}</span>
      {provider.data.bio && <p>{provider.data.bio}</p>}
      <p className="muted">Appointments last {provider.data.slotMinutes} minutes.</p>

      <h2>Choose a time</h2>
      <label className="inline-label">
        Date
        <input
          type="date"
          value={date}
          min={todayInClinic()}
          onChange={(e) => handleDateChange(e.target.value)}
        />
      </label>

      {message && (
        <p role="alert" className={message.type === 'error' ? 'form-error' : 'form-success'}>
          {message.text}
        </p>
      )}

      {slots.loading && <p>Loading open times...</p>}
      {slots.error && (
        <p role="alert" className="form-error">
          {slots.error}
        </p>
      )}
      {!slots.loading && !slots.error && slots.data?.slots.length === 0 && (
        <p>No open times on this day. Try another date.</p>
      )}

      {!slots.loading && (
        <div className="slots">
          {slots.data?.slots.map((slot) => (
            <button
              key={slot.startTime}
              type="button"
              className={selected?.startTime === slot.startTime ? 'slot selected' : 'slot'}
              aria-pressed={selected?.startTime === slot.startTime}
              onClick={() => handleSelect(slot)}
            >
              {formatTime(slot.startTime)}
            </button>
          ))}
        </div>
      )}

      {selected && (
        <form onSubmit={handleBook} className="form booking-form">
          <p>
            Booking <strong>{formatDateTime(selected.startTime)}</strong> with{' '}
            {provider.data.user.name}
          </p>
          <label>
            Reason for visit (optional)
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              placeholder="e.g. routine check-up"
            />
          </label>
          <p className="muted">Please do not enter sensitive medical details.</p>
          <div className="row">
            <button className="btn" type="submit" disabled={submitting}>
              {submitting ? 'Booking...' : 'Confirm booking'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setSelected(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </main>
  )
}