'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { BREADS } from '@/lib/thief/content'
import { play } from '@/lib/thief/sound'
import { THIEF, type Card } from '@/lib/thief/types'
import { CardBack, CardFace, vars } from './cards'
import { buzz } from './hooks'

/** 이만큼 밀어 올리면 손을 떼도 다시 덮이지 않는다 */
const ENOUGH = 0.62
const FLIP_MS = 420

/**
 * 뽑은 카드 쪼기. 위로 밀면 아래쪽부터 조금씩 드러나고, 톡 누르면 한 번에 뒤집힌다.
 * 다 드러난 다음에 onDone을 부른다.
 */
export default function Peel({ card, gold, onDone }: { card: Card; gold: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(0)
  const [phase, setPhase] = useState<'covered' | 'dragging' | 'flipping' | 'done'>('covered')
  const start = useRef({ y: 0, height: 1, moved: false, notch: 0 })
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  // 뒤집는 도중에 시간이 다 되면 게임이 먼저 다음으로 넘어간다. 그때는 할 일이 없다.
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  function finish(next: 'flipping' | 'done') {
    setPhase(next)
    setOpen(1)
    play('flip')
    const later = (run: () => void, ms: number) => timers.current.push(setTimeout(run, ms))
    if (card === THIEF) later(() => { play('thief'); buzz([80, 40, 160]) }, next === 'flipping' ? FLIP_MS / 2 : 80)
    later(onDone, (next === 'flipping' ? FLIP_MS : 120) + (card === THIEF ? 900 : 320))
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (phase !== 'covered' || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { y: e.clientY, height: e.currentTarget.clientHeight, moved: false, notch: 0 }
    setPhase('dragging')
  }

  function onPointerMove(e: PointerEvent) {
    if (phase !== 'dragging') return
    const s = start.current
    const pulled = Math.min(Math.max((s.y - e.clientY) / s.height, 0), 1)
    if (pulled > 0.03) s.moved = true
    setOpen(pulled)
    // 조금 더 열릴 때마다 드르륵
    const notch = Math.floor(pulled * 9)
    if (notch > s.notch) { play('tick'); buzz(8) }
    s.notch = notch
  }

  function onPointerUp() {
    if (phase !== 'dragging') return
    if (!start.current.moved) finish('flipping')
    else if (open >= ENOUGH) finish('done')
    else { setPhase('covered'); setOpen(0) }
  }

  const shown = phase === 'flipping' || phase === 'done'
  return (
    <button
      type="button"
      className="th-peel"
      data-phase={phase}
      data-thief={(shown && card === THIEF) || undefined}
      style={vars({ '--open': open })}
      aria-label={shown ? BREADS[card] : '뽑은 카드. 누르면 뒤집어요.'}
      autoFocus
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { if (phase === 'dragging') { setPhase('covered'); setOpen(0) } }}
      // 키보드로 누르면 pointer 이벤트 없이 click만 온다
      onClick={(e) => { if (e.detail === 0 && phase === 'covered') finish('flipping') }}
    >
      <span className="th-peel-in">
        {/* 황금 테두리와 이름은 다 드러난 다음에 보인다. 먼저 보이면 빵도둑이 아닌 것이 티가 난다. */}
        <CardFace card={card} gold={gold && shown} />
        <span className="th-peel-cover"><CardBack /></span>
        <i className="th-peel-roll" />
      </span>
    </button>
  )
}
