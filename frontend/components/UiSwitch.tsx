'use client'

import { useUiVersion } from '@/lib/uiVersion'

/**
 * 구버전(v1)과 신버전(v2) 중 방문자가 고른 쪽을 보여 준다.
 * 정적 HTML에는 둘 다 들어 있고 CSS가 한쪽을 숨기므로 새로고침해도 다른 버전이 번쩍이지 않는다.
 * 첫 렌더가 끝나면 고른 쪽만 남는다.
 */
export default function UiSwitch({ v1, v2 }: { v1: React.ReactNode; v2: React.ReactNode }) {
  const version = useUiVersion()
  return (
    <>
      {version !== 'v1' && <div className="ui-v2">{v2}</div>}
      {version !== 'v2' && <div className="ui-v1">{v1}</div>}
    </>
  )
}
