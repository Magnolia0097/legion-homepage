'use client'

import { useCallback, useEffect, useState } from 'react'

export type Load<T> =
  | { status: 'loading' | 'error'; data: null }
  | { status: 'ok'; data: T }

/**
 * 화면에 들어올 때 한 번 불러오고, 실패하면 retry()로 다시 부른다.
 * load는 컴포넌트 밖에 두거나 useCallback으로 감싼 함수여야 한다(바뀌면 다시 불러온다).
 */
export function useLoad<T>(load: () => Promise<T>, enabled = true): Load<T> & { retry: () => void } {
  const [state, setState] = useState<Load<T>>({ status: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    load().then(
      (data) => { if (alive) setState({ status: 'ok', data }) },
      (error) => {
        console.error(error)
        if (alive) setState({ status: 'error', data: null })
      },
    )
    return () => { alive = false }
  }, [load, enabled, attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading', data: null })
    setAttempt((n) => n + 1)
  }, [])

  return { ...state, retry }
}
