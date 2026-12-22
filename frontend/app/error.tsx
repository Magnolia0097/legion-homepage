'use client'

import { useEffect } from 'react'

// 화면을 그리다 예상 못 한 오류가 났을 때의 안전망. 이 파일이 없으면 메뉴까지 사라진 빈 화면이 뜬다.
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])

  return (
    <div className="py-16 text-center space-y-4" role="alert">
      <p>화면을 보여 주는 중 문제가 생겼어요.</p>
      <button type="button" className="v2-outline" onClick={reset}>다시 시도</button>
    </div>
  )
}
