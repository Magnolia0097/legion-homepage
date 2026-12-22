'use client'

import { useEffect } from 'react'
import { initAuthListener } from '@/lib/firebase'

// 앱 전체에서 한 번만 하는 일: Firebase 토큰 자동 갱신(1시간마다)과, 로그인 정보가 화면에 반영됐다는 표시
export default function AuthListener() {
  useEffect(() => {
    initAuthListener()
    document.documentElement.dataset.ready = ''
  }, [])
  return null
}
