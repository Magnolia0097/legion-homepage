// 받은 일들에서 지금 화면에 보여 줄 것을 고른다
import type { GameEvent, SeatId } from '@/lib/thief/types'

export type Event<T extends GameEvent['t']> = Extract<GameEvent, { t: T }>

/** 무대에서 보여 주는 일: 뽑기의 결과, 아이템, 팔려 나간 빵 */
export type StageEvent = Event<'pair' | 'keep' | 'item' | 'sold'>
/** 화면을 통째로 덮는 일 */
export type CinemaEvent = Event<'deal' | 'happening' | 'closing' | 'duel' | 'report' | 'over'>

const CINEMA = ['deal', 'happening', 'closing', 'duel', 'report', 'over']
export const isCinema = (event: GameEvent | null): event is CinemaEvent => event !== null && CINEMA.includes(event.t)

/** 지금 보여 줄 일. 뽑기의 결과거나, 그 뒤에 터진 더 큰 일이다. */
export function sceneOf(events: GameEvent[]): StageEvent | CinemaEvent | null {
  let outcome: Event<'pair' | 'keep'> | null = null
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    switch (event.t) {
      case 'sold': {
        // 마감 세일은 사건이 먼저 오고 팔린 빵이 뒤따라온다
        const before = events[i - 1]
        return before?.t === 'happening' && before.kind === 'sale' ? before : event
      }
      case 'deal': case 'happening': case 'closing': case 'duel': case 'report': case 'item': case 'over':
        return event
      case 'pair': case 'keep':
        outcome = event
        break
      case 'draw':
        return outcome
      case 'turn':
        return null
    }
  }
  return null
}

/** 이번 턴에 탈출한 사람들 */
export function justEscaped(events: GameEvent[]): Event<'escape'>[] {
  const start = events.findLastIndex((event) => event.t === 'turn')
  return events.slice(start + 1).filter((event) => event.t === 'escape')
}

export const lastSay = (events: GameEvent[], who: SeatId) =>
  events.findLast((event): event is Event<'say'> => event.t === 'say' && event.who === who)
