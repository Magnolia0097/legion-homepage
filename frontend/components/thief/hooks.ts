'use client'

import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react'
import type { GameEvent } from '@/lib/thief/types'

// 시간을 따라 바뀌는 부분이 많다. 시계 하나를 함께 쓰고, 값이 바뀐 부분만 다시 그린다.
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

function subscribeTick(listener: () => void) {
  listeners.add(listener)
  timer ??= setInterval(() => listeners.forEach((notify) => notify()), 200)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      timer = undefined
    }
  }
}

/** at 시각이 지났는가 */
export const usePast = (at: number, clock: () => number): boolean =>
  useSyncExternalStore(subscribeTick, () => clock() >= at, () => false)

/** at까지 남은 초 */
export const useSecondsLeft = (at: number, clock: () => number): number =>
  useSyncExternalStore(subscribeTick, () => Math.max(0, Math.ceil((at - clock()) / 1000)), () => 0)

/** 이보다 오래된 일은 뒤늦게 소리나 움직임을 내지 않는다. 창을 다시 열었을 때 밀린 일이 쏟아지지 않게 한다. */
const FRESH = 4_000

/** 새로 들어온 일마다 한 번씩 부른다 */
export function useNewEvents(events: GameEvent[], clock: () => number, handle: (event: GameEvent) => void) {
  const seen = useRef(0)
  const onEvent = useEffectEvent(handle)
  useEffect(() => {
    for (const event of events) {
      if (event.n <= seen.current) continue
      seen.current = event.n
      if (clock() - event.at < FRESH) onEvent(event)
    }
  }, [events, clock])
}

/** 게임하는 동안 화면이 저절로 꺼지지 않게 한다. 지원하지 않는 브라우저에서는 아무 일도 하지 않는다. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let alive = true
    const request = () => {
      if (document.hidden) return
      navigator.wakeLock?.request('screen').then((granted) => {
        if (alive) lock = granted
        else void granted.release()
      }, () => { /* 배터리 절약 중이면 거절된다 */ })
    }
    request()
    document.addEventListener('visibilitychange', request) // 화면을 가리면 저절로 풀리므로 돌아올 때 다시 건다
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [])
}

export const calmMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** 진동. 아직 화면을 한 번도 누르지 않았으면 브라우저가 막으므로 부르지 않는다. */
export function buzz(pattern: number | number[]) {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern)
}
