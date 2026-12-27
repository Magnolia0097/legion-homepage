// 실행: npm test (Node 22.18 이상)
// 무작위로 수천 판을 돌려 규칙이 깨지지 않는지 본다. 난수에 씨앗을 주므로 실패하면 같은 판을 그대로 다시 볼 수 있다.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ANIMAL_IDS, ANIMALS, FACE_BUTTONS, ITEM_IDS } from './content.ts'
import { act, tick, viewFor } from './engine.ts'
import { createRoom, joinRoom, keepAlive, roomAct, roomTick, roomView, seatOf, type Room } from './room.ts'
import { activePlayers, closingTurn, createGame, openIndexes, player, reportBlock, shuffle, thiefHolder } from './rules.ts'
import { pickOne, type Rng } from './temper.ts'
import { THIEF, type Action, type Card, type Face, type Game, type Mode, type Player, type SeatId } from './types.ts'

const MODES: Mode[] = ['classic', 'party']
const SIZES = [3, 4, 5, 6, 7, 8, 9, 10]

function seeded(seed: number): Rng {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function newGame(size: number, people: number, mode: Mode, rng: Rng): Game {
  const seats = shuffle(ANIMAL_IDS, rng).slice(0, size).map((animal, i) => ({
    id: `s${i + 1}`, name: ANIMALS[animal].bot, animal, temper: ANIMALS[animal].temper, bot: i >= people,
  }))
  return createGame(seats, { mode, timed: people > 1 }, 0, rng)
}

/** 말이 되는 동작과 엉터리 동작을 섞어서 낸다 */
function randomAction(g: Game, me: Player, rng: Rng): Action {
  const id = pickOne(rng, g.players).id
  const index = Math.floor(rng() * 7) - 1
  const card = pickOne(rng, [...me.hand, 3, 99])
  return pickOne<() => Action>(rng, [
    () => ({ type: 'aim', index }),
    () => ({ type: 'draw', index }),
    () => ({ type: 'flip' }),
    () => ({ type: 'face', face: pickOne(rng, FACE_BUTTONS) }),
    () => ({ type: 'say', line: index }),
    () => ({ type: 'toss', to: id }),
    () => ({ type: 'bait', card: pickOne(rng, [card, null]) }),
    () => ({ type: 'arrange', hand: shuffle(me.hand, rng).slice(rng() < 0.2 ? 1 : 0) }),
    () => ({ type: 'item', item: pickOne(rng, [...me.items, ...ITEM_IDS]), to: id, index, card, cards: shuffle(me.hand, rng).slice(0, 2) }),
    () => ({ type: 'report', who: id }),
    () => ({ type: 'bet', who: id }),
    () => ({ type: 'back' }),
    () => ({ type: 'nonsense', hand: 5 } as unknown as Action),
  ])()
}

/** 한 판을 끝까지 돌린다. 상태가 바뀔 때마다 look을 부른다. */
function play(g: Game, rng: Rng, look: (g: Game) => void = () => {}) {
  let now = 0
  for (let step = 0; g.step !== 'over'; step++) {
    assert.ok(step < 40_000, '게임이 끝나지 않는다')
    const people = g.players.filter((p) => !p.bot)
    const waiting = g.due === 0
    if (people.length > 0 && (waiting || rng() < 0.4)) {
      now = waiting ? now + 400 : now + Math.floor(rng() * Math.max(0, g.due - now))
      const me = waiting ? player(g, g.picker) : pickOne(rng, people)
      const before = JSON.stringify(g)
      const error = act(g, me.id, randomAction(g, me, rng), now, rng)
      if (error) assert.equal(JSON.stringify(g), before, `거절한 동작이 상태를 바꿨다: ${error}`)
    } else {
      now = Math.max(now, g.due)
      assert.ok(tick(g, now, rng))
    }
    look(g)
  }
}

/** 처음부터 끝까지 빵은 두 장씩, 빵도둑은 한 장이어야 한다 */
function checkCards(g: Game, kinds: Card[]) {
  const live = [...g.players.flatMap((p) => p.hand), ...(g.held ? [g.held.card] : [])]
  assert.equal(live.filter((card) => card === THIEF).length, 1, '빵도둑은 늘 한 장이다')
  assert.equal(new Set(g.pile).size, g.pile.length, '같은 빵을 두 번 버렸다')
  for (const kind of kinds) {
    assert.equal(live.filter((card) => card === kind).length, g.pile.includes(kind) ? 0 : 2, `빵 ${kind}의 장수가 틀렸다`)
  }
  for (const p of g.players) {
    assert.equal(new Set(p.hand).size, p.hand.length, '짝이 맞은 빵이 손에 남았다')
    assert.equal(p.place === 0, p.hand.length > 0 || (g.step === 'over' && p.place === 0), '손이 비면 탈출해야 한다')
    if (p.bait !== null) assert.ok(p.hand.includes(p.bait))
    for (const card of p.tray ?? []) assert.ok(p.hand.includes(card))
    if (p.wanted) assert.ok(p.hand.includes(THIEF), '수배는 빵도둑을 쥔 동안만이다')
  }
  if (g.step !== 'pick') return
  const { hand } = player(g, g.target)
  for (const card of [g.aim, ...g.peeked, ...g.probes.map((probe) => probe.card)]) {
    assert.ok(card === null || hand.includes(card), '짚거나 떠본 카드는 상대의 손에 있어야 한다')
  }
}

test('카드는 새로 생기거나 없어지지 않고, 게임은 늘 끝난다', () => {
  for (const mode of MODES) for (const size of SIZES) for (let seed = 0; seed < 40; seed++) {
    const rng = seeded(seed * 97 + size)
    const g = newGame(size, seed % 4, mode, rng)
    const kinds = [...new Set([...g.pile, ...g.players.flatMap((p) => p.hand)])].filter((card) => card !== THIEF)
    checkCards(g, kinds)
    play(g, rng, (state) => { if (state.step !== 'over') checkCards(state, kinds) })

    const last = g.players.find((p) => p.place === size)!
    assert.deepEqual(last.hand, [THIEF], '꼴찌의 손에는 빵도둑만 남는다')
    assert.deepEqual(g.players.map((p) => p.place).sort((a, b) => a - b), g.players.map((_, i) => i + 1), '등수는 겹치지 않는다')
    assert.equal(g.trail.at(-1)!.who, last.id, '빵도둑의 발자취는 꼴찌에게서 끝난다')
  }
})

test('판 길이: 마감 덕분에 사람이 많아도 끝없이 길어지지 않는다', () => {
  for (const mode of MODES) for (const size of SIZES) for (let seed = 0; seed < 100; seed++) {
    const rng = seeded(seed * 31 + size)
    const g = newGame(size, 0, mode, rng)
    play(g, rng)
    assert.ok(g.turn <= closingTurn(g) + 30, `${size}명 ${mode}: ${g.turn}턴`)
  }
})

/** seat이 볼 수 없는 카드 두 장을 서로 바꿔치기한다. 바꿀 것이 없으면 null */
function swapHidden(g: Game, seat: SeatId, rng: Rng): Game | null {
  const h = structuredClone(g)
  const [x, y] = shuffle(h.players.filter((p) => p.id !== seat && p.hand.length > 0), rng)
  if (!x || !y) return null
  const a = pickOne(rng, x.hand)
  const b = pickOne(rng, y.hand)
  if (a === b || x.hand.includes(b) || y.hand.includes(a)) return null
  const known = (card: Card) => (g.picker === seat && g.peeked.includes(card)) || (card === THIEF && (thiefHolder(g)?.wanted || player(g, seat).bet !== null))
  if (known(a) || known(b)) return null

  const rename = (p: Player, from: Card, to: Card) => {
    const swap = (card: Card) => (card === from ? to : card)
    p.hand = p.hand.map(swap)
    p.bait = p.bait === null ? null : swap(p.bait)
    p.tray = p.tray && p.tray.map(swap)
    if (h.target !== p.id) return
    h.aim = h.aim === null ? null : swap(h.aim)
    h.probes = h.probes.map((probe) => ({ ...probe, card: swap(probe.card) }))
    h.peeked = h.peeked.map(swap)
  }
  rename(x, a, b)
  rename(y, b, a)
  return h
}

test('정보 누출: 남의 손패를 바꿔치기해도 내 화면은 똑같다', () => {
  let compared = 0
  for (const mode of MODES) for (const size of [3, 4, 6]) for (let seed = 0; seed < 25; seed++) {
    const rng = seeded(seed * 53 + size)
    const g = newGame(size, 2, mode, rng)
    play(g, rng, (state) => {
      if (state.step === 'over') return
      const seat = pickOne(rng, state.players).id
      const other = swapHidden(state, seat, rng)
      if (!other) return
      compared++
      assert.deepEqual(viewFor(other, seat), viewFor(state, seat))
    })
  }
  assert.ok(compared > 5000, `비교를 충분히 하지 못했다: ${compared}`)
})

test('정보 누출: 비밀은 당사자에게만 간다', () => {
  let secrets = 0
  for (let seed = 0; seed < 40; seed++) {
    const rng = seeded(seed)
    const g = newGame(4, 2, 'party', rng)
    play(g, rng, (state) => {
      if (state.step === 'over') return
      for (const seat of [...state.players.map((p) => p.id), null]) {
        const view = viewFor(state, seat)
        const me = state.players.find((p) => p.id === seat)
        if (view.held && seat !== state.picker && seat !== state.held!.from) assert.equal(view.held.card, null)
        if (!me || me.bet === null) assert.equal(view.thiefAt, null)
        assert.equal(view.result, null)
        view.log.forEach((event) => {
          assert.ok(!('see' in event), '누가 봤는지도 내보내지 않는다')
          const original = state.log.find((e) => e.n === event.n)!
          if ('secret' in event) {
            secrets++
            assert.ok(seat !== null && original.see!.includes(seat))
          }
        })
      }
    })
  }
  assert.ok(secrets > 0)
})

/** 사람 둘, AI 둘인 판 가운데 사람이 먼저 고르는 것들 */
function* firstTurns(mode: Mode) {
  for (let seed = 0; seed < 300; seed++) {
    const rng = seeded(seed)
    const g = newGame(4, 2, mode, rng)
    tick(g, g.due, rng)
    const me = player(g, g.picker)
    if (!me.bot) yield { g, me, target: player(g, g.target), rng }
  }
}

test('떠본 표정은 짚은 카드마다 따로 남고, 고르는 사람에게만 보인다', () => {
  let bots = 0
  let people = 0
  for (const { g, me, target, rng } of firstTurns('classic')) {
    if (target.hand.length < 4) continue
    const aim = (index: number) => assert.equal(act(g, me.id, { type: 'aim', index }, 5000, rng), null)
    const make = (face: Face) => assert.equal(act(g, target.id, { type: 'face', face }, 5000, rng), null)
    const faces = () => viewFor(g, me.id).faces
    if (target.bot) {
      bots++
      const seen = [2, 0, 3].map((index): [number, Face] => { aim(index); return [index, target.face] })
      assert.deepEqual(faces(), seen)
      aim(0)
      assert.equal(target.face, seen[1][1], '같은 카드를 다시 짚으면 같은 표정이다')
      aim(1)
      assert.deepEqual(faces(), seen, '세 번을 다 쓴 뒤의 무표정은 단서가 아니다')
    } else {
      people++
      make('smile')
      aim(1)
      assert.deepEqual(faces(), [], '짚기 전에 지은 표정은 단서가 아니다')
      make('cry')
      aim(3)
      make('angry')
      make('shock')
      assert.deepEqual(faces(), [[1, 'cry'], [3, 'shock']])
    }
    for (const p of g.players) if (p !== me) assert.deepEqual(viewFor(g, p.id).faces, [])
  }
  assert.ok(bots > 5 && people > 5)
})

test('고르는 도중에 상대의 손이 바뀌어도 이어서 고를 수 있고, 내가 준 카드가 어디 있는지는 모른다', () => {
  let gifts = 0
  let gone = 0
  for (const type of ['gift', 'report'] as const) for (const { g, me, target, rng } of firstTurns('party')) {
    me.items = ['gift', 'peek']
    if (type === 'report') {
      act(g, me.id, { type: 'item', item: 'peek', index: 0 }, 5000, rng)
      tick(g, g.due, rng)
    }
    act(g, me.id, { type: 'aim', index: 0 }, 8000, rng)
    const aimed = g.aim!
    const error = act(g, me.id, type === 'gift'
      ? { type: 'item', item: 'gift', to: target.id, card: me.hand[0] }
      : { type: 'report', who: target.id }, 9000, rng)
    if (error) continue // 빵도둑을 쥔 사람은 신고할 수 없다
    if (target.place === 0) assert.ok(act(g, target.id, { type: 'arrange', hand: [...target.hand].reverse() }, 9000, rng), '보여 주는 동안에도 순서를 바꿀 수 없다')
    tick(g, g.due, rng)
    if (g.step !== 'pick' || g.target !== target.id) continue // 누가 탈출했다
    const { aim, faces, peeked, probesLeft } = viewFor(g, me.id)
    if (type === 'gift') {
      gifts++
      assert.deepEqual([aim, faces, probesLeft], [null, [], 3])
    } else if (target.hand.includes(aimed)) {
      assert.deepEqual([aim, peeked], [0, [[0, aimed]]])
    } else {
      gone++
      assert.deepEqual([aim, faces, peeked, probesLeft], [null, [], [], 3])
    }
  }
  assert.ok(gifts > 20 && gone > 5)
})

test('AI는 남의 손패를 훔쳐보지 않는다', () => {
  // 볼 수 없는 카드만 다른 두 판에서 같은 난수를 주면 똑같이 결정해야 한다
  const decision = (g: Game, from: number) => ({
    aim: g.aim === null ? null : player(g, g.target).hand.indexOf(g.aim),
    moves: g.log.filter((e) => e.n > from && (e.t === 'report' || e.t === 'item'))
      .map((e) => (e.t === 'report' ? ['report', e.who] : e.t === 'item' ? [e.item, e.to, e.index] : [])),
  })
  let compared = 0
  for (let seed = 0; seed < 150; seed++) {
    const rng = seeded(seed * 17)
    const g = newGame(5, 0, 'party', rng)
    let now = 0
    while (g.step !== 'over') {
      now = Math.max(now, g.due)
      if (g.step === 'pick' && !g.botReady) {
        const other = swapHidden(g, g.picker, rng)
        if (other) {
          const same = structuredClone(g)
          tick(same, now, seeded(seed))
          tick(other, now, seeded(seed))
          assert.deepEqual(decision(other, g.seq), decision(same, g.seq))
          compared++
        }
      }
      tick(g, now, rng)
    }
  }
  assert.ok(compared > 1000, `비교를 충분히 하지 못했다: ${compared}`)
})

test('신고: 맞히면 수배가 붙고 짝이 사라지고, 틀리면 한 장을 떠안는다', () => {
  let hits = 0
  let misses = 0
  for (let seed = 0; seed < 200; seed++) {
    const rng = seeded(seed)
    const g = newGame(4, 1, 'party', rng)
    tick(g, g.due, rng)
    const me = player(g, g.picker)
    if (me.bot || reportBlock(g, me)) continue
    const who = pickOne(rng, activePlayers(g).filter((p) => p !== me))
    const guilty = who.hand.includes(THIEF)
    const cards = me.hand.length
    assert.equal(act(g, me.id, { type: 'report', who: who.id }, 5000, rng), null)
    if (guilty) {
      hits++
      assert.equal(who.wanted, true)
      assert.equal(me.hand.length, cards - 1)
      assert.equal(viewFor(g, me.id).players.find((p) => p.id === who.id)!.wanted, who.hand.indexOf(THIEF))
      for (const p of g.players) assert.ok(reportBlock(g, p), '이미 들킨 도둑은 아무도 다시 신고할 수 없다')
    } else {
      misses++
      assert.equal(who.wanted, false)
      assert.ok(me.hand.length === cards + 1 || me.hand.length === cards - 1, '받은 카드가 짝이 맞을 수도 있다')
    }
    assert.ok(reportBlock(g, me), '신고는 한 번뿐이다')
  }
  assert.ok(hits > 5 && misses > 5)
})

test('시간을 두 번 넘기면 AI가 대신 두고, 뭐라도 누르면 돌아온다', () => {
  const rng = seeded(7)
  const g = newGame(3, 3, 'classic', rng)
  let now = 0
  for (let i = 0; i < 200 && !g.players.some((p) => p.away); i++) { now = Math.max(now, g.due); tick(g, now, rng) }
  const away = g.players.find((p) => p.away)!
  assert.equal(away.missed, 2)
  assert.equal(act(g, away.id, { type: 'back' }, now, rng), null)
  assert.equal(away.away, false)
  assert.equal(away.missed, 0)
})

test('결과 바로 보기: 남은 판을 그 자리에서 끝내고 방금 끝난 것으로 적는다', () => {
  let skipped = 0
  for (let seed = 1; seed <= 30; seed++) {
    const rng = seeded(seed)
    const g = newGame(5, 1, 'party', rng)
    const me = g.players.find((p) => !p.bot)!
    let now = 0
    assert.ok(act(g, me.id, { type: 'skip' }, now, rng), '탈출하기 전에는 건너뛸 수 없다')
    while (g.step !== 'over' && me.place === 0) {
      if (g.due > 0) tick(g, now = g.due, rng)
      else assert.equal(act(g, me.id, g.step === 'peel' ? { type: 'flip' } : { type: 'draw', index: openIndexes(g)[0] }, now, rng), null)
    }
    if (g.step === 'over') continue // 마지막까지 남아서 건너뛸 것이 없다
    skipped++
    assert.equal(act(g, me.id, { type: 'skip' }, now, rng), null)
    assert.equal(g.step, 'over')
    assert.deepEqual([g.log.at(-1)!.t, g.log.at(-1)!.at], ['over', now])
    assert.ok(g.log.every((event) => event.at <= now), '아직 오지 않은 시각이 적히지 않는다')
  }
  assert.ok(skipped > 10)
})

// ─── 방 ───

function newRoom(people: number, rng: Rng, mode: Mode = 'party'): Room {
  const room = createRoom('a@x', '가', undefined, { mode, max: 5 }, 0, rng)
  for (const name of ['나', '다', '라'].slice(0, people - 1)) assert.equal(joinRoom(room, `${name}@x`, name, undefined, 0, rng), null)
  return room
}

test('방: 시작하면 빈자리를 AI로 채우고, 이메일은 내보내지 않는다', () => {
  const rng = seeded(1)
  const room = newRoom(2, rng)
  assert.ok(roomAct(room, 's2', { type: 'start' }, 0, rng), '방장만 시작할 수 있다')
  assert.equal(roomAct(room, 's1', { type: 'start' }, 0, rng), null)
  assert.equal(room.seats.length, 4)
  assert.equal(room.game!.timed, true)
  for (const owner of ['a@x', '나@x', '']) assert.ok(!JSON.stringify(roomView(room, owner, 0)).includes('@'))
})

test('방: 도중에 나가면 AI가 이어서 두고, 돌아오면 자리를 되찾는다', () => {
  const rng = seeded(2)
  const room = newRoom(2, rng)
  roomAct(room, 's1', { type: 'start' }, 0, rng)
  const cards = player(room.game!, 's1').hand.length
  assert.equal(roomAct(room, 's1', { type: 'leave' }, 10, rng), null)
  assert.equal(player(room.game!, 's1').away, true)
  assert.equal(player(room.game!, 's1').hand.length, cards, '카드는 그대로 남는다')
  assert.equal(room.host, 's2', '방장이 넘어간다')
  assert.equal(roomView(room, 'a@x', 10).me, null)
  assert.equal(roomView(room, 'a@x', 10).canReturn, true)
  assert.ok(roomAct(room, 's1', { type: 'draw', index: 0 }, 10, rng), '나간 자리는 움직일 수 없다')
  assert.equal(joinRoom(room, 'a@x', '가', undefined, 20, rng), null)
  assert.equal(player(room.game!, 's1').away, false)
  assert.equal(room.seats.filter((seat) => seat.owner === 'a@x').length, 1)
})

test('방: 나간 채로 끝나면 다음 판에서 빠진다', () => {
  const rng = seeded(3)
  const room = newRoom(3, rng)
  roomAct(room, 's1', { type: 'start' }, 0, rng)
  roomAct(room, 's3', { type: 'leave' }, 0, rng)
  play(room.game!, rng)
  const { seq } = room.game!
  roomAct(room, 's1', { type: 'start' }, 0, rng)
  assert.ok(!room.seats.some((seat) => seat.id === 's3'))
  assert.equal(room.gameNo, 2)
  assert.deepEqual(room.game!.log.map((event) => event.n), [seq + 1], '사건 번호는 판이 바뀌어도 이어진다')
})

test('방: 게임 중에 온 사람은 AI의 자리와 카드를 이어받는다', () => {
  const rng = seeded(4)
  const room = newRoom(1, rng)
  roomAct(room, 's1', { type: 'start' }, 0, rng)
  assert.equal(room.game!.timed, false)
  const hands = new Map(room.game!.players.map((p) => [p.id, [...p.hand]]))
  assert.equal(joinRoom(room, 'late@x', '지각생', undefined, 50, rng), null)
  const seat = room.seats.find((s) => s.owner === 'late@x')!
  assert.equal(seat.late, true)
  assert.deepEqual(player(room.game!, seat.id).hand, hands.get(seat.id))
  assert.equal(player(room.game!, seat.id).bot, false)
  assert.equal(room.game!.timed, true, '사람이 둘이 되면 시간 제한이 생긴다')
})

test('방: 가득 차 있어도 기다리는 방의 AI는 사람에게 자리를 내준다', () => {
  const rng = seeded(5)
  const room = newRoom(1, rng)
  for (let i = 0; i < 4; i++) assert.equal(roomAct(room, 's1', { type: 'addBot' }, 0, rng), null)
  assert.ok(roomAct(room, 's1', { type: 'addBot' }, 0, rng))
  assert.equal(joinRoom(room, 'b@x', '나', undefined, 0, rng), null)
  assert.equal(room.seats.length, 5)
  assert.equal(new Set(room.seats.map((seat) => seat.animal)).size, 5, '캐릭터는 겹치지 않는다')
})

test('방: 방장이 사라지면 남은 사람이 방장이 된다', () => {
  const rng = seeded(6)
  const room = newRoom(2, rng)
  const second = seatOf(room, '나@x')!
  keepAlive(room, second, 30_000)
  assert.equal(room.host, 's1')
  keepAlive(room, second, 90_000)
  assert.equal(room.host, 's2')
})

test('방: 모두 떠난 방에 온 사람은 바로 방장이 된다', () => {
  const rng = seeded(7)
  const waiting = newRoom(1, rng)
  roomAct(waiting, 's1', { type: 'leave' }, 0, rng)
  joinRoom(waiting, 'b@x', '나', undefined, 0, rng)
  assert.equal(waiting.host, seatOf(waiting, 'b@x')!.id)

  const playing = newRoom(1, rng)
  roomAct(playing, 's1', { type: 'start' }, 0, rng)
  roomAct(playing, 's1', { type: 'leave' }, 0, rng)
  joinRoom(playing, 'b@x', '나', undefined, 0, rng)
  assert.equal(playing.host, seatOf(playing, 'b@x')!.id)
})

test('방: 창을 닫고 사라진 사람은 한 번만 기다려 준다', () => {
  const rng = seeded(8)
  const room = newRoom(3, rng, 'classic')
  roomAct(room, 's1', { type: 'start' }, 0, rng)
  const g = room.game!
  let now = 0
  while (g.step !== 'pick' || player(g, g.picker).bot) { now = Math.max(now, g.due); roomTick(room, now, rng) }
  const { picker } = g
  room.seats.forEach((seat) => { seat.seen = seat.id === picker ? now - 70_000 : now })
  roomTick(room, g.due, rng)
  assert.equal(player(g, picker).away, true)
})
