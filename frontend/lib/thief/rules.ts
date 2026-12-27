// 도둑잡기의 규칙: 나눠 갖기, 턴의 흐름, 신고, 아이템, 사건.
// 시각(now)과 난수(rng)는 밖에서 받는다. 그래야 같은 판을 그대로 다시 돌려 시험할 수 있다.
import { BOT_LINES, BREADS, ITEM_IDS, type Moment } from './content.ts'
import { chance, mood, pickOne, reaction, type Rng } from './temper.ts'
import {
  THIEF,
  type Animal, type Card, type Game, type Happening, type Item, type Mode, type NewEvent,
  type Player, type SeatId, type Temper, type TrailWay,
} from './types.ts'

/** 사람이 둘 이상일 때의 제한 시간. 여섯 명부터는 차례가 늦게 돌아오므로 조금 빠르게 고른다. */
const pickLimit = (g: Game) => (activePlayers(g).length > 5 ? 18_000 : 25_000)
const PEEL_LIMIT = 12_000
/** 한 턴에 표정을 떠볼 수 있는 횟수 */
export const PROBES = 3
export const MAX_ITEMS = 3
export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 10

/** 인원수마다 쓰는 빵의 가짓수. 한 사람이 서너 장으로 시작하게 맞췄다. */
const KINDS: Record<number, number> = { 3: 10, 4: 11, 5: 12, 6: 13, 7: 14, 8: 15, 9: 16, 10: 17 }

/**
 * 마감이 시작되는 턴. 사람이 많으면 짝이 잘 안 맞아 끝없이 길어지는데, 마감이 판 길이를 붙잡아 준다.
 * 이 규칙이 없으면 열 명이 할 때 평균 200턴이 걸린다.
 */
export const closingTurn = (g: Game) => g.players.length * 6 + 6

const LOG_SIZE = 60

export interface SeatInit { id: SeatId; name: string; animal: Animal; temper: Temper; bot: boolean }

// ─── 찾기 ───

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function player(g: Game, id: SeatId): Player {
  const found = g.players.find((p) => p.id === id)
  if (!found) throw new Error(`없는 자리: ${id}`)
  return found
}

export const activePlayers = (g: Game) => g.players.filter((p) => p.place === 0)
/** 지금 AI가 움직이는 자리인가 */
export const isAuto = (p: Player) => p.bot || p.away
export const thiefHolder = (g: Game) => g.players.find((p) => p.hand.includes(THIEF)) ?? null

/** 도는 방향으로 다음에 있는, 아직 게임 중인 사람 */
export function nextFrom(g: Game, id: SeatId): Player {
  const size = g.players.length
  let i = g.players.findIndex((p) => p.id === id)
  do { i = (i + g.dir + size) % size } while (g.players[i].place !== 0)
  return g.players[i]
}

/** 지금 뽑을 수 있는 카드의 자리. 쟁반이 놓였으면 그 위의 카드뿐이다. */
export function openIndexes(g: Game): number[] {
  const { hand, tray } = player(g, g.target)
  const all = hand.map((_, i) => i)
  return tray ? all.filter((i) => tray.includes(hand[i])) : all
}

/** 신고할 수 없는 까닭. 할 수 있으면 null */
export function reportBlock(g: Game, p: Player): string | null {
  if (g.mode !== 'party') return '클래식에서는 신고하지 않아요.'
  if (p.reported) return '신고는 한 판에 한 번만 할 수 있어요.'
  if (p.touched) return '빵도둑을 만져 본 사람은 공범이라 신고할 수 없어요.'
  if (activePlayers(g).length < 3) return '세 명 이상 남았을 때만 신고할 수 있어요.'
  // 이게 없으면 한 사람이 잡은 도둑을 다음 사람도 신고해서 공짜로 점수를 얻는다
  if (thiefHolder(g)?.wanted) return '빵도둑은 이미 들켰어요. 다른 사람에게 넘어간 다음에 신고할 수 있어요.'
  return null
}

// ─── 작은 동작 ───

export function push(g: Game, now: number, event: NewEvent) {
  g.seq++
  g.log.push({ ...event, n: g.seq, at: now })
  if (g.log.length > LOG_SIZE) g.log.splice(0, g.log.length - LOG_SIZE)
}

