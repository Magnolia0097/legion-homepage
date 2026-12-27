// 게임방: 누가 앉아 있는지, 어떤 모드인지. 게임(Game)은 시작할 때 이 자리들로 만든다.
// 서버의 방과 혼자 하는 연습이 같은 코드를 쓴다.
import { ANIMAL_IDS, ANIMALS, MODES } from './content.ts'
import { act, tick, viewFor } from './engine.ts'
import { createGame, isAuto, MAX_PLAYERS, MIN_PLAYERS, player, push, restartTimer } from './rules.ts'
import { pickOne, type Rng } from './temper.ts'
import type { Action, Animal, Game, GameView, Mode, SeatId, Temper } from './types.ts'

/** 사람이 적으면 이만큼은 AI로 채워서 시작한다 */
export const COZY = 4
const OFFLINE_AFTER = 60_000

export interface RoomSeat {
  id: SeatId
  name: string
  animal: Animal
  temper: Temper
  bot: boolean
  /** 자리 주인. 서버에서는 이메일이므로 절대 내보내지 않는다. */
  owner: string | null
  /** 게임 도중에 나갔다. 다음 판을 시작할 때 자리를 비운다. */
  left: boolean
  /** 게임 도중에 AI 자리를 이어받았다. 그 판은 랭킹에 넣지 않는다. */
  late: boolean
  seen: number
}

export interface Room {
  /** 저장 형식. 예전 방과 구분한다. */
  rev: 2
  /** 바뀔 때마다 1씩 커진다. 화면은 이 값이 달라지면 새로 그린다. */
  v: number
  mode: Mode
  max: number
  host: SeatId
  nextId: number
  seats: RoomSeat[]
  gameNo: number
  game: Game | null
}

export type RoomAction =
  | Action
  | { type: 'addBot' }
  | { type: 'kick'; seat: SeatId }
  | { type: 'mode'; mode: Mode }
  | { type: 'animal'; animal: Animal }
  | { type: 'start' }
  | { type: 'leave' }

export interface RoomView {
  v: number
  /** 이 응답을 만든 서버의 시각. 남은 시간을 셀 때 쓴다. */
  now: number
  /** 내 자리. 구경하는 중이면 null */
  me: SeatId | null
  /** 게임 도중에 나갔고, 아직 돌아갈 수 있다 */
  canReturn: boolean
  host: SeatId
  mode: Mode
  max: number
  gameNo: number
  seats: { id: SeatId; name: string; animal: Animal; temper: Temper | null; bot: boolean; offline: boolean; left: boolean }[]
  game: GameView | null
}

export const isPlaying = (room: Room) => room.game !== null && room.game.step !== 'over'
export const seatOf = (room: Room, owner: string) => room.seats.find((seat) => seat.owner === owner) ?? null
export const hasPeople = (room: Room) => room.seats.some((seat) => !seat.bot && !seat.left)

const freeAnimals = (room: Room) => ANIMAL_IDS.filter((id) => !room.seats.some((seat) => seat.animal === id))

export function createRoom(
  owner: string, name: string, animal: Animal | undefined, { mode, max }: { mode: Mode; max: number }, now: number, rng: Rng,
): Room {
  const room: Room = {
    rev: 2, v: 1, mode: Object.hasOwn(MODES, mode) ? mode : 'party',
    max: Math.min(Math.max(Math.floor(max) || COZY, MIN_PLAYERS), MAX_PLAYERS),
    host: 's1', nextId: 1, seats: [], gameNo: 0, game: null,
  }
  addPerson(room, owner, name, animal, now, rng)
  return room
}

function addPerson(room: Room, owner: string, name: string, wish: Animal | undefined, now: number, rng: Rng): RoomSeat {
  const free = freeAnimals(room)
  const animal = wish && free.includes(wish) ? wish : pickOne(rng, free)
  const seat: RoomSeat = {
    id: `s${room.nextId++}`, name, animal, temper: 'poker', bot: false, owner, left: false, late: false, seen: now,
  }
  room.seats.push(seat)
  return seat
}

