'use client'

import { setUiVersion, useUiVersion } from '@/lib/uiVersion'

const OPTIONS = [
  { value: 'v2', label: '신버전' },
  { value: 'v1', label: '구버전' },
] as const

/** 헤더 줄 오른쪽 끝의 신버전/구버전 선택. 두 헤더 위에 하나만 겹쳐 두어서, 바꿔도 제자리에 남고 손잡이만 미끄러진다. */
export default function UiVersionBar() {
  const version = useUiVersion()
  return (
    <div className="ui-bar">
      <div className="ui-toggle" role="group" aria-label="인터페이스 버전">
        {OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            data-value={value}
            aria-pressed={version === value}
            onClick={() => setUiVersion(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