/** AI끼리 두는 동안에는 사람이 많을수록 빨리 넘긴다. 지켜보는 시간이 길어지지 않게 한다. */
export function pace(g: Game, ms: number): number {
  const watching = g.players.some((p) => !isAuto(p) && p.place === 0)
  if (!watching) return ms * 0.45
  const left = activePlayers(g).length
  return ms * (left >= 8 ? 0.55 : left >= 6 ? 0.7 : left === 5 ? 0.85 : 1)
}

function show(g: Game, until: number, after: Game['after']) {
  g.step = 'show'
  g.due = until
  g.after = after
}

/** 카드가 손을 떠난다 */
function lose(p: Player, card: Card) {
  p.hand.splice(p.hand.indexOf(card), 1)
  if (p.bait === card) p.bait = null
  if (p.tray?.includes(card)) p.tray = null
  if (card === THIEF) p.wanted = false
}

function earnItem(g: Game, p: Player, rng: Rng): Item | null {
  if (g.mode !== 'party' || g.duel || p.items.length >= MAX_ITEMS) return null
  const item = pickOne(rng, ITEM_IDS)
  p.items.push(item)
  return item
}

/** 카드를 받는다. 짝이 있으면 둘 다 버리고, 없으면 아무 데나 끼워 넣는다(끝에 두면 새 카드인 것이 티가 난다). */
function receive(g: Game, p: Player, card: Card, how: TrailWay, now: number, rng: Rng): boolean {
  if (card === THIEF) {
    p.touched = true
    g.trail.push({ who: p.id, turn: g.turn, how })
  } else if (p.hand.includes(card)) {
    lose(p, card)
    p.tally.pairs++
    g.pile.push(card)
    const item = g.gold.includes(card) ? earnItem(g, p, rng) : null
    push(g, now, item
      ? { t: 'pair', by: p.id, card, gift: true, secret: item, see: [p.id] }
      : { t: 'pair', by: p.id, card, gift: false })
    return true
  }
  p.hand.splice(Math.floor(rng() * (p.hand.length + 1)), 0, card)
  return false
}

/** 손이 비었으면 탈출한다 */
function escapeIfEmpty(g: Game, p: Player, now: number, rng: Rng): boolean {
  if (p.place !== 0 || p.hand.length > 0) return false
  p.place = g.players.filter((q) => q.place !== 0).length + 1
  p.tray = null
  push(g, now, { t: 'escape', who: p.id, place: p.place })
  feel(g, p, 'escape', now, rng)
  return true
}

/** AI라면 표정을 짓고 가끔 한마디 한다 */
export function feel(g: Game, p: Player, moment: Moment, now: number, rng: Rng) {
  if (!p.bot || p.away) return
  const { face, text } = mood(p.temper, moment, rng)
  p.face = face
  p.faceAt = now
  if (text) push(g, now, { t: 'say', who: p.id, text })
}

// ─── 시작 ───

/** seq: 같은 방의 지난 판에서 이어지는 사건 번호. 화면이 어디까지 봤는지를 번호 하나로 알 수 있게 한다. */
export function createGame(
  seats: SeatInit[], { mode, timed, seq = 0 }: { mode: Mode; timed: boolean; seq?: number }, now: number, rng: Rng,
): Game {
  const players = shuffle(seats, rng).map((seat): Player => ({
    ...seat,
    away: false, missed: 0, hand: [], items: [], place: 0,
    face: 'calm', faceAt: now, chatAt: 0, bait: null, tray: null,
    wanted: false, touched: false, reported: false, intel: null, bet: null,
    tally: { pairs: 0, passes: 0, caught: 0 },
  }))
  const kinds = shuffle(BREADS.map((_, i) => i).slice(1), rng).slice(0, KINDS[players.length])

  // 나눠 가진 뒤 짝은 바로 버린다. 카드가 두 장도 안 남는 사람이 생기면 다시 나눈다.
  let hands: Card[][]
  let pairs: Card[][]
  do {
    const deck = shuffle([THIEF, ...kinds, ...kinds], rng)
    const dealt = players.map((_, seat) => deck.filter((_, i) => i % players.length === seat))
    pairs = dealt.map((cards) => cards.filter((card, i) => cards.indexOf(card) !== i))
    hands = dealt.map((cards, seat) => cards.filter((card) => !pairs[seat].includes(card)))
  } while (hands.some((hand) => hand.length < 2))

  const first = pickOne(rng, players)
  const g: Game = {
    mode, timed, players,
    gold: mode === 'party' ? kinds.slice(0, Math.ceil(kinds.length / 3)) : [],
    dir: 1, turn: 0, picker: first.id, target: first.id,
    step: 'deal', due: now + 4200, after: 'pick', closing: false, duel: false,
    aim: null, aimAt: 0, probes: [], peeked: [], itemUsed: false, botReady: false, held: null,
    tip: null, oven: players.length + 1, pile: pairs.flat(), trail: [], seq, log: [],
  }
  players.forEach((p, seat) => {
    p.hand = hands[seat]
    if (mode === 'party') p.items = [pickOne(rng, ITEM_IDS)]
    if (p.hand.includes(THIEF)) {
      p.touched = true
      g.trail.push({ who: p.id, turn: 0, how: 'deal' })
    }
  })
  push(g, now, { t: 'deal', pairs: Object.fromEntries(players.map((p, seat) => [p.id, pairs[seat]])) })
  return g
}

