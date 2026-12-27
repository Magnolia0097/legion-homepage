'use client'

import type { GameView, ResultRow, SeatId, TrailWay } from '@/lib/thief/types'
import type { ReactNode } from 'react'
import Animal from './Animal'
import { Confetti } from './Cinema'
import Raccoon from './Raccoon'

const HOW: Record<TrailWay, string> = { deal: '처음부터', draw: '뽑아서', gift: '선물로', pass: '돌리다가' }

/** 점수가 어디에서 나왔는지. engine.ts의 pointsOf와 같은 규칙이다. */
function scoreOf({ place, tally, betHit }: ResultRow, players: number): string {
  const passes = Math.min(tally.passes, 3)
  return [
    place < players && `순위 ${players - place}`,
    passes > 0 && `떠넘기기 ${passes}`,
    tally.caught > 0 && `체포 ${tally.caught * 2}`,
    betHit && '예측 1',
  ].filter(Boolean).join(' + ')
}

/** 이 판에서 가장 잘한 사람에게 붙는 이름 */
function awardsOf(rows: ResultRow[]): Map<SeatId, string[]> {
  const awards = new Map<SeatId, string[]>()
  const give = (label: string, score: (row: ResultRow) => number, least: number) => {
    const best = Math.max(...rows.map(score))
    if (best < least) return
    const winners = rows.filter((row) => score(row) === best)
    if (winners.length > 1) return // 여럿이면 특별하지 않다
    awards.set(winners[0].id, [...(awards.get(winners[0].id) ?? []), label])
  }
  give('명탐정', (row) => row.tally.caught, 1)
  give('떠넘기기 달인', (row) => row.tally.passes, 2)
  give('짝 맞추기 왕', (row) => row.tally.pairs, 3)
  return awards
}

export default function Results({ g, me, note, children }: {
  g: GameView
  me: SeatId | null
  /** 맨 아래에 덧붙일 말 */
  note?: ReactNode
  /** 버튼 */
  children: ReactNode
}) {
  const { rows, trail } = g.result!
  const awards = awardsOf(rows)
  const seat = (id: SeatId) => g.players.find((p) => p.id === id)!
  const mine = rows.find((row) => row.id === me)

  return (
    <div className="th-results" role="dialog" aria-label="게임 결과">
      {mine?.place === 1 && <Confetti />}
      <div className="th-results-in">
        <h2>{!mine ? '게임 결과' : mine.thief ? '오늘의 빵도둑은 나…' : mine.place === 1 ? '1등으로 탈출!' : `${mine.place}등으로 탈출!`}</h2>
        <ol className="th-rows">
          {rows.map((row) => {
            const p = seat(row.id)
            return (
              <li key={row.id} data-me={row.id === me || undefined} data-thief={row.thief || undefined}>
                <em>{row.thief ? <Raccoon /> : row.place}</em>
                <Animal animal={p.animal} face={row.thief ? 'cry' : row.place === 1 ? 'smile' : 'calm'} hat={row.thief} />
                <p>
                  <strong>{p.name}</strong>
                  {awards.get(row.id)?.map((award) => <i key={award}>{award}</i>)}
                  <span>{scoreOf(row, rows.length)}</span>
                </p>
                <b>{row.points}점</b>
              </li>
            )
          })}
        </ol>

        <section>
          <h3>빵도둑의 발자취</h3>
          <ol className="th-trail">
            {trail.map((stop, i) => (
              <li key={i}>
                <Animal animal={seat(stop.who).animal} face={i === trail.length - 1 ? 'cry' : 'shock'} />
                <strong>{stop.who === me ? '나' : seat(stop.who).name}</strong>
                <span>{stop.how === 'deal' ? HOW.deal : `${stop.turn}턴 · ${HOW[stop.how]}`}</span>
              </li>
            ))}
          </ol>
        </section>
        {note}
      </div>
      <div className="th-results-do">{children}</div>
    </div>
  )
}
