// 게임을 움직이는 두 가지: 사람의 동작(act)과 흘러간 시간(tick). 그리고 자리마다 보여 줄 모습(viewFor).
import { botPick } from './bot.ts'
import { FACES, LINES } from './content.ts'
import {
  activePlayers, advance, aimAt, beginTurn, closingTurn, drawCard, flip, isAuto, openIndexes, player, playItem, PROBES,
  push, report, reportBlock, restartTimer, resume, thiefHolder,
} from './rules.ts'
import { pickOne, type Rng } from './temper.ts'
import {
  THIEF,
  type Action, type Face, type Game, type GameEvent, type GameView, type Player, type PlayerView, type ResultRow, type SeatId,
} from './types.ts'

const CHAT_GAP = 900
/** 이만큼 연달아 시간을 넘기면 자리를 비운 것으로 보고 AI가 대신 둔다 */
const MISSES = 2

/** 정해진 시각(due)이 됐으면 다음으로 넘긴다. 바뀐 것이 있으면 true */
export function tick(g: Game, now: number, rng: Rng): boolean {
  if (g.due === 0 || now < g.due) return false
  switch (g.step) {
    case 'deal':
      beginTurn(g, player(g, g.picker), now, rng)
      break
    case 'show':
      if (g.after === 'pick') resume(g, now, rng)
      else advance(g, now, rng, g.after === 'turn')
      break
    case 'peel':
      flip(g, now, rng)
      break
    case 'pick': {
      const picker = player(g, g.picker)
      if (isAuto(picker)) botPick(g, now, rng)
      else timeOver(g, picker, now, rng)
      break
    }
  }
  return true
}

function timeOver(g: Game, picker: Player, now: number, rng: Rng) {
  picker.missed++
  if (picker.missed >= MISSES) {
    picker.away = true
    push(g, now, { t: 'away', who: picker.id })
  }
  // 짚어 둔 카드가 있으면 그것을, 없으면 아무거나 뽑는다
  const open = openIndexes(g)
  const aimed = g.aim === null ? -1 : player(g, g.target).hand.indexOf(g.aim)
  drawCard(g, open.includes(aimed) ? aimed : pickOne(rng, open), now, rng)
  g.due = Math.min(g.due, now + 4000) // 이미 오래 기다렸으니 뒤집기는 짧게 준다
}

/** 사람의 동작. 할 수 없으면 까닭을 돌려주고 아무것도 바꾸지 않는다. */
export function act(g: Game, seat: SeatId, action: Action, now: number, rng: Rng): string | null {
  const me = g.players.find((p) => p.id === seat)
  if (!me) return '이 게임에 참가하고 있지 않아요.'
  const error = perform(g, me, action, now, rng)
  if (error) return error

  me.missed = 0
  if (me.away) {
    me.away = false
    push(g, now, { t: 'back', who: me.id })
    restartTimer(g, me, now)
  }
  return null
}

function perform(g: Game, me: Player, action: Action, now: number, rng: Rng): string | null {
  switch (action.type) {
    case 'aim':
    case 'draw':
    case 'item':
    case 'report':
      if (g.step !== 'pick' || g.picker !== me.id) return '지금은 내가 고를 차례가 아니에요.'
  }

  switch (action.type) {
    case 'aim':
    case 'draw':
      if (!openIndexes(g).includes(action.index)) return '고를 수 없는 카드예요.'
      if (action.type === 'aim') aimAt(g, action.index, now, rng)
      else drawCard(g, action.index, now, rng)
      return null

    case 'item':
      return playItem(g, me, action, now, rng)

    case 'report': {
      const block = reportBlock(g, me)
      if (block) return block
      const who = g.players.find((p) => p.id === action.who && p !== me && p.place === 0)
      if (!who) return '신고할 사람을 골라 주세요.'
      report(g, me, who, now, rng)
      return null
    }

    case 'flip':
      if (g.step !== 'peel' || g.picker !== me.id) return '뒤집을 카드가 없어요.'
      flip(g, now, rng)
      return null

    case 'face':
      if (!Object.hasOwn(FACES, action.face)) return '없는 표정이에요.'
      me.face = action.face
      me.faceAt = now
      if (g.step === 'pick' && g.target === me.id && g.aim !== null) {
        g.probes.find((probe) => probe.card === g.aim)!.face = action.face
        // 내 카드를 고르던 AI는 표정을 보자마자 반응한다
        if (isAuto(player(g, g.picker))) g.due = Math.min(g.due, now + 900)
      }
      return null

    case 'say':
    case 'toss':
      if (now - me.chatAt < CHAT_GAP) return '조금만 천천히요!'
      if (action.type === 'say') {
        const text = Number.isInteger(action.line) ? LINES[action.line] : undefined
        if (!text) return '없는 말이에요.'
        push(g, now, { t: 'say', who: me.id, text })
      } else {
        if (!g.players.some((p) => p.id === action.to && p !== me)) return '던질 사람을 골라 주세요.'
        push(g, now, { t: 'toss', by: me.id, to: action.to })
      }
      me.chatAt = now
      return null

    case 'bait':
      if (action.card !== null && !me.hand.includes(action.card)) return '내 손에 없는 카드예요.'
      me.bait = action.card
      return null

    case 'arrange': {
      // 아이템이나 신고를 보여 준 뒤 이어서 고를 때도 마찬가지다
      if (g.target === me.id && (g.step === 'pick' || (g.step === 'show' && g.after === 'pick'))) return '누가 고르는 동안에는 순서를 바꿀 수 없어요.'
      const same = Array.isArray(action.hand) && action.hand.length === me.hand.length
        && new Set(action.hand).size === me.hand.length
        && me.hand.every((card) => action.hand.includes(card))
      if (!same) return '카드가 바뀌었어요. 다시 해 주세요.'
      me.hand = [...action.hand]
      return null
    }

    case 'bet':
      if (me.place === 0) return '탈출한 다음에 예측할 수 있어요.'
      if (me.bet) return '예측은 한 번만 할 수 있어요.'
      if (activePlayers(g).length < 2 || g.players.find((p) => p.id === action.who)?.place !== 0) return '아직 남아 있는 사람을 골라 주세요.'
      me.bet = action.who
      return null

    case 'back':
      return null

    case 'skip': {
      const people = g.players.filter((p) => !p.bot)
      if (g.step === 'over' || people.length > 1 || me.place === 0) return '지금은 건너뛸 수 없어요.'
      // 남은 것은 AI뿐이라 사람을 기다리느라 멈출 일이 없다
      let at = now
      while (g.due !== 0) {
        at = Math.max(at, g.due)
        tick(g, at, rng)
      }
      // 건너뛴 만큼 시각을 앞당겨서 방금 끝난 판으로 만든다. 그대로 두면 범인 공개가 그만큼 늦게 나온다.
      for (const event of g.log) event.at -= at - now
      for (const p of g.players) p.faceAt -= at - now
      return null
    }
  }
  return '알 수 없는 동작이에요.'
}