// ─── 턴의 흐름 ───

/** 고르기를 시작하거나, 아이템과 신고를 쓴 뒤 이어서 고른다 */
export function startPick(g: Game, now: number) {
  const picker = player(g, g.picker)
  g.step = 'pick'
  g.due = isAuto(picker) ? now + pace(g, 900) : g.timed ? now + pickLimit(g) : 0
}

/** 자리에 막 돌아왔거나 새로 앉은 사람의 차례라면 시간을 처음부터 다시 준다 */
export function restartTimer(g: Game, p: Player, now: number) {
  if (g.picker !== p.id) return
  if (g.step === 'pick') startPick(g, now)
  if (g.step === 'peel') g.due = g.timed ? now + PEEL_LIMIT : 0
}

export function beginTurn(g: Game, picker: Player, now: number, rng: Rng) {
  g.turn++
  g.picker = picker.id
  g.aim = null
  g.probes = []
  g.peeked = []
  g.itemUsed = false
  g.botReady = false
  setTarget(g, nextFrom(g, picker.id), rng)
  push(g, now, { t: 'turn', by: g.picker, from: g.target })
  startPick(g, now)
}

function setTarget(g: Game, target: Player, rng: Rng) {
  g.target = target.id
  g.aim = null
  g.probes = []
  g.peeked = []
  if (isAuto(target)) target.bait = target.bot ? botBait(target, rng) : null
}

/** AI가 뽑힐 차례가 되면 성격에 따라 카드 한 장을 슬쩍 올려 둔다 */
function botBait(p: Player, rng: Rng): Card | null {
  const holds = p.hand.includes(THIEF)
  const safe = p.hand.filter((card) => card !== THIEF)
  switch (p.temper) {
    case 'honest':
      return holds && chance(rng, 0.4) ? THIEF : null
    case 'sly':
      return chance(rng, 0.4) ? (holds ? THIEF : pickOne(rng, p.hand)) : null
    case 'bluffer':
      // 올려 둔 카드는 의심받기 마련이니, 안전한 카드를 올려 피하게 만든다
      return chance(rng, 0.6) && safe.length > 0 ? pickOne(rng, safe) : null
    case 'prankster':
      return chance(rng, 0.5) ? pickOne(rng, p.hand) : null
    default:
      return null
  }
}

/**
 * 한 턴이 끝났다. 끝났는지, 대결인지, 마감이나 사건이 있는지 차례로 살핀 뒤 다음 사람에게 넘긴다.
 * 사건을 보여 준 다음에 다시 부를 때는 calm으로 불러 사건이 연달아 터지지 않게 한다.
 */
export function advance(g: Game, now: number, rng: Rng, calm = false) {
  const active = activePlayers(g)
  if (active.length <= 1) return finish(g, now)
  if (active.length === 2 && !g.duel) {
    g.duel = true
    active.forEach((p) => { p.tray = null }) // 대결에는 아이템이 끼어들지 않는다
    push(g, now, { t: 'duel', who: active.map((p) => p.id) })
    return show(g, now + 2800, 'next')
  }
  if (!calm && !g.duel) {
    if (!g.closing && g.turn >= closingTurn(g)) {
      g.closing = true
      push(g, now, { t: 'closing' })
      return show(g, now + 2600, 'turn')
    }
    if (g.closing) {
      sellPair(g, now, rng)
      return show(g, now + 1500, 'turn')
    }
    if (g.mode === 'party' && --g.oven <= 0) {
      g.oven = active.length + 2
      happen(g, now, rng)
      return show(g, now + 3600, 'turn')
    }
  }
  beginTurn(g, nextFrom(g, g.picker), now, rng)
}

