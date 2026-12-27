'use client'

// 화면과 게임방을 잇는 부분. 온라인 방(서버)과 연습(브라우저 안)이 같은 모양이라 화면은 어느 쪽인지 몰라도 된다.

import { useEffect, useSyncExternalStore } from 'react'
import { gameApi, type ThiefReply } from '@/lib/api'
import { favoriteAnimal } from './device'
import { createRoom, isPlaying, roomAct, roomTick, roomView, type RoomAction, type RoomView } from './room'
import type { GameEvent, Mode } from './types'

/**
 * loading: 처음 불러오는 중 / ok / lost: 끊겨서 다시 잇는 중
 * idle: 오래 조용해서 서버에 묻기를 쉬는 중 / gone: 방이 없어졌다
 */
export type LinkState = 'loading' | 'ok' | 'lost' | 'idle' | 'gone'

export interface Snapshot {
  state: LinkState
  room: RoomView | null
  /** 지금까지 받은 일들 (최근 것이 뒤) */
  events: GameEvent[]
}

export interface RoomLink {
  subscribe(listener: () => void): () => void
  read(): Snapshot
  /** 서버의 시각. 기기의 시계가 틀려도 남은 시간이 맞는다. */
  clock(): number
  /** 잇기 시작한다. 돌려받은 함수를 부르면 끊는다. */
  open(): () => void
  /** 할 수 없으면 까닭을 돌려준다 */
  send(action: RoomAction): Promise<string | null>
  join(): Promise<string | null>
  /** idle에서 깨어난다 */
  wake(): void
}

const EVENTS_KEPT = 90
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function useRoomLink(link: RoomLink): Snapshot {
  useEffect(() => link.open(), [link])
  return useSyncExternalStore(link.subscribe, link.read, link.read)
}

// ─── 공통: 받은 방을 쌓고 화면에 알린다 ───

function createStore() {
  const listeners = new Set<() => void>()
  let server: RoomView | null = null
  let events: GameEvent[] = []
  let state: LinkState = 'loading'
  let offset = 0
  /** 보냈지만 아직 답을 못 받은 동작. 답을 기다리는 동안에도 화면에는 바로 반영한다. */
  let sent: RoomAction[] = []
  let snapshot: Snapshot = { state, room: null, events }
  const clock = () => Date.now() + offset

  function publish() {
    const room = server && sent.reduce((view, action) => predict(view, action, clock()), server)
    snapshot = { state, room, events }
    listeners.forEach((notify) => notify())
  }

  return {
    clock,
    read: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    get v() { return server?.v ?? 0 },
    /** 마지막으로 받은 일의 번호 */
    get since() { return events.at(-1)?.n ?? 0 },
    get playing() { return server?.game ? server.game.step !== 'over' : false },
    get sent() { return sent },

    setState(next: LinkState) {
      if (state === next) return
      state = next
      publish()
    },
    /** 새로 받은 방. 동작의 답과 sync의 답이 엇갈려 오므로 더 오래된 것은 버린다. */
    accept(room: RoomView) {
      if (server && room.v < server.v) return
      const last = events.at(-1)?.n ?? 0
      const fresh = room.game?.log.filter((event) => event.n > last) ?? []
      if (fresh.length > 0) events = [...events, ...fresh].slice(-EVENTS_KEPT)
      server = room
      offset = room.now - Date.now()
      state = 'ok'
      publish()
    },
    expect(action: RoomAction) {
      sent = [...sent, action]
      publish()
    },
    settle(action: RoomAction) {
      sent = sent.filter((other) => other !== action)
      publish()
    },
  }
}

/** 답이 오기 전에 미리 그려 둘 모습. 결과가 뻔한 동작만 다룬다. */
function predict(view: RoomView, action: RoomAction, now: number): RoomView {
  const { game: g, me } = view
  if (!g?.me || me === null) return view
  const mine = (change: object) => g.players.map((p) => (p.id === me ? { ...p, ...change } : p))
  switch (action.type) {
    case 'aim':
      return g.step === 'pick' && g.picker === me ? { ...view, game: { ...g, aim: action.index } } : view
    case 'face':
      return { ...view, game: { ...g, players: mine({ face: action.face, faceAt: now }) } }
    case 'bait':
      return {
        ...view,
        game: {
          ...g,
          me: { ...g.me, bait: action.card },
          players: mine({ bait: action.card === null ? null : g.me.hand.indexOf(action.card) }),
        },
      }
    case 'arrange':
      return action.hand.length === g.me.hand.length ? { ...view, game: { ...g, me: { ...g.me, hand: action.hand } } } : view
    default:
      return view
  }
}

// ─── 온라인 ───

/** 서버가 답을 붙들고 있는 시간(14초)보다 넉넉하게 */
const SYNC_TIMEOUT = 24_000
/** 화면이 가려져 있는 동안 묻는 간격 */
const HIDDEN_GAP = 4_000
/** 게임 중이 아닌데 화면이 가려진 채 이만큼 지나면 쉰다 */
const HIDDEN_IDLE = 3 * 60_000
/** 화면을 켜 두었어도 이만큼 아무 일이 없으면 쉰다. 켜 둔 창 하나가 하루 종일 요청을 보내지 않게 한다. */
const QUIET_IDLE = 20 * 60_000

const BAD_LINK = '연결이 불안정해요. 다시 해 주세요.'
/** 뒤에 같은 동작이 또 있으면 앞의 것은 보낼 필요가 없다 */
const REPLACEABLE = new Set(['aim', 'face', 'bait', 'arrange'])

