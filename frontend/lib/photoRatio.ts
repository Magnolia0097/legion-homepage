'use client'

// 사진의 가로/세로 비율
//
// API에는 사진 크기가 없어서, 사진을 알맞은 폭으로 놓으려면 브라우저가 직접 재야 한다.
// 이미지는 앞부분만 받아도 크기를 알 수 있으므로 크기를 알아낸 즉시 내려받기를 멈추고,
// 한 번 잰 값은 localStorage에 남겨 다음 방문부터는 바로 쓴다. (파일 이름이 업로드마다 새로 정해져 값이 바뀔 일이 없다)

import { useEffect, useSyncExternalStore } from 'react'
import { getImageUrl } from '@/lib/api'

const STORAGE_KEY = 'photo_ratios'
const FALLBACK = 16 / 9
const TIMEOUT_MS = 4000

const listeners = new Set<() => void>()
const measuring = new Set<string>()
let known: Record<string, number> | null = null

function ratios(): Record<string, number> {
  if (!known) {
    try {
      known = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, number>
    } catch {
      known = {}
    }
  }
  return known
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => { listeners.delete(onChange) }
}

function measure(fileKey: string) {
  if (measuring.has(fileKey)) return
  measuring.add(fileKey)

  const image = new Image()
  const startedAt = Date.now()

  function finish(ratio: number, remember: boolean) {
    clearInterval(timer)
    image.onerror = null
    image.src = '' // 크기를 알았으니 나머지는 받지 않는다
    measuring.delete(fileKey)
    known = { ...ratios(), [fileKey]: ratio }
    if (remember) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(known)) } catch { /* 저장 못 해도 이번 화면에는 쓴다 */ }
    }
    listeners.forEach((notify) => notify())
  }

  const timer = setInterval(() => {
    if (image.naturalWidth > 0) finish(image.naturalWidth / image.naturalHeight, true)
    else if (Date.now() - startedAt > TIMEOUT_MS) finish(FALLBACK, false)
  }, 40)
  image.onerror = () => finish(FALLBACK, false)
  image.src = getImageUrl(fileKey)
}

/** 모든 사진의 비율을 알게 되면 { 파일키: 비율 }을, 그 전에는 null을 준다 */
export function usePhotoRatios(fileKeys: string[]): Record<string, number> | null {
  const all = useSyncExternalStore(subscribe, ratios, () => null)
  const missing = all ? fileKeys.filter((key) => !(key in all)).join('\n') : ''

  useEffect(() => {
    if (missing) missing.split('\n').forEach(measure)
  }, [missing])

  return all && !missing ? all : null
}
