'use client'

import { useCallback, useSyncExternalStore } from 'react'

/** CSS 미디어 쿼리 결과. 정적 HTML을 만들 때는 false. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}
