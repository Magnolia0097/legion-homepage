'use client'

import { useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { getAdminRole, getDisplayNickname, isLoggedIn, logout } from '@/lib/firebase'

const listeners = new Set<() => void>()

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => { listeners.delete(onChange) }
}

function read(): string {
  if (!isLoggedIn()) return ''
  return `${getAdminRole() ? 'admin' : 'user'}\n${getDisplayNickname()}`
}

/** localStorage에 저장된 로그인 정보 (신버전 헤더와 하단 탭이 함께 쓴다) */
export function useSession() {
  usePathname() // 로그인하면 다른 페이지로 옮겨 가므로, 경로가 바뀔 때마다 다시 읽는다
  const raw = useSyncExternalStore(subscribe, read, () => '')
  const [role, nickname = ''] = raw.split('\n')
  return { loggedIn: raw !== '', isAdmin: role === 'admin', nickname: nickname || '멤버' }
}

export async function signOut() {
  await logout()
  listeners.forEach((notify) => notify())
}
