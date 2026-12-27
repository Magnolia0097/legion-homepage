// 게임에서 일어난 일을 우리말 한 줄로 옮긴다. 기록 창과 화면 낭독기가 쓴다.
import { BREADS, HAPPENINGS, ITEMS } from './content.ts'
import { THIEF, type GameEvent, type SeatId } from './types.ts'

const DIGITS_WITH_FINAL = '013678' // 영, 일, 삼, 육, 칠, 팔

/** 마지막 글자에 받침이 있는가. 영어는 l, m, n, r로 끝날 때 받침이 있는 것처럼 읽는다. */
function hasFinal(word: string): boolean {
  const last = word.trim().at(-1) ?? ''
  const code = last.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 > 0
  return DIGITS_WITH_FINAL.includes(last) || /[lmnr]/i.test(last)
}

/** 이름에 맞는 조사를 붙인다: josa('가람', '이/가') → '가람이' */
export function josa(word: string, pair: '이/가' | '을/를' | '은/는' | '과/와' | '이에요/예요'): string {
  if (word === '나' && pair === '이/가') return '내가'
  const [withFinal, without] = pair.split('/')
  return word + (hasFinal(word) ? withFinal : without)
}

/** '나' → '내', '가람' → '가람의' */
export const of = (word: string) => (word === '나' ? '내' : `${word}의`)

export type NameOf = (id: SeatId) => string

export const nameList = (ids: SeatId[], nameOf: NameOf) => ids.map(nameOf).join(', ')

/** 기록 한 줄. 적을 필요가 없는 일이면 null. 비밀(secret)은 볼 수 있는 사람에게만 들어 있다. */
export function describe(event: GameEvent, me: SeatId | null, nameOf: NameOf): string | null {
  switch (event.t) {
    case 'deal':
      return '카드를 나눴어요.'
    case 'pair':
      return `${josa(nameOf(event.by), '이/가')} ${BREADS[event.card]} 한 쌍을 맞췄어요.${
        event.gift ? (event.secret ? ` ${josa(ITEMS[event.secret].name, '을/를')} 얻었어요!` : ' 아이템도 얻었어요.') : ''}`
    case 'keep': {
      const { by, from, secret } = event
      if (secret === THIEF) return by === me ? `${nameOf(from)}에게서 빵도둑을 뽑았어요!` : `${josa(nameOf(by), '이/가')} 내 빵도둑을 가져갔어요!`
      if (secret !== undefined && by === me) return `${nameOf(from)}에게서 ${josa(BREADS[secret], '을/를')} 뽑았어요.`
      return `${josa(nameOf(by), '이/가')} ${of(nameOf(from))} 카드를 가져갔어요.`
    }
    case 'escape':
      return `${josa(nameOf(event.who), '이/가')} ${event.place}등으로 탈출했어요!`
    case 'say':
      return `${nameOf(event.who)}: ${event.text}`
    case 'item': {
      const { by, to, item, secret } = event
      const used = `${josa(nameOf(by), '이/가')} ${josa(ITEMS[item].name, '을/를')} 썼어요.`
      if (item === 'cctv' && secret) return `CCTV로 봤더니 ${josa(nameOf(to!), '은/는')} 빵도둑을 쥐고 ${secret.hit ? '있어요!' : '있지 않아요.'}`
      if (item === 'peek' && secret?.card !== undefined) return `돋보기로 본 ${of(nameOf(to!))} 카드는 ${josa(BREADS[secret.card], '이에요/예요')}.`
      if (item === 'gift' && secret?.card !== undefined && secret.got !== undefined) {
        const [gave, got] = by === me ? [secret.card, secret.got] : [secret.got, secret.card]
        return `선물 상자: ${josa(BREADS[gave], '을/를')} 주고 ${josa(BREADS[got], '을/를')} 받았어요.`
      }
      return to && item !== 'backdoor' ? `${used} 상대는 ${nameOf(to)}!` : used
    }
    case 'report':
      return event.hit
        ? `${of(nameOf(event.by))} 신고가 맞았어요! ${josa(nameOf(event.who), '이/가')} 빵도둑을 쥐고 있어요.`
        : `${of(nameOf(event.by))} 신고가 빗나갔어요. ${josa(nameOf(event.who), '은/는')} 억울해요.`
    case 'happening':
      return event.kind === 'tip' && event.who
        ? `제보 전화: 빵도둑은 ${nameList(event.who, nameOf)} 중에 있어요!`
        : `${HAPPENINGS[event.kind].name}: ${HAPPENINGS[event.kind].text}`
    case 'closing':
      return '마감 시간이에요. 이제 턴마다 빵이 한 쌍씩 팔려 나가요.'
    case 'sold':
      return `${BREADS[event.card]} 한 쌍이 팔려 나갔어요.`
    case 'duel':
      return `${nameOf(event.who[0])} 대 ${nameOf(event.who[1])}, 최후의 대결!`
    case 'away':
      return `${josa(nameOf(event.who), '이/가')} 자리를 비워서 AI가 대신 둬요.`
    case 'back':
      return `${josa(nameOf(event.who), '이/가')} 돌아왔어요.`
    case 'takeover':
      return `${josa(event.name, '이/가')} AI의 자리를 이어받았어요.`
    case 'over':
      return `빵도둑은 ${nameOf(event.thief)}!`
    default:
      return null
  }
}