function addBot(room: Room, rng: Rng) {
  const animal = pickOne(rng, freeAnimals(room))
  const { bot, temper } = ANIMALS[animal]
  room.seats.push({
    id: `s${room.nextId++}`, name: bot, animal, temper, bot: true, owner: null, left: false, late: false, seen: 0,
  })
}

/** 방에 들어간다. 들어갈 수 없으면 까닭을 돌려준다. */
export function joinRoom(room: Room, owner: string, name: string, animal: Animal | undefined, now: number, rng: Rng): string | null {
  const mine = seatOf(room, owner)
  if (mine) {
    // 나갔다가 돌아왔다
    mine.left = false
    mine.name = name
    keepAlive(room, mine, now)
    if (isPlaying(room) && room.game!.players.some((p) => p.id === mine.id)) act(room.game!, mine.id, { type: 'back' }, now, rng)
    return null
  }

  if (isPlaying(room) && takeOverBot(room, owner, name, now, rng)) return null

  if (room.seats.length >= room.max) {
    // 자리가 AI로 차 있으면 한 자리를 내준다
    const bot = room.seats.filter((seat) => seat.bot && !isInGame(room, seat.id)).at(-1)
    if (!bot) return '방이 가득 찼어요.'
    room.seats.splice(room.seats.indexOf(bot), 1)
  }
  keepAlive(room, addPerson(room, owner, name, animal, now, rng), now) // 모두 떠난 방이면 새로 온 사람이 방장이 된다
  return null
}

const isInGame = (room: Room, id: SeatId) => isPlaying(room) && room.game!.players.some((p) => p.id === id)

/** 이미 시작한 게임이면 아직 탈출하지 못한 AI의 자리와 카드를 이어받는다. 카드가 가장 많은 자리를 받아야 공평하다. */
function takeOverBot(room: Room, owner: string, name: string, now: number, rng: Rng): boolean {
  const g = room.game!
  const bots = g.players.filter((p) => p.bot && p.place === 0)
  if (bots.length === 0) return false
  const most = Math.max(...bots.map((p) => p.hand.length))
  const p = pickOne(rng, bots.filter((bot) => bot.hand.length === most))
  const seat = room.seats.find((s) => s.id === p.id)!
  Object.assign(seat, { owner, name, bot: false, temper: 'poker', late: true, seen: now })
  Object.assign(p, { name, bot: false, temper: 'poker', face: 'calm', faceAt: now, bait: null })
  g.timed = g.players.filter((q) => !q.bot).length > 1
  push(g, now, { t: 'takeover', who: p.id, name })
  keepAlive(room, seat, now)
  restartTimer(g, player(g, g.picker), now) // 혼자일 때 시작된 차례에도 이제 시간 제한이 걸린다
  return true
}

/** 시간이 된 일을 하나 넘긴다. 바뀐 것이 있으면 true */
export function roomTick(room: Room, now: number, rng: Rng): boolean {
  const g = room.game
  if (!g) return false
  const seat = room.seats.find((s) => s.id === g.picker)
  // 창을 닫고 사라진 사람은 한 번만 기다려 주고 바로 AI에게 맡긴다
  if (seat && isOffline(seat, now)) player(g, seat.id).missed = 9
  return tick(g, now, rng)
}

