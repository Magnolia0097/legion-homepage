'use client'

import type { ReactNode } from 'react'
import { TEMPERS } from '@/lib/thief/content'
import type { PlayerView, SeatId } from '@/lib/thief/types'
import Animal from './Animal'
import { usePast } from './hooks'
import type { Event } from './scene'

/** 표정은 잠깐만 얼굴에 남는다 */
const FACE_MS = 4_500
const SAY_MS = 3_400

export function Bubble({ say, clock }: { say: Event<'say'>; clock: () => number }) {
  const gone = usePast(say.at + SAY_MS, clock)
  return gone ? null : <span key={say.n} className="th-bubble">{say.text}</span>
}

/** 지금 짓고 있는 표정. held면 시간이 지나도 풀지 않는다. */
export function LiveFace({ p, clock, held = false }: { p: PlayerView; clock: () => number; held?: boolean }) {
  const faded = usePast(p.faceAt + FACE_MS, clock)
  const face = faded && !held ? 'calm' : p.face
  // 표정을 새로 지을 때마다 톡 튀게 한다
  return <span key={`${face}${face === 'calm' ? '' : p.faceAt}`} className="th-face"><Animal animal={p.animal} face={face} /></span>
}

/** 무대에 크게 서 있는 사람 */
export default function Actor({ p, me, clock, say, held, label, small = false, children }: {
  p: PlayerView
  me: SeatId | null
  clock: () => number
  say?: Event<'say'>
  held?: boolean
  label?: string
  small?: boolean
  /** 이름 아래에 덧붙일 것. 있으면 낮은 화면에서는 얼굴 옆에 글을 놓는다. */
  children?: ReactNode
}) {
  return (
    <div className="th-actor" data-anchor={p.id} data-small={small || undefined} data-wide={children ? true : undefined}>
      {label && <small>{label}</small>}
      <LiveFace p={p} clock={clock} held={held} />
      <div>
        <p>
          <strong>{p.id === me ? '나' : p.name}</strong>
          {p.temper && <em>{TEMPERS[p.temper].name}</em>}
          {p.away && <em>AI가 대신 두는 중</em>}
        </p>
        {children}
      </div>
      {say && <Bubble say={say} clock={clock} />}
    </div>
  )
}