/** 아직 손에 남은 빵 한 쌍이 팔려 나간다 */
function sellPair(g: Game, now: number, rng: Rng) {
  const active = activePlayers(g)
  const card = pickOne(rng, active.flatMap((p) => p.hand).filter((c) => c !== THIEF))
  const owners = active.filter((p) => p.hand.includes(card))
  owners.forEach((p) => lose(p, card))
  g.pile.push(card)
  push(g, now, { t: 'sold', card, who: owners.map((p) => p.id) })
  owners.forEach((p) => escapeIfEmpty(g, p, now, rng))
}

/** 신고나 아이템이 끝난 뒤 하던 턴으로 돌아간다. 그사이 누가 탈출했으면 상대를 다시 정한다. */
export function resume(g: Game, now: number, rng: Rng) {
  if (player(g, g.picker).place !== 0 || activePlayers(g).length < 2) return advance(g, now, rng)
  if (player(g, g.target).place !== 0) setTarget(g, nextFrom(g, g.picker), rng)
  startPick(g, now)
}

function finish(g: Game, now: number) {
  const thief = activePlayers(g)[0]
  thief.place = g.players.length
  g.step = 'over'
  g.due = 0
  push(g, now, { t: 'over', thief: thief.id })
}

/** 카드를 짚어 표정을 떠본다. 상대가 AI면 성격대로 반응한다. 사람의 표정은 지을 때 적는다(engine.ts의 'face'). */
export function aimAt(g: Game, index: number, now: number, rng: Rng) {
  const target = player(g, g.target)
  const card = target.hand[index]
  g.aim = card
  g.aimAt = now
  const seen = g.probes.find((probe) => probe.card === card)
  // 같은 카드를 다시 짚으면 같은 표정이다. 여러 번 짚어 속마음을 캐낼 수는 없다.
  const nth = g.probes.length + 1
  const face = seen?.face ?? (nth > PROBES || !target.bot
    ? null
    : reaction(target.temper, { holds: target.hand.includes(THIEF), on: card === THIEF, nth }, rng))
  if (!seen) g.probes.push({ card, face })
  if (!isAuto(target)) return
  target.face = face ?? 'calm'
  target.faceAt = now
  if (!seen && nth <= PROBES && target.bot && chance(rng, 0.25)) {
    push(g, now, { t: 'say', who: target.id, text: pickOne(rng, BOT_LINES[target.temper].watched) })
  }
}

/** 상대 손에서 한 장을 빼 온다. 뒤집기 전까지 무엇인지는 뽑은 사람과 뽑힌 사람만 안다. */
export function drawCard(g: Game, index: number, now: number, rng: Rng) {
  const picker = player(g, g.picker)
  const target = player(g, g.target)
  const card = target.hand[index]
  lose(target, card)
  target.bait = null
  target.tray = null
  if (card === THIEF) target.tally.passes++
  g.held = { card, from: target.id }
  g.aim = null
  g.probes = []
  g.step = 'peel'
  g.due = isAuto(picker) ? now + pace(g, 1100) : g.timed ? now + PEEL_LIMIT : 0
  push(g, now, { t: 'draw', by: picker.id, from: target.id, index, secret: card, see: [picker.id, target.id] })
  escapeIfEmpty(g, target, now, rng)
}

