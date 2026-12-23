'use client'

// 구버전(v1) / 신버전(v2) 인터페이스 선택
//
// 기준값은 <html data-ui="…"> 하나뿐이다. layout.tsx의 인라인 스크립트가 화면을 그리기 전에
// localStorage에 저장된 선택을 이 속성에 옮겨 적고, CSS(app/v2.css)와 React가 모두 이 속성을 읽는다.

import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { fadeInScreen } from '@/lib/fade'

export type UiVersion = 'v1' | 'v2'

const STORAGE_KEY = 'ui_version'
const listeners = new Set<() => void>()

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => { listeners.delete(onChange) }
}

function read(): UiVersion {
  return document.documentElement.dataset.ui === 'v1' ? 'v1' : 'v2'
}

/** 지금 고른 버전. 정적 HTML을 만들 때와 첫 렌더에서는 아직 알 수 없으므로 null. */
export function useUiVersion(): UiVersion | null {
  return useSyncExternalStore(subscribe, read, () => null)
}

export function setUiVersion(version: UiVersion) {
  if (version === read()) return
  try {
    localStorage.setItem(STORAGE_KEY, version)
  } catch { /* 저장이 막힌 브라우저에서는 이번 방문에만 적용된다 */ }
  document.documentElement.dataset.ui = version
  flushSync(() => listeners.forEach((notify) => notify()))
  fadeInScreen()
}
