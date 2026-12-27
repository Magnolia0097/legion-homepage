import { Hono, type Context, type Next } from 'hono'
import type { Env, Variables } from '../types'
import { verifyFirebaseToken } from '../auth'
import { requireLoggedInUser } from '../middleware/user'
// 규칙은 혼자 하는 연습(브라우저)과 같은 코드를 쓴다. 프론트엔드 빌드가 자기 폴더 밖을 읽지 못해서 저쪽에 두었다.
import { pointsOf } from '../../../frontend/lib/thief/engine.ts'
import { player } from '../../../frontend/lib/thief/rules.ts'
import {
  createRoom, hasPeople, isPlaying, joinRoom, keepAlive, roomAct, roomTick, roomView, seatOf,
  type Room, type RoomAction, type RoomSeat,
} from '../../../frontend/lib/thief/room.ts'
import type { Animal, Mode } from '../../../frontend/lib/thief/types.ts'

// 도둑잡기 방의 저장과 전달. 방 하나는 game_rooms.state에 통째로 들어 있다.
//
// 상시 연결(WebSocket) 없이 실시간처럼 보이게 하는 방법:
// - 화면은 sync를 보내고, 서버는 방이 바뀔 때까지(길어야 HOLD) 응답을 붙들고 있는다.
// - 정해진 시각이 되면 넘어가야 하는 일(AI의 차례, 시간 초과)은 기다리던 sync 가운데 먼저 알아챈 쪽이 처리한다.
//   그래서 아무도 보고 있지 않은 방은 멈춰 있고 비용도 들지 않는다.

type App = { Bindings: Env; Variables: Variables }
type DB = Env['DB']

const app = new Hono<App>()

// 요청 하나에 DB 조회가 50번까지라서(무료 플랜) HOLD / CHECK는 30을 넘지 않게 한다
const HOLD = 14_000
const CHECK = 550
/** 내 차례와 상관없는 변화는 이만큼 모아서 보낸다. 요청 수가 절반으로 준다. */
const CALM = 1_300
const SEEN_EVERY = 25_000

const GONE = '방이 없어졌어요.'
const BUSY = '잠시 후 다시 시도해 주세요.'

const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function newRoomId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => chars[Math.floor(rng() * chars.length)]).join('')
}

/** 방 안의 요청은 자주 오므로 토큰만 확인한다(회원인지는 들어올 때 확인했다). 토큰이 없으면 구경꾼이다. */
async function identify(c: Context<App>, next: Next) {
  const token = c.req.header('Authorization')?.replace('Bearer ', '')
  const user = token ? await verifyFirebaseToken(token, c.env.FIREBASE_PROJECT_ID) : null
  if (token && !user) return c.json({ error: 'Invalid token' }, 401)
  c.set('userEmail', user?.email.toLowerCase() ?? '')
  await next()
}

async function readBody<T>(c: Context<App>): Promise<Partial<T>> {
  const body: unknown = await c.req.json().catch(() => null)
  return body !== null && typeof body === 'object' ? (body as Partial<T>) : {}
}

async function load(db: DB, id: string): Promise<Room | null> {
  const row = await db.prepare('SELECT state FROM game_rooms WHERE id = ?').bind(id).first<{ state: string }>()
  const room = row && (JSON.parse(row.state) as Room)
  return room?.rev === 2 ? room : null // 예전 형식의 방은 없는 방으로 본다
}

/**
 * 방을 읽어 고치고 저장한다. 그사이 다른 요청이 먼저 고쳤으면(v가 다르면) 새로 읽어 다시 한다.
 * change가 까닭을 돌려주면 저장하지 않는다.
 */
async function edit(
  db: DB, id: string, change: (room: Room, now: number) => string | null,
): Promise<{ room: Room | null; error: string | null }> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const room = await load(db, id)
    if (!room) return { room: null, error: GONE }
    const { v } = room
    const wasPlaying = isPlaying(room)
    const error = change(room, Date.now())
    if (error !== null) return { room, error }

    room.v++
    const saved = await db.prepare(
      `UPDATE game_rooms SET state = ?, status = ?, host_name = ?, updated_at = datetime('now')
       WHERE id = ? AND json_extract(state, '$.v') = ?`
    ).bind(JSON.stringify(room), statusOf(room), hostName(room), id, v).run()
    if (saved.meta.changes > 0) {
      if (wasPlaying && !isPlaying(room)) await record(db, id, room)
      return { room, error: null }
    }
    await sleep(20 + rng() * 60)
  }
  return { room: null, error: BUSY }
}