export function createOnlineRoom(id: string): RoomLink {
  const store = createStore()
  let session = 0
  let request: { controller: AbortController; at: number } | null = null
  let wakeUp: () => void = () => {}
  let quietSince = Date.now()
  let line: Promise<unknown> = Promise.resolve()

  /** 정해진 시간 동안, 시간이 없으면 깨울 때까지 쉰다 */
  const nap = (ms?: number) => {
    const woken = new Promise<void>((resolve) => { wakeUp = resolve })
    return ms === undefined ? woken : Promise.race([sleep(ms), woken])
  }
  const isIdle = (hiddenSince: number | null) =>
    !store.playing && ((hiddenSince !== null && Date.now() - hiddenSince > HIDDEN_IDLE) || Date.now() - quietSince > QUIET_IDLE)

  async function listen(mine: number) {
    let fails = 0
    let hiddenSince: number | null = null
    while (session === mine) {
      if (store.read().state === 'gone') return
      hiddenSince = document.hidden ? hiddenSince ?? Date.now() : null
      if (isIdle(hiddenSince)) {
        store.setState('idle')
        await nap()
        quietSince = Date.now()
        continue
      }
      if (document.hidden && fails === 0) await nap(HIDDEN_GAP)
      if (session !== mine) return

      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), SYNC_TIMEOUT)
      request = { controller, at: Date.now() }
      try {
        const before = store.v
        const reply = await gameApi.sync(id, before, store.since, controller.signal)
        if (session !== mine) return
        if (reply.status === 404) return store.setState('gone')
        if (!reply.room) throw new Error(`sync ${reply.status}`)
        if (reply.room.v !== before) quietSince = Date.now()
        store.accept(reply.room)
        fails = 0
      } catch {
        if (session !== mine) return
        fails++
        if (fails > 1) store.setState('lost')
        await nap(Math.min(8_000, 500 * 2 ** fails))
      } finally {
        clearTimeout(timer)
        request = null
      }
    }
  }

  function onVisible() {
    if (document.hidden) return
    // 휴대전화는 화면이 꺼지면 연결을 말없이 끊기도 한다. 오래 매달린 요청은 버리고 새로 묻는다.
    if (request && Date.now() - request.at > 15_000) request.controller.abort()
    wakeUp()
  }

  function reason(reply: ThiefReply): string | null {
    if (reply.room) return reply.error
    if (reply.status === 404) store.setState('gone')
    if (reply.status === 401) return '로그인이 풀렸어요. 다시 로그인해 주세요.'
    if (reply.status === 403) return '길드 멤버만 참가할 수 있어요.'
    return reply.error ?? BAD_LINK
  }

  async function call(run: () => Promise<ThiefReply>): Promise<string | null> {
    try {
      const reply = await run()
      if (reply.room) store.accept(reply.room)
      return reason(reply)
    } catch {
      return BAD_LINK
    }
  }

  return {
    subscribe: store.subscribe,
    read: store.read,
    clock: store.clock,
    open() {
      const mine = ++session
      quietSince = Date.now()
      void listen(mine)
      document.addEventListener('visibilitychange', onVisible)
      return () => {
        session++
        request?.controller.abort()
        wakeUp()
        document.removeEventListener('visibilitychange', onVisible)
      }
    },
    // 빠르게 누르면 뒤에 보낸 것이 먼저 도착할 수 있으므로 한 번에 하나씩 보낸다
    send(action) {
      quietSince = Date.now()
      store.expect(action)
      const turn = line.then(async () => {
        const later = store.sent.slice(store.sent.indexOf(action) + 1)
        const stale = REPLACEABLE.has(action.type)
          && later.some(({ type }) => type === action.type || (action.type === 'aim' && type === 'draw'))
        const error = stale ? null : await call(() => gameApi.act(id, action, store.since))
        store.settle(action)
        return error
      })
      line = turn
      return turn
    },
    join: () => call(() => gameApi.join(id, favoriteAnimal(), store.since)),
    wake() { wakeUp() },
  }
}

// ─── 연습 ───

const ME = 'me'

/** 혼자 하는 연습. 서버를 거치지 않고 브라우저 안에서 AI와 둔다. */
export function createPractice(name: string, mode: Mode, players: number): RoomLink {
  const store = createStore()
  const room = createRoom(ME, name, favoriteAnimal() ?? undefined, { mode, max: players }, Date.now(), Math.random)
  let timer: ReturnType<typeof setTimeout> | undefined

  const act = (action: RoomAction) => {
    const seat = room.seats.find(({ owner }) => owner === ME)!
    const error = roomAct(room, seat.id, action, Date.now(), Math.random)
    if (error === null) publish()
    return error
  }

  function publish() {
    room.v++
    // 게임은 제자리에서 바뀌므로 화면에는 베낀 것을 준다
    store.accept(structuredClone(roomView(room, ME, Date.now(), store.since)))
    schedule()
  }

  function schedule() {
    clearTimeout(timer)
    const due = room.game?.due ?? 0
    if (due > 0) timer = setTimeout(() => { if (roomTick(room, Date.now(), Math.random)) publish(); else schedule() }, Math.max(due - Date.now(), 16))
  }

  while (room.seats.length < players) act({ type: 'addBot' })
  act({ type: 'start' })
  clearTimeout(timer)

  return {
    subscribe: store.subscribe,
    read: store.read,
    clock: store.clock,
    open() {
      // 창을 다시 열 때까지 지난 시간은 치지 않는다
      if (room.game && isPlaying(room) && room.game.due > 0) room.game.due = Math.max(room.game.due, Date.now() + 300)
      schedule()
      return () => clearTimeout(timer)
    },
    send: (action) => Promise.resolve(act(action)),
    join: () => Promise.resolve(null),
    wake() {},
  }
}
