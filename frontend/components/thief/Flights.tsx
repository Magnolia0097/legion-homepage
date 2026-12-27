'use client'

import { useLayoutEffect, useRef } from 'react'
import type { Card, SeatId } from '@/lib/thief/types'
import Bread from './Bread'
import { CardBack } from './cards'
import { calmMotion } from './hooks'

/** 한 사람에게서 다른 사람에게로 날아가는 것. bread가 없으면 카드 뒷면이다. */
export interface Flight {
  id: number
  from: SeatId
  to: SeatId
  bread?: Card
  delay?: number
}

/** 그 사람의 얼굴. 무대에 크게 나와 있으면 그쪽을 고른다. */
function faceOf(id: SeatId): HTMLElement | null {
  return document.querySelector(`[data-anchor="${id}"] .th-face`) ?? document.querySelector(`[data-seat="${id}"] .th-face`)
}

function middle(el: HTMLElement) {
  const { left, top, width, height } = el.getBoundingClientRect()
  return { x: left + width / 2, y: top + height / 2 }
}

const STEPS = 14

function Flying({ flight, onLand }: { flight: Flight; onLand: (flight: Flight, face: HTMLElement | null) => void }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const [a, b] = [faceOf(flight.from), faceOf(flight.to)]
    if (!a || !b || calmMotion()) { onLand(flight, b); return }
    const from = middle(a)
    const to = middle(b)
    const top = Math.min(from.y, to.y) - 50 - Math.abs(from.x - to.x) * 0.12
    // 포물선을 잘게 나눠 적는다
    const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = i / STEPS
      const x = from.x + (to.x - from.x) * t
      const y = (1 - t) ** 2 * from.y + 2 * (1 - t) * t * top + t ** 2 * to.y
      const spin = flight.bread === undefined ? 14 * Math.sin(t * Math.PI) : 540 * t
      return { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${spin}deg) scale(${1 + 0.35 * Math.sin(t * Math.PI)})` }
    })
    const animation = ref.current!.animate(frames, { duration: 560, delay: flight.delay ?? 0, fill: 'both' })
    animation.onfinish = () => onLand(flight, b)
    return () => animation.cancel()
    // 한 번 날기 시작하면 도중에 바뀌지 않는다
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className="th-flying" data-kind={flight.bread === undefined ? 'card' : 'bread'}>{flight.bread === undefined ? <CardBack /> : <Bread card={flight.bread} />}</span>
}

export default function Flights({ flights, onLand }: { flights: Flight[]; onLand: (flight: Flight, face: HTMLElement | null) => void }) {
  return <div className="th-air" aria-hidden="true">{flights.map((flight) => <Flying key={flight.id} flight={flight} onLand={onLand} />)}</div>
}