const statusOf = (room: Room) => (!hasPeople(room) ? 'finished' : isPlaying(room) ? 'playing' : 'waiting')
const hostName = (room: Room) => room.seats.find((seat) => seat.id === room.host)?.name ?? ''

/** 판이 끝나면 랭킹에 남긴다. AI하고만 한 판과, 중간에 AI 자리를 이어받은 사람은 뺀다. */
async function record(db: DB, id: string, room: Room) {
  const g = room.game!
  const people = room.seats.filter((seat) => seat.owner && !seat.late && g.players.some((p) => p.id === seat.id))
  if (people.length < 2) return
  await ensureResults(db)
  await db.batch(people.map((seat) => {
    const p = player(g, seat.id)
    return db.prepare(
      `INSERT OR IGNORE INTO thief_results
         (room_id, game_no, email, nickname, players, place, points, is_thief, caught, passes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id, room.gameNo, seat.owner, seat.name, g.players.length, p.place, pointsOf(g, p),
      p.place === g.players.length ? 1 : 0, p.tally.caught, p.tally.passes,
    )
  }))
}

let resultsReady = false
async function ensureResults(db: DB) {
  if (resultsReady) return
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS thief_results (
         id        INTEGER PRIMARY KEY AUTOINCREMENT,
         room_id   TEXT    NOT NULL,
         game_no   INTEGER NOT NULL,
         email     TEXT    NOT NULL,
         nickname  TEXT    NOT NULL,
         players   INTEGER NOT NULL,
         place     INTEGER NOT NULL,
         points    INTEGER NOT NULL,
         is_thief  INTEGER NOT NULL DEFAULT 0,
         caught    INTEGER NOT NULL DEFAULT 0,
         passes    INTEGER NOT NULL DEFAULT 0,
         played_at TEXT    NOT NULL DEFAULT (datetime('now')),
         UNIQUE (room_id, game_no, email)
       )`
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_thief_results_played ON thief_results (played_at)'),
  ])
  resultsReady = true
}

// ─── 로비 ───

// 방 목록. 사람이 있는 방은 sync가 계속 updated_at을 새로 쓰므로, 조용한 방은 모두 떠난 방이다.
app.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, host_name, max_players, status, created_at,
            json_extract(state, '$.mode') AS mode,
            (SELECT COUNT(*) FROM json_each(state, '$.seats') WHERE NOT json_extract(value, '$.left')) AS player_count,
            (SELECT COUNT(*) FROM json_each(state, '$.seats')
              WHERE NOT json_extract(value, '$.left') AND NOT json_extract(value, '$.bot')) AS people
     FROM game_rooms
     WHERE status IN ('waiting', 'playing') AND json_extract(state, '$.rev') = 2
       AND updated_at > datetime('now', '-2 minutes')
     ORDER BY status = 'playing', created_at DESC
     LIMIT 20`
  ).all()
  return c.json(results)
})

app.post('/', requireLoggedInUser, async (c) => {
  const db = c.env.DB
  const { mode, max, animal } = await readBody<{ mode: Mode; max: number; animal: Animal }>(c)
  const now = Date.now()
  const room = createRoom(c.get('userEmail'), c.get('userNickname'), animal, { mode: mode ?? 'party', max: Number(max) }, now, rng)
  const id = newRoomId()
  await db.batch([
    // 끝난 방과 오래된 방은 새 방을 만들 때 함께 치운다
    db.prepare(
      `DELETE FROM game_rooms
       WHERE (status = 'finished' AND updated_at < datetime('now', '-1 hour')) OR updated_at < datetime('now', '-3 hours')`
    ),
    db.prepare(
      `INSERT INTO game_rooms (id, host_email, host_name, max_players, status, state) VALUES (?, ?, ?, ?, 'waiting', ?)`
    ).bind(id, c.get('userEmail'), hostName(room), room.max, JSON.stringify(room)),
  ])
  return c.json({ roomId: id })
})

// 이번 달(한국 시간) 랭킹. 닉네임만 내보낸다.
app.get('/ranking', identify, async (c) => {
  const db = c.env.DB
  await ensureResults(db)
  const KST = 9 * 3600_000
  const today = new Date(Date.now() + KST)
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1) - KST)

  // MAX(id)와 함께 고른 nickname은 가장 최근 판의 닉네임이다
  const { results } = await db.prepare(
    `SELECT email, nickname, MAX(id) AS latest, COUNT(*) AS games, SUM(points) AS points,
            SUM(place = 1) AS firsts, SUM(is_thief) AS thief, SUM(caught) AS caught
     FROM thief_results WHERE played_at >= ?
     GROUP BY email ORDER BY points DESC, games ASC, latest ASC`
  ).bind(monthStart.toISOString().slice(0, 19).replace('T', ' ')).all<{
    email: string; nickname: string; games: number; points: number; firsts: number; thief: number; caught: number
  }>()

  const rows = results.map(({ email, nickname, games, points, firsts, thief, caught }, i) => ({
    rank: i + 1, nickname, games, points, firsts, thief, caught, me: email === c.get('userEmail'),
  }))
  const thief = rows.reduce<(typeof rows)[number] | null>((most, row) => (row.thief > (most?.thief ?? 0) ? row : most), null)
  return c.json({ month: today.getUTCMonth() + 1, top: rows.slice(0, 10), mine: rows.find((row) => row.me) ?? null, thief })
})

// ─── 방 안 ───

app.post('/:id/join', requireLoggedInUser, async (c) => {
  const { animal, since } = await readBody<{ animal: Animal; since: number }>(c)
  const email = c.get('userEmail')
  const { room, error } = await edit(c.env.DB, c.req.param('id'), (room, now) =>
    joinRoom(room, email, c.get('userNickname'), animal, now, rng))
  if (!room) return c.json({ error }, error === GONE ? 404 : 503)
  return c.json({ error, room: roomView(room, email, Date.now(), Number(since) || 0) })
})

app.post('/:id/act', identify, async (c) => {
  const { action, since } = await readBody<{ action: RoomAction; since: number }>(c)
  const email = c.get('userEmail')
  if (typeof action?.type !== 'string') return c.json({ error: '알 수 없는 동작이에요.' }, 400)
  const { room, error } = await edit(c.env.DB, c.req.param('id'), (room, now) => {
    const seat = seatOf(room, email)
    if (!seat) return '이 방에 참가하고 있지 않아요.'
    seat.seen = now
    return roomAct(room, seat.id, action, now, rng)
  })
  if (!room) return c.json({ error }, error === GONE ? 404 : 503)
  return c.json({ error, room: roomView(room, email, Date.now(), Number(since) || 0) })
})

/** v와 달라진 것이 생기면 방의 모습을 돌려준다. 일어난 일은 since번 다음 것만 담는다. */
app.post('/:id/sync', identify, async (c) => {
  const db = c.env.DB
  const id = c.req.param('id')
  const email = c.get('userEmail')
  const body = await readBody<{ v: number; since: number }>(c)
  const since = Number(body.since) || 0
  const started = Date.now()

  let room = await load(db, id)
  if (!room) return c.json({ error: GONE }, 404)
  const seat = seatOf(room, email)
  if (seat && !seat.left && started - seat.seen > SEEN_EVERY) {
    room = (await edit(db, id, (latest, now) => {
      const mine = seatOf(latest, email)
      if (mine) keepAlive(latest, mine, now)
      return null
    })).room ?? room
  }

  for (;;) {
    const now = Date.now()
    const due = room.game?.due ?? 0
    if (due > 0 && now >= due) {
      const next: Room | null = (await edit(db, id, (latest, at) => (roomTick(latest, at, rng) ? null : ''))).room
      if (next) room = next
    }

    const waited = Date.now() - started
    const fresh = room.v !== body.v
    if (waited >= HOLD || (fresh && (waited >= CALM || isUrgent(room, seat)))) {
      return c.json({ error: null, room: roomView(room, email, Date.now(), since) })
    }

    const untilDue: number = room.game?.due ? room.game.due - Date.now() : CHECK
    await sleep(Math.min(CHECK, Math.max(untilDue, 20)))

    const head = await db.prepare(`SELECT json_extract(state, '$.v') AS v FROM game_rooms WHERE id = ?`).bind(id).first<{ v: number }>()
    if (!head) return c.json({ error: GONE }, 404)
    if (head.v !== room.v) room = (await load(db, id)) ?? room
  }
})

/** 바로 알려야 하는가: 게임 밖이거나, 내가 고르는 중이거나, 누가 내 카드를 고르는 중이다 */
function isUrgent(room: Room, seat: RoomSeat | null): boolean {
  if (!isPlaying(room)) return true
  return seat !== null && (room.game!.picker === seat.id || room.game!.target === seat.id)
}

export default app