// ─── 보여 주기 ───

export function pointsOf(g: Game, p: Player): number {
  const beaten = g.players.length - p.place
  return beaten + p.tally.caught * 2 + Math.min(p.tally.passes, 3) + (betHit(g, p) ? 1 : 0)
}

const betHit = (g: Game, p: Player) => p.bet !== null && player(g, p.bet).place === g.players.length

/**
 * 한 자리에서 보이는 게임. 숨은 카드는 여기서 걸러진다. 일어난 일은 since번 다음 것만 담는다.
 * Game을 그대로 내보내지 말 것. 새 값을 넣을 때는 남이 봐도 되는지 먼저 따진다(thief.test.ts의 '정보 누출').
 */
export function viewFor(g: Game, seat: SeatId | null, since = 0): GameView {
  const me = g.players.find((p) => p.id === seat) ?? null
  const target = player(g, g.target)
  const over = g.step === 'over'
  const picking = me !== null && g.picker === me.id
  const seesThief = over || (me !== null && me.place > 0 && me.bet !== null)
  const spot = (p: Player, card: number | null) => (card === null ? null : p.hand.indexOf(card))

  return {
    mode: g.mode, timed: g.timed, gold: g.gold, dir: g.dir, turn: g.turn,
    picker: g.picker, target: g.target, step: g.step, due: g.due, oven: g.oven, tip: g.tip, pile: g.pile,
    closing: g.closing, closingIn: Math.max(0, closingTurn(g) - g.turn), duel: g.duel,
    aim: spot(target, g.aim),
    probesLeft: Math.max(0, PROBES - g.probes.length),
    faces: picking ? g.probes.flatMap(({ card, face }): [number, Face][] => (face ? [[target.hand.indexOf(card), face]] : [])) : [],
    peeked: picking ? g.peeked.map((card): [number, number] => [target.hand.indexOf(card), card]) : [],
    held: g.held && { from: g.held.from, card: picking || g.held.from === seat ? g.held.card : null },
    players: g.players.map((p): PlayerView => ({
      id: p.id, name: p.name, animal: p.animal, temper: p.bot ? p.temper : null, bot: p.bot, away: p.away,
      count: p.hand.length, items: p.items.length, place: p.place, face: p.face, faceAt: p.faceAt,
      bait: spot(p, p.bait),
      tray: p.tray && p.tray.map((card) => p.hand.indexOf(card)).sort((a, b) => a - b),
      wanted: p.wanted ? p.hand.indexOf(THIEF) : null,
      reported: p.reported,
    })),
    log: g.log.filter((event) => event.n > since).map((event) => publicEvent(event, seat)),
    me: me && {
      hand: me.hand, items: me.items, bait: me.bait, tray: me.tray,
      itemUsed: g.itemUsed && picking,
      reportBlock: reportBlock(g, me),
      intel: me.intel, bet: me.bet,
    },
    thiefAt: seesThief ? thiefHolder(g)?.id ?? (g.held ? g.picker : null) : null,
    result: over
      ? {
          trail: g.trail,
          rows: [...g.players].sort((a, b) => a.place - b.place).map((p): ResultRow => ({
            id: p.id, place: p.place, points: pointsOf(g, p), thief: p.place === g.players.length, betHit: betHit(g, p), tally: p.tally,
          })),
        }
      : null,
  }
}

/** 볼 수 없는 사람에게는 비밀을 빼고 보낸다. 누가 볼 수 있는지(see)도 단서가 되므로 함께 뺀다. */
function publicEvent(event: GameEvent, seat: SeatId | null): GameEvent {
  if (!event.see) return event
  const { see, ...rest } = event
  if (seat !== null && see.includes(seat)) return rest as GameEvent
  if ('secret' in rest) delete rest.secret
  return rest as GameEvent
}
