'use client'

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { BREADS } from '@/lib/thief/content'
import type { Card } from '@/lib/thief/types'
import { CardFace, Fan, Paw, vars } from './cards'

interface Props {
  hand: Card[]
  gold: Card[]
  bait: Card | null
  tray: Card[] | null
  /** 상대가 짚고 있는 자리와 그 동물의 털 색 */
  aimed: { index: number; fur: string } | null
  /** 누가 고르는 동안에는 순서를 바꿀 수 없다 */
  locked: boolean
  onBait: (card: Card | null) => void
  onArrange: (hand: Card[]) => void
}

/** 내 카드. 톡 누르면 살짝 올라가고, 끌면 순서가 바뀐다. */
export default function Hand({ hand, gold, bait, tray, aimed, locked, onBait, onArrange }: Props) {
  const [drag, setDrag] = useState<{ card: Card; x: number; order: Card[] } | null>(null)
  const grip = useRef<{ card: Card; startX: number; slots: number[]; moved: boolean } | null>(null)
  const order = drag?.order ?? hand

  function onPointerDown(e: PointerEvent<HTMLButtonElement>, card: Card) {
    if (e.button !== 0) return
    const slots = [...e.currentTarget.parentElement!.children].map((el) => {
      const { left, width } = el.getBoundingClientRect()
      return left + width / 2
    }).sort((a, b) => a - b)
    grip.current = { card, startX: e.clientX, slots, moved: false }
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const g = grip.current
    if (!g || locked || e.buttons === 0) return // 마우스는 누르지 않고 지나갈 때도 이 이벤트가 온다
    const dx = e.clientX - g.startX
    if (!g.moved) {
      if (Math.abs(dx) < 9) return
      g.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    const from = hand.indexOf(g.card)
    if (from < 0) return cancel() // 끌고 있던 카드가 손을 떠났다
    const x = g.slots[from] + dx
    const to = g.slots.reduce((best, slot, i) => (Math.abs(slot - x) < Math.abs(g.slots[best] - x) ? i : best), 0)
    const next = hand.filter((card) => card !== g.card)
    next.splice(to, 0, g.card)
    setDrag({ card: g.card, x: x - g.slots[to], order: next })
  }

  function onPointerUp() {
    if (drag && drag.order.length === hand.length && drag.order.some((card, i) => card !== hand[i])) onArrange(drag.order)
    setDrag(null)
  }

  function cancel() {
    grip.current = null
    setDrag(null)
  }

  function onClick(card: Card) {
    // 끌어서 놓은 뒤에도 click이 온다
    if (grip.current?.moved) { grip.current = null; return }
    onBait(bait === card ? null : card)
  }

  function onKeyDown(e: KeyboardEvent, card: Card) {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    if (!step || !e.shiftKey || locked) return
    const to = hand.indexOf(card) + step
    if (to < 0 || to >= hand.length) return
    e.preventDefault()
    const next = hand.filter((other) => other !== card)
    next.splice(to, 0, card)
    onArrange(next)
  }

  return (
    <Fan count={hand.length} className="th-hand">
      {/* 순서가 바뀌어도 움직이는 모습이 이어지도록 번호순으로 그리고 자리만 옮긴다 */}
      {[...hand].sort((a, b) => a - b).map((card) => {
        const index = order.indexOf(card)
        const isAimed = aimed !== null && hand[aimed.index] === card
        return (
          <button
            key={card}
            type="button"
            className="th-slot"
            style={vars({ '--i': index, '--dx': drag?.card === card ? `${drag.x}px` : '0px' })}
            data-up={bait === card || undefined}
            data-drag={drag?.card === card || undefined}
            data-aimed={isAimed || undefined}
            data-tray={tray?.includes(card) || undefined}
            aria-pressed={bait === card}
            aria-label={`${BREADS[card]}${isAimed ? ', 상대가 짚고 있음' : ''}`}
            title={locked ? undefined : '눌러서 올리기, 끌어서 순서 바꾸기'}
            onPointerDown={(e) => onPointerDown(e, card)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={cancel}
            onClick={() => onClick(card)}
            onKeyDown={(e) => onKeyDown(e, card)}
          >
            <CardFace card={card} gold={gold.includes(card)} />
            {isAimed && <Paw fur={aimed.fur} />}
          </button>
        )
      })}
    </Fan>
  )
}
