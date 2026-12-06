import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api'

interface State<T> {
  data: T | null
  loading: boolean
  error: string | null
}

export function useApi<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({
    data: null,
    loading: path !== null,
    error: null,
  })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (path === null) return
    const controller = new AbortController()

    setState((previous) => ({ ...previous, loading: true, error: null }))
    apiFetch<T>(path, { signal: controller.signal })
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setState({
          data: null,
          loading: false,
          error: err instanceof Error ? err.message : 'Something went wrong',
        })
      })

    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  return { ...state, reload }
}