/** 한 자리의 동작. 할 수 없으면 까닭을 돌려준다. */
export function roomAct(room: Room, seatId: SeatId, action: RoomAction, now: number, rng: Rng): string | null {
  const me = room.seats.find((seat) => seat.id === seatId)
  if (!me || me.left) return '이 방에 참가하고 있지 않아요.'
  const isHost = room.host === seatId

  switch (action.type) {
    case 'addBot':
      if (!isHost) return '방장만 할 수 있어요.'
      if (isPlaying(room)) return '게임이 끝난 다음에 할 수 있어요.'
      if (room.seats.length >= room.max) return '방이 가득 찼어요.'
      addBot(room, rng)
      return null

    case 'kick': {
      if (!isHost || action.seat === seatId) return '방장만 할 수 있어요.'
      if (isPlaying(room)) return '게임이 끝난 다음에 할 수 있어요.'
      room.seats = room.seats.filter((seat) => seat.id !== action.seat)
      return null
    }

    case 'mode':
      if (!isHost) return '방장만 할 수 있어요.'
      if (isPlaying(room)) return '게임이 끝난 다음에 할 수 있어요.'
      if (!Object.hasOwn(MODES, action.mode)) return '없는 모드예요.'
      room.mode = action.mode
      return null

    case 'animal': {
      if (isPlaying(room)) return '게임이 끝난 다음에 바꿀 수 있어요.'
      if (!Object.hasOwn(ANIMALS, action.animal)) return '없는 캐릭터예요.'
      const taken = room.seats.find((seat) => seat.animal === action.animal && seat !== me)
      if (taken && !taken.bot) return '다른 사람이 쓰고 있는 캐릭터예요.'
      if (taken) { // AI와는 서로 바꾼다
        taken.animal = me.animal
        taken.name = ANIMALS[me.animal].bot
        taken.temper = ANIMALS[me.animal].temper
      }
      me.animal = action.animal
      return null
    }

    case 'start':
      if (!isHost) return '방장만 시작할 수 있어요.'
      if (isPlaying(room)) return '이미 게임 중이에요.'
      startGame(room, now, rng)
      return null

    case 'leave':
      leave(room, me, now)
      return null

    default:
      if (!room.game) return '아직 게임이 시작되지 않았어요.'
      return act(room.game, seatId, action, now, rng)
  }
}

function startGame(room: Room, now: number, rng: Rng) {
  room.seats = room.seats.filter((seat) => !seat.left)
  while (room.seats.length < COZY && room.seats.length < room.max) addBot(room, rng)
  room.seats.forEach((seat) => { seat.late = false })
  const people = room.seats.filter((seat) => !seat.bot).length
  room.gameNo++
  room.game = createGame(
    room.seats.map(({ id, name, animal, temper, bot }) => ({ id, name, animal, temper, bot })),
    { mode: room.mode, timed: people > 1, seq: room.game?.seq }, now, rng,
  )
}

function leave(room: Room, me: RoomSeat, now: number) {
  const playing = isInGame(room, me.id)
  if (playing) {
    // 카드는 그대로 두고 AI가 이어서 둔다. 카드를 빼 버리면 짝이 영영 안 맞는 빵이 생긴다.
    me.left = true
    const g = room.game!
    const p = player(g, me.id)
    if (!isAuto(p)) {
      p.away = true
      if (p.place === 0) push(g, now, { t: 'away', who: p.id })
      if (g.picker === p.id && (g.step === 'pick' || g.step === 'peel')) g.due = now + 900
    }
  } else {
    room.seats = room.seats.filter((seat) => seat !== me)
  }
  if (room.host === me.id) {
    const next = room.seats.find((seat) => seat !== me && !seat.bot && !seat.left)
    if (next) room.host = next.id
  }
}

const isOffline = (seat: RoomSeat, now: number) => !seat.bot && now - seat.seen > OFFLINE_AFTER

/** 아직 있다는 표시를 남긴다. 방장이 창을 닫고 사라졌으면 남아 있는 사람이 방장이 된다. */
export function keepAlive(room: Room, me: RoomSeat, now: number) {
  me.seen = now
  const host = room.seats.find((seat) => seat.id === room.host)
  if (!host || host.left || isOffline(host, now)) room.host = me.id
}

/** 한 사람에게 보여 줄 방. owner가 비어 있거나 자리가 없으면 구경하는 모습이다. */
export function roomView(room: Room, owner: string, now: number, since = 0): RoomView {
  const mine = seatOf(room, owner)
  const me = mine && !mine.left ? mine.id : null
  return {
    v: room.v, now, me, canReturn: mine !== null && mine.left && isInGame(room, mine.id),
    host: room.host, mode: room.mode, max: room.max, gameNo: room.gameNo,
    seats: room.seats.map((seat) => ({
      id: seat.id, name: seat.name, animal: seat.animal, temper: seat.bot ? seat.temper : null,
      bot: seat.bot, left: seat.left, offline: isOffline(seat, now),
    })),
    game: room.game && viewFor(room.game, me, since),
  }
}
