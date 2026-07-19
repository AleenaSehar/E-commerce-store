import { useCallback, useEffect, useMemo, useState } from 'react'
import { catalogRequest } from '../lib/api.js'
import { CatalogContext } from './catalog-context.js'

export default function CatalogProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', categories: [], error: '' })

  const loadCategories = useCallback(async (signal) => {
    setState((current) => ({ ...current, status: 'loading', error: '' }))

    try {
      const { categories } = await catalogRequest('/categories', signal)
      setState({ status: 'ready', categories, error: '' })
    } catch (error) {
      if (error.name !== 'AbortError') {
        setState({ status: 'error', categories: [], error: error.message })
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => void loadCategories(controller.signal), 0)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [loadCategories])

  const value = useMemo(
    () => ({ ...state, reload: () => loadCategories() }),
    [loadCategories, state],
  )

  return <CatalogContext value={value}>{children}</CatalogContext>
}
