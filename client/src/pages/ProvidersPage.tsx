import { useState } from 'react'
import { Link } from 'react-router-dom'
import { buildQuery } from '../api'
import { useApi } from '../hooks/useApi'
import { useDebounce } from '../hooks/useDebounce'
import type { Provider, Specialty } from '../types'

export default function ProvidersPage() {
  const [specialtyId, setSpecialtyId] = useState('')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search)

  const specialties = useApi<Specialty[]>('/specialties')
  const providers = useApi<Provider[]>(
    `/providers${buildQuery({ specialtyId, search: debouncedSearch.trim() })}`,
  )

  return (
    <main className="container">
      <h1>Find a doctor</h1>
      <p className="muted">Choose a provider, pick an open time and book.</p>

      <div className="controls">
        <input
          type="search"
          placeholder="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search providers by name"
        />
        <select
          value={specialtyId}
          onChange={(e) => setSpecialtyId(e.target.value)}
          aria-label="Filter by specialty"
        >
          <option value="">All specialties</option>
          {specialties.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {providers.loading && <p>Loading providers...</p>}
      {providers.error && (
        <p role="alert" className="form-error">
          Could not load providers: {providers.error}
        </p>
      )}
      {!providers.loading && !providers.error && providers.data?.length === 0 && (
        <p>No providers match your search. Try a different name or specialty.</p>
      )}

      <div className="grid">
        {providers.data?.map((provider) => (
          <article key={provider.id} className="card">
            <h3>{provider.user.name}</h3>
            <span className="badge">{provider.specialty.name}</span>
            {provider.bio && <p>{provider.bio}</p>}
            <Link to={`/providers/${provider.id}`} className="btn">
              View times
            </Link>
          </article>
        ))}
      </div>
    </main>
  )
}