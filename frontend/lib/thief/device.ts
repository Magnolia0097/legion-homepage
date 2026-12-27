// 도둑잡기가 이 기기에 기억해 두는 것들. 저장이 막힌 브라우저에서는 그냥 기억하지 않는다.
import { ANIMALS } from './content'
import type { Animal } from './types'

function load(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

function save(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* 저장이 막힌 브라우저 */ }
}

/** 마지막으로 고른 캐릭터 */
export function favoriteAnimal(): Animal | null {
  const saved = load('thief_animal')
  return saved !== null && Object.hasOwn(ANIMALS, saved) ? (saved as Animal) : null
}
export const rememberAnimal = (animal: Animal) => save('thief_animal', animal)

/** 하는 법을 한 번이라도 봤는가 */
export const hasSeenGuide = () => load('thief_guide') !== null
export const markGuideSeen = () => save('thief_guide', '1')

/** 마지막으로 들어간 방. 창을 닫았다가 와도 돌아갈 수 있게 한다. */
export const lastRoom = () => load('thief_room')
export const rememberRoom = (id: string) => save('thief_room', id)

export interface PracticeRecord { games: number; firsts: number; thief: number }

export function practiceRecord(): PracticeRecord {
  try {
    const saved: Partial<PracticeRecord> = JSON.parse(load('thief_practice') ?? '{}')
    return { games: Number(saved.games) || 0, firsts: Number(saved.firsts) || 0, thief: Number(saved.thief) || 0 }
  } catch {
    return { games: 0, firsts: 0, thief: 0 }
  }
}

export function addPracticeResult(place: number, isThief: boolean) {
  const { games, firsts, thief } = practiceRecord()
  save('thief_practice', JSON.stringify({
    games: games + 1, firsts: firsts + (place === 1 ? 1 : 0), thief: thief + (isThief ? 1 : 0),
  }))
}
