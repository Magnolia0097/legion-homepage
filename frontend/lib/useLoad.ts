'use client'

import { useCallback, useEffect, useState } from 'react'

export type Load<T> =
  | { status: 'loading' | 'error'; data: null }
  | { status: 'ok'; data: T }

/**
 * 화면에 들어올 때 한 번 불러오고, 실패하면 retry()로 다시 부른다.
 * load가 바뀌면 새로 불러오므로, 컴포넌트 밖에 두거나 useCallback으로 감싼 함수여야 한다.
 */
export function useLoad<T>(load: () => Promise<T>, enabled = true): Load<T> & { retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [done, setDone] = useState<{ load: () => Promise<T>; attempt: number; result: Load<T> } | null>(null)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    const finish = (result: Load<T>) => { if (alive) setDone({ load, attempt, result }) }
    load().then(
      (data) => finish({ status: 'ok', data }),
      (error) => {
        console.error(error)
        finish({ status: 'error', data: null })
      },
    )
    return () => { alive = false }
  }, [load, enabled, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  // 앞서 불러온 결과(다른 글, 지난 시도)는 쓰지 않는다
  const current = done !== null && done.load === load && done.attempt === attempt
  return { ...(current ? done.result : { status: 'loading', data: null }), retry }
}