/** 뽑은 카드를 뒤집는다 */
export function flip(g: Game, now: number, rng: Rng) {
  if (!g.held) return
  const { card, from } = g.held
  const picker = player(g, g.picker)
  const giver = player(g, from)
  g.held = null
  const paired = receive(g, picker, card, 'draw', now, rng)
  if (!paired) {
    push(g, now, { t: 'keep', by: picker.id, from, secret: card, see: [picker.id, from] })
  }
  feel(g, picker, paired ? 'pair' : card === THIEF ? 'gotThief' : 'keep', now, rng)
  // 뽑힌 쪽의 반응은 뒤집은 다음에 나온다. 먼저 나오면 쪼는 재미가 없어진다.
  if (card === THIEF) feel(g, giver, 'lostThief', now, rng)
  else if (giver.temper === 'bluffer' && giver.place === 0 && chance(rng, 0.25)) feel(g, giver, 'lostThief', now, rng)
  const out = escapeIfEmpty(g, picker, now, rng)
  show(g, now + pace(g, paired ? 1500 : 1000) + (out ? 1000 : 0), 'next')
}

// ─── 신고 ───

/**
 * 맞히면: 상대의 빵도둑 카드가 모두에게 보이고, 신고한 사람의 카드 한 장이 그 짝과 함께 사라진다.
 * 틀리면: 억울한 상대가 자기 카드 한 장을 신고한 사람에게 떠넘긴다.
 */
export function report(g: Game, me: Player, who: Player, now: number, rng: Rng) {
  me.reported = true
  const hit = who.hand.includes(THIEF)
  if (hit) {
    who.wanted = true
    me.tally.caught++
    const card = pickOne(rng, me.hand)
    const twin = g.players.find((p) => p !== me && p.hand.includes(card))!
    lose(me, card)
    lose(twin, card)
    g.pile.push(card)
    push(g, now, { t: 'report', by: me.id, who: who.id, hit, card, twin: twin.id })
    feel(g, who, 'accused', now, rng)
    escapeIfEmpty(g, me, now, rng)
    escapeIfEmpty(g, twin, now, rng)
  } else {
    const card = pickOne(rng, who.hand)
    lose(who, card)
    push(g, now, { t: 'report', by: me.id, who: who.id, hit, secret: card, see: [me.id, who.id] })
    feel(g, who, 'accused', now, rng)
    receive(g, me, card, 'draw', now, rng)
    escapeIfEmpty(g, who, now, rng)
    escapeIfEmpty(g, me, now, rng)
  }
  // 짚거나 들여다본 카드가 상대의 손을 떠났으면 잊는다. 남겨 두면 없는 카드를 뽑으려 하게 된다.
  const { hand } = player(g, g.target)
  if (g.aim !== null && !hand.includes(g.aim)) g.aim = null
  g.probes = g.probes.filter((probe) => hand.includes(probe.card))
  g.peeked = g.peeked.filter((card) => hand.includes(card))
  show(g, now + 5600, 'pick')
}

// ─── 아이템 ───

export interface ItemUse { item: Item; to?: SeatId; index?: number; card?: Card; cards?: Card[] }

