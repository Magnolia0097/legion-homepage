// AI가 자기 턴에 하는 판단. 사람과 똑같이 자기 손과 공개된 것만 보고 정한다. 남의 손을 들여다보는 코드를 넣지 말 것.
import { BOT_LINES } from './content.ts'
import {
  activePlayers, aimAt, drawCard, isAuto, openIndexes, pace, player, playItem, push, report, reportBlock,
  type ItemUse,
} from './rules.ts'
import { chance, pickOne, readFace, TRUST, type Rng } from './temper.ts'
import { THIEF, type Face, type Game, type Player, type Temper } from './types.ts'

/** 이런 표정을 지은 사람은 의심을 산다. 사람도 마찬가지라, 아무 때나 놀라면 신고당하기 쉽다. */
const UNEASY: Face[] = ['shock', 'nervous', 'cry']

/** 자리를 비운 사람을 대신할 때는 티 나지 않게 무덤덤하게 둔다 */
const temperOf = (p: Player): Temper => (p.bot ? p.temper : 'poker')

/** AI(또는 자리를 비운 사람)의 고르기를 한 단계 진행한다: 신고·아이템 → 카드 짚기(몇 번) → 뽑기 */
export function botPick(g: Game, now: number, rng: Rng) {
  const me = player(g, g.picker)
  const target = player(g, g.target)

  if (!g.botReady) {
    g.botReady = true
    if (me.bot && !g.duel && (tryReport(g, me, now, rng) || tryItem(g, me, now, rng))) return
  }

  const options = safeIndexes(g, me)
  if (g.aim === null || (options.length > 1 && doubts(g, me, target, now, rng))) {
    const untouched = options.filter((i) => !g.probes.some((probe) => probe.card === target.hand[i]))
    if (untouched.length > 0) {
      aimAt(g, chooseAim(me, target, untouched, rng), now, rng)
      // 사람에게는 표정을 지을 시간을 준다
      g.due = now + (isAuto(target) ? pace(g, 750) : 2300)
      return
    }
  }

  const index = target.hand.indexOf(g.aim!)
  drawCard(g, options.includes(index) ? index : pickOne(rng, options), now, rng)
}

/** 뽑아도 되는 자리. 돋보기나 수배로 빵도둑인 줄 아는 카드는 뺀다. 그것뿐이면 어쩔 수 없다. */
function safeIndexes(g: Game, me: Player): number[] {
  const target = player(g, g.target)
  const open = openIndexes(g)
  const known = g.peeked.find((card) => me.hand.includes(card))
  if (known !== undefined && open.includes(target.hand.indexOf(known))) return [target.hand.indexOf(known)]
  const seesThief = target.wanted || g.peeked.includes(THIEF)
  const safe = open.filter((i) => !(seesThief && target.hand[i] === THIEF))
  return safe.length > 0 ? safe : open
}

function chooseAim(me: Player, target: Player, options: number[], rng: Rng): number {
  const bait = target.bait === null ? -1 : target.hand.indexOf(target.bait)
  if (options.includes(bait) && options.length > 1) {
    const trust = TRUST[temperOf(me)]
    if (trust === 1 && chance(rng, 0.65)) return bait // 올려 둔 카드를 덥석 문다
    if (trust === -1 && chance(rng, 0.8)) return pickOne(rng, options.filter((i) => i !== bait))
  }
  return pickOne(rng, options)
}

/** 짚은 카드가 찜찜해서 다른 카드로 옮길지 */
function doubts(g: Game, me: Player, target: Player, now: number, rng: Rng): boolean {
  const reacted = !isAuto(target) && target.faceAt >= g.aimAt
  const trusts = reacted ? readFace(temperOf(me), target.face, rng) : null
  if (g.probes.length >= (isAuto(target) ? 2 : 3)) return false
  if (trusts !== null) {
    talk(g, me, trusts ? 'take' : 'doubt', now, rng)
    return !trusts
  }
  const moves = chance(rng, 0.3)
  if (!moves && chance(rng, 0.2)) talk(g, me, 'take', now, rng)
  return moves
}

function talk(g: Game, p: Player, moment: 'think' | 'doubt' | 'take', now: number, rng: Rng) {
  if (p.bot && !p.away) push(g, now, { t: 'say', who: p.id, text: pickOne(rng, BOT_LINES[p.temper][moment]) })
}

/** 가장 의심스러운 사람과 그 확신 */
function suspect(g: Game, me: Player, now: number): { who: Player; sure: number } {
  const others = activePlayers(g).filter((p) => p !== me)
  const freshTip = g.tip && g.turn - g.tip.turn <= others.length ? g.tip.who : null
  const freshIntel = me.intel && g.turn - me.intel.turn <= 1 ? me.intel : null
  const weights = others.map((p) => {
    if (freshIntel?.who === p.id) return freshIntel.hit ? 100 : 0.05
    let weight = UNEASY.includes(p.face) && now - p.faceAt < 25_000 ? 2.2 : 1
    if (freshTip) weight *= freshTip.includes(p.id) ? 3 : 0.25
    return weight
  })
  const top = Math.max(...weights)
  return { who: others[weights.indexOf(top)], sure: top / weights.reduce((a, b) => a + b, 0) }
}

function tryReport(g: Game, me: Player, now: number, rng: Rng): boolean {
  if (reportBlock(g, me)) return false
  const { who, sure } = suspect(g, me, now)
  if (sure < 0.4 || !chance(rng, sure * 0.55)) return false
  report(g, me, who, now, rng)
  return true
}

function tryItem(g: Game, me: Player, now: number, rng: Rng): boolean {
  if (g.mode !== 'party' || me.items.length === 0 || !chance(rng, 0.6)) return false
  const use = planItem(g, me, now, rng)
  return use !== null && playItem(g, me, use, now, rng) === null
}

/** 지금 쓸 만한 아이템을 고른다 */
function planItem(g: Game, me: Player, now: number, rng: Rng): ItemUse | null {
  const target = player(g, g.target)
  const others = activePlayers(g).filter((p) => p !== me)
  const holds = me.hand.includes(THIEF)
  const safe = me.hand.filter((card) => card !== THIEF)

  for (const item of new Set(me.items)) {
    switch (item) {
      case 'gift':
        if (holds) return { item, to: pickOne(rng, others).id, card: THIEF }
        if (chance(rng, 0.15)) return { item, to: pickOne(rng, others).id, card: pickOne(rng, me.hand) }
        break
      case 'tray':
        if (me.hand.length < 3) break
        if (holds) return { item, cards: [THIEF, pickOne(rng, safe)] }
        // 빵도둑이 없어도 있는 척 내놓을 때가 있다
        if (chance(rng, 0.15)) return { item, cards: safe.slice(0, 2) }
        break
      case 'closed':
        if (target.hand.length <= 2 || target.wanted || chance(rng, 0.2)) return { item }
        break
      case 'cctv':
        if (!me.touched && !me.reported) return { item, to: suspect(g, me, now).who.id }
        break
      case 'peek':
        if (chance(rng, 0.7)) return { item, index: pickOne(rng, openIndexes(g)) }
        break
      case 'tongs': {
        const choices = others.filter((p) => p !== target)
        if (choices.length > 0 && (target.wanted || chance(rng, 0.4))) return { item, to: pickOne(rng, choices).id }
        break
      }
      case 'backdoor':
        if (target.wanted || chance(rng, 0.3)) return { item }
        break
    }
  }
  return null
}
