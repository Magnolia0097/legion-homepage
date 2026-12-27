// 카드의 앞면과 뒷면
import type { CSSProperties, ReactNode } from 'react'
import { BREADS } from '@/lib/thief/content'
import type { Card } from '@/lib/thief/types'
import Bread from './Bread'

/** CSS 변수를 style로 넘길 때 쓴다 */
export const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties

/** 앞면. 빵도둑도 바탕은 똑같다. 조금씩 밀어 볼 때 그림이 보이기 전까지는 구분할 수 없어야 한다. */
export function CardFace({ card, gold = false }: { card: Card; gold?: boolean }) {
  return (
    <span className="th-card" data-gold={gold || undefined}>
      <Bread card={card} />
      <b>{BREADS[card]}</b>
    </span>
  )
}

/** 뒷면: 빵 봉투 무늬에 도둑의 눈가리개 */
export function CardBack() {
  return (
    <span className="th-card th-back">
      <svg viewBox="0 0 70 98" aria-hidden="true">
        <g stroke="none">
          <path d="M9 0h9v98H9zM30.5 0h9v98h-9zM52 0h9v98h-9z" fill="#c9554b" />
          <path d="M0 9h70v9H0zM0 34h70v9H0zM0 59h70v9H0zM0 84h70v9H0z" fill="#c9554b" opacity=".75" />
          <rect x="5" y="5" width="60" height="88" rx="6" fill="none" stroke="#ffe9c7" strokeWidth="1.8" />
          <circle cx="35" cy="49" r="19" fill="#ffe9c7" />
        </g>
        <path d="M18 44c6-3 11-1 17 1 6-2 11-4 17-1 0 9-3 14-9 14-4 0-6-3-8-6-2 3-4 6-8 6-6 0-9-5-9-14z" fill="#43302a" />
        <ellipse cx="27" cy="49.5" rx="3.6" ry="2.9" fill="#ffe27a" /><ellipse cx="43" cy="49.5" rx="3.6" ry="2.9" fill="#ffe27a" />
      </svg>
    </span>
  )
}

/** 부채꼴로 펼친 카드들. 한 장이 차지하는 폭은 장수에 맞춰 좁아진다. */
export function Fan({ count, className = '', children }: { count: number; className?: string; children: ReactNode }) {
  return <div className={`th-fan ${className}`} style={vars({ '--n': count })}>{children}</div>
}

/** 카드를 짚고 있는 앞발. 고르는 동물의 털 색을 쓴다. */
export function Paw({ fur }: { fur: string }) {
  return (
    <svg className="th-paw" viewBox="0 0 60 60" aria-hidden="true">
      <g stroke="#43302a" strokeWidth="3" strokeLinejoin="round">
        <path d="M20 60V34c0-9 4-15 11-15s11 6 11 15v26z" fill={fur} />
        <circle cx="21" cy="22" r="6.5" fill={fur} /><circle cx="41" cy="22" r="6.5" fill={fur} /><circle cx="31" cy="15" r="7" fill={fur} />
        <path d="M24 36c0-4 3-7 7-7s7 3 7 7-3 6-7 6-7-2-7-6z" fill="#f7a9b0" stroke="none" />
      </g>
    </svg>
  )
}
