'use client'

import { setUiVersion, useUiVersion } from '@/lib/uiVersion'

const OPTIONS = [
  { value: 'v2', label: '신버전' },
  { value: 'v1', label: '구버전' },
] as const

/** 화면 맨 위 오른쪽의 신버전/구버전 선택. 어느 버전에서든 같은 자리에 있다. */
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
