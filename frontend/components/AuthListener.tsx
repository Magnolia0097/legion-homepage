'use client'

import { useEffect } from 'react'
import { initAuthListener } from '@/lib/firebase'

// Firebase 토큰 자동 갱신 (1시간마다). 헤더가 버전마다 달라도 앱 전체에서 한 번만 실행되도록 따로 둔다.
export default function AuthListener() {
  useEffect(() => { initAuthListener() }, [])
  return null
}
