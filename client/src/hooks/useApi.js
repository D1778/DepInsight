import { useCallback, useEffect, useState } from 'react'

// Runs `fetcher` on mount (and whenever it changes) and tracks loading/error state.
// `fetcher` must be stable (wrap it in useCallback). Remount with a `key` to reset
// to the loading state for a different resource.
export default function useApi(fetcher) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetcher().then(
      (data) => !cancelled && setState({ status: 'ready', data, error: null }),
      (error) => !cancelled && setState({ status: 'error', data: null, error }),
    )
    return () => {
      cancelled = true
    }
  }, [fetcher, attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading', data: null, error: null })
    setAttempt((n) => n + 1)
  }, [])

  // Lets a page update what it shows after a mutation, without refetching.
  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }))
  }, [])

  return { ...state, reload, setData }
}