/** 아이템을 쓴다. 쓸 수 없으면 까닭을 돌려준다. */
export function playItem(g: Game, me: Player, use: ItemUse, now: number, rng: Rng): string | null {
  const { item } = use
  if (g.mode !== 'party') return '클래식에서는 아이템을 쓰지 않아요.'
  if (g.duel) return '최후의 대결에서는 아이템을 쓸 수 없어요.'
  if (g.itemUsed) return '아이템은 한 턴에 하나만 쓸 수 있어요.'
  if (!me.items.includes(item)) return '가지고 있지 않은 아이템이에요.'

  const other = g.players.find((p) => p.id === use.to && p !== me && p.place === 0)
  const target = player(g, g.target)
  let after: Game['after'] = 'pick'

  switch (item) {
    case 'peek': {
      if (use.index === undefined || !openIndexes(g).includes(use.index)) return '들여다볼 카드를 골라 주세요.'
      const card = target.hand[use.index]
      if (!g.peeked.includes(card)) g.peeked.push(card)
      push(g, now, { t: 'item', by: me.id, item, to: target.id, index: use.index, secret: { card }, see: [me.id] })
      break
    }
    case 'tongs':
      if (!other || other === target) return '지금 상대가 아닌 사람을 골라 주세요.'
      setTarget(g, other, rng)
      push(g, now, { t: 'item', by: me.id, item, to: other.id })
      break
    case 'tray': {
      const cards = [...new Set(Array.isArray(use.cards) ? use.cards : [])]
      if (cards.length !== 2 || cards.some((card) => !me.hand.includes(card))) return '내놓을 카드 두 장을 골라 주세요.'
      if (me.hand.length < 3) return '카드가 세 장 이상일 때만 쓸 수 있어요.'
      me.tray = cards
      push(g, now, { t: 'item', by: me.id, item })
      break
    }
    case 'closed':
      after = 'next'
      push(g, now, { t: 'item', by: me.id, item })
      break
    case 'backdoor':
      g.dir = g.dir === 1 ? -1 : 1
      setTarget(g, nextFrom(g, me.id), rng)
      push(g, now, { t: 'item', by: me.id, item, to: g.target })
      break
    case 'gift': {
      if (!other) return '선물할 사람을 골라 주세요.'
      const { card } = use
      if (card === undefined || !me.hand.includes(card)) return '선물할 카드를 골라 주세요.'
      const got = pickOne(rng, other.hand)
      lose(me, card)
      lose(other, got)
      if (card === THIEF) me.tally.passes++
      if (got === THIEF) other.tally.passes++
      push(g, now, { t: 'item', by: me.id, item, to: other.id, secret: { card, got }, see: [me.id, other.id] })
      receive(g, other, card, 'gift', now, rng)
      receive(g, me, got, 'gift', now, rng)
      escapeIfEmpty(g, me, now, rng)
      escapeIfEmpty(g, other, now, rng)
      if (other === target) {
        // 지금 상대에게 줬으면 처음부터 다시 떠본다. 전에 본 표정을 남겨 두면 내가 준 카드가 어디에 끼워졌는지 드러난다.
        g.aim = null
        g.probes = []
      }
      break
    }
    case 'cctv': {
      if (!other) return '확인할 사람을 골라 주세요.'
      const hit = other.hand.includes(THIEF)
      me.intel = { who: other.id, hit, turn: g.turn }
      push(g, now, { t: 'item', by: me.id, item, to: other.id, secret: { hit }, see: [me.id] })
      break
    }
  }
  me.items.splice(me.items.indexOf(item), 1)
  g.itemUsed = true
  show(g, now + 1900, after)
  return null
}

// ─── 사건 ───

function chooseHappening(g: Game, rng: Rng): Happening {
  const cards = activePlayers(g).reduce((sum, p) => sum + p.hand.length, 0)
  const bag: Happening[] = ['tip', 'tip', 'tip', 'pass', 'pass', 'treat', 'reverse']
  // 카드가 얼마 없을 때 팔려 나가면 손쓸 새도 없이 끝나 버린다
  if (cards >= 9) bag.push('sale', 'sale')
  // 첫 사건은 늘 제보다. 신고할 실마리를 하나는 쥐고 시작한다.
  return g.tip ? pickOne(rng, bag) : 'tip'
}

function happen(g: Game, now: number, rng: Rng) {
  const kind = chooseHappening(g, rng)
  const active = activePlayers(g)
  switch (kind) {
    case 'tip': {
      const holder = thiefHolder(g)!
      const size = Math.max(2, Math.round(active.length * 0.4))
      const others = shuffle(active.filter((p) => p !== holder), rng).slice(0, size - 1)
      const who = g.players.filter((p) => p === holder || others.includes(p)).map((p) => p.id)
      g.tip = { who, turn: g.turn }
      push(g, now, { t: 'happening', kind, who })
      break
    }
    case 'pass': {
      // 다음 차례인 사람부터 도는 순서대로. 동시에 탈출하면 이 순서로 등수를 매긴다.
      const ring = [nextFrom(g, g.picker)]
      while (ring.length < active.length) ring.push(nextFrom(g, ring[ring.length - 1].id))
      const cards = ring.map((p) => pickOne(rng, p.hand))
      push(g, now, { t: 'happening', kind })
      ring.forEach((p, i) => lose(p, cards[i]))
      ring.forEach((_, i) => receive(g, ring[(i + 1) % ring.length], cards[i], 'pass', now, rng))
      ring.forEach((p) => escapeIfEmpty(g, p, now, rng))
      break
    }
    case 'sale':
      push(g, now, { t: 'happening', kind })
      sellPair(g, now, rng)
      break
    case 'treat':
      active.forEach((p) => earnItem(g, p, rng))
      push(g, now, { t: 'happening', kind })
      break
    case 'reverse':
      g.dir = g.dir === 1 ? -1 : 1
      push(g, now, { t: 'happening', kind })
      break
  }
}
