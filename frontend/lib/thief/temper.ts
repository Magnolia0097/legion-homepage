// AI의 성격. 속마음이 표정과 말에 어떻게 새어 나오는지, 남의 표정을 어떻게 읽는지를 정한다.
import { BOT_LINES, type Moment } from './content.ts'
import type { Face, Temper } from './types.ts'

export type Rng = () => number

export const chance = (rng: Rng, p: number) => rng() < p
export const pickOne = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]

const ANY_FACE: Face[] = ['smile', 'smirk', 'nervous', 'shock', 'calm']

/**
 * 누가 내 카드를 짚었을 때의 표정.
 * holds: 빵도둑을 쥐고 있다 / on: 지금 짚은 것이 빵도둑이다 / nth: 이번 턴에 몇 번째로 짚었나
 */
export function reaction(temper: Temper, { holds, on, nth }: { holds: boolean; on: boolean; nth: number }, rng: Rng): Face {
  const plain: Face = on ? 'smile' : 'nervous'
  const twisted: Face = on ? 'nervous' : 'smile'
  switch (temper) {
    case 'honest':
      return holds && chance(rng, 0.88) ? plain : 'calm'
    case 'bluffer':
      // 빵도둑이 없을 때도 있는 척한다. 표정만으로는 쥐고 있는지 알 수 없다.
      if (!holds) return pickOne(rng, ['smile', 'nervous', 'smile', 'calm'])
      return chance(rng, 0.88) ? twisted : 'calm'
    case 'poker':
      return 'calm'
    case 'prankster':
      return pickOne(rng, ANY_FACE)
    case 'nervous':
      return holds && chance(rng, 0.88) ? 'nervous' : 'calm'
    case 'sly':
      if (!holds) return nth === 1 ? 'calm' : pickOne(rng, ['smile', 'nervous', 'calm'])
      return nth === 1 ? plain : twisted
  }
}

const MOODS: Record<Temper, Partial<Record<Moment, Face>>> = {
  honest: { pair: 'smile', gotThief: 'shock', lostThief: 'smile', accused: 'shock', escape: 'smile' },
  bluffer: { pair: 'smirk', gotThief: 'smile', lostThief: 'cry', accused: 'angry', escape: 'smirk' },
  poker: {},
  prankster: { pair: 'smile', accused: 'smirk', escape: 'smile' },
  nervous: { pair: 'smile', gotThief: 'nervous', lostThief: 'smile', accused: 'cry', escape: 'cry' },
  sly: { pair: 'smirk', keep: 'smirk', gotThief: 'smirk', lostThief: 'smirk', accused: 'smirk', escape: 'smirk' },
}

/** 어떤 일이 있었을 때의 표정과 한마디. 말은 가끔만 한다. */
export function mood(temper: Temper, moment: Moment, rng: Rng): { face: Face; text: string | null } {
  // 허풍쟁이는 별일 아닌데도 빵도둑을 뽑거나 넘긴 척한다
  const acted: Moment = temper === 'bluffer' && moment === 'keep' && chance(rng, 0.4) ? 'gotThief' : moment
  const face = temper === 'prankster' && !MOODS.prankster[acted] ? pickOne(rng, ANY_FACE) : MOODS[temper][acted] ?? 'calm'
  const talks = acted === 'gotThief' || acted === 'lostThief' || acted === 'escape' || acted === 'accused' ? 0.8 : 0.3
  return { face, text: chance(rng, talks) ? pickOne(rng, BOT_LINES[temper][acted]) : null }
}

/** 표정을 그대로 믿으면 1, 거꾸로 읽으면 -1, 신경 쓰지 않으면 0 */
export const TRUST: Record<Temper, 1 | 0 | -1> = {
  honest: 1, nervous: 1, poker: 0, prankster: 0, bluffer: -1, sly: -1,
}

const GLAD: Face[] = ['smile', 'smirk']

/** 상대의 표정을 보고 이 카드를 뽑을지 정한다. true면 뽑고, false면 다른 카드로 옮긴다. null이면 표정에서 얻은 것이 없다. */
export function readFace(temper: Temper, face: Face, rng: Rng): boolean | null {
  if (face === 'calm' || chance(rng, 0.15)) return null // 가끔은 표정을 놓친다
  if (temper === 'prankster') return chance(rng, 0.5)
  const trust = TRUST[temper]
  if (trust === 0) return null
  const glad = GLAD.includes(face)
  // 그대로 믿는 쪽: 상대가 좋아하면 빵도둑이라 여기고 피한다
  return trust === 1 ? !glad : glad
}
