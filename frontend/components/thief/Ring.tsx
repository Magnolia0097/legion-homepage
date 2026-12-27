'use client'

import type { GameEvent, GameView, PlayerView, SeatId } from '@/lib/thief/types'
import { Bubble, LiveFace } from './Actor'
import { vars } from './cards'
import { lastSay } from './scene'

interface Props {
  g: GameView
  me: SeatId | null
  events: GameEvent[]
  clock: () => number
  /** 무대에 크게 나와 있는 사람. 이 사람의 말풍선은 무대에 띄운다. */
  onStage: SeatId[]
  onSeat: (p: PlayerView) => void
}

/** 앉은 순서. 나부터 시작하고, 일곱 명부터는 두 줄로 둥글게 앉는다(윗줄은 오른쪽으로, 아랫줄은 왼쪽으로 돈다). */
export default function Ring({ g, me, events, clock, onStage, onSeat }: Props) {
  const mine = Math.max(g.players.findIndex((p) => p.id === me), 0)
  const seats = [...g.players.slice(mine), ...g.players.slice(0, mine)]
  const half = Math.ceil(seats.length / 2)
  const rows = seats.length > 6 ? [seats.slice(0, half), seats.slice(half).reverse()] : [seats]
  const tipped = g.tip && g.turn - g.tip.turn <= g.players.length ? g.tip.who : []

  return (
    <div className="th-ring" data-rows={rows.length}>
      {rows.map((row, r) => (
        <div key={r} className="th-row" data-flow={(g.dir === 1) === (r === 0) ? 'right' : 'left'}>
          {row.map((p, i) => {
            const isMe = p.id === me
            const playing = g.step === 'pick' || g.step === 'peel'
            const say = onStage.includes(p.id) ? undefined : lastSay(events, p.id)
            const seen = g.me?.intel?.who === p.id && g.turn - g.me.intel.turn <= g.players.length ? g.me.intel : null
            return (
              <button
                key={p.id}
                type="button"
                className="th-seat"
                style={vars({ '--x': row.length > 1 ? i / (row.length - 1) : 0.5 })}
                data-seat={p.id}
                data-me={isMe || undefined}
                data-role={playing ? (p.id === g.picker ? 'picker' : p.id === g.target ? 'target' : undefined) : undefined}
                data-out={p.place > 0 || undefined}
                data-wanted={p.wanted !== null || undefined}
                aria-label={`${isMe ? '나' : p.name}, ${p.place > 0 ? `${p.place}등으로 탈출` : `카드 ${p.count}장`}${p.wanted !== null ? ', 빵도둑을 쥐고 있음' : ''}`}
                onClick={() => onSeat(p)}
              >
                <LiveFace p={p} clock={clock} />
                {p.place > 0 ? <em className="th-place">{p.place}등</em> : <em className="th-count">{p.count}</em>}
                {p.place === 0 && (p.wanted !== null
                  ? <i className="th-mark" data-kind="wanted">수배</i>
                  : seen
                    ? <i className="th-mark" data-kind={seen.hit ? 'wanted' : 'clear'}>{seen.hit ? '도둑' : '결백'}</i>
                    : tipped.includes(p.id) && <i className="th-mark" data-kind="tip">의심</i>)}
                {p.place === 0 && p.away && <i className="th-mark" data-kind="away">AI</i>}
                <b>{isMe ? '나' : p.name}</b>
                {say && <Bubble say={say} clock={clock} />}
                {g.thiefAt === p.id && g.step !== 'over' && <i className="th-mark" data-kind="thief">여기!</i>}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
