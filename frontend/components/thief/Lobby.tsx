'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import LoadError from '@/components/LoadError'
import { gameApi, type ThiefRoomItem } from '@/lib/api'
import { useSession } from '@/lib/session'
import { MODES } from '@/lib/thief/content'
import { favoriteAnimal, lastRoom, markGuideSeen } from '@/lib/thief/device'
import { MAX_PLAYERS, MIN_PLAYERS } from '@/lib/thief/rules'
import { unlock } from '@/lib/thief/sound'
import type { Mode } from '@/lib/thief/types'
import { useLoad } from '@/lib/useLoad'
import Bakery from './Bakery'
import Guide, { Tempers } from './Guide'
import { CountPicker, ModePicker } from './Pickers'
import Raccoon from './Raccoon'
import { Sheet } from './Sheets'
import './thief.css'

const POLL = 8_000

/** 열린 방 목록. 화면을 보고 있는 동안에만 몇 초마다 다시 묻는다. */
export function useRooms(): { rooms: ThiefRoomItem[] | null; failed: boolean; reload: () => void } {
  const [rooms, setRooms] = useState<ThiefRoomItem[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)
  useEffect(() => {
    let alive = true
    const load = () => {
      if (document.hidden) return
      gameApi.getRooms().then(
        (list) => { if (alive) { setRooms(list); setFailed(false) } },
        () => { if (alive) setFailed(true) },
      )
    }
    load()
    const timer = setInterval(load, POLL)
    document.addEventListener('visibilitychange', load)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
    }
  }, [round])
  return { rooms, failed, reload: () => setRound((n) => n + 1) }
}

export default function Lobby() {
  const router = useRouter()
  const { loggedIn } = useSession()
  const { rooms, failed, reload } = useRooms()
  const [open, setOpen] = useState<'create' | 'guide' | 'login' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [last] = useState(lastRoom)
  const sorted = rooms && [...rooms].sort((a, b) => Number(b.id === last) - Number(a.id === last))

  const enter = (id: string) => router.push(`/game?room=${id}`)

  async function create(mode: Mode, max: number) {
    if (busy) return
    setBusy(true)
    unlock()
    try {
      const { roomId } = await gameApi.createRoom(mode, max, favoriteAnimal())
      enter(roomId)
    } catch {
      setError('방을 만들지 못했어요. 길드 멤버로 로그인했는지 확인하고 다시 해 주세요.')
      setOpen(null)
      setBusy(false)
    }
  }

  return (
    <div className="th-page">
      <header className="th-hero">
        <Bakery><Raccoon x={452} y={132} width={230} height={230} /></Bakery>
        <h1>도둑잡기</h1>
        <p>표정으로 속이고, 빵도둑을 떠넘기세요!</p>
      </header>

      <div className="th-do">
        <button type="button" className="th-btn th-primary" onClick={() => setOpen(loggedIn ? 'create' : 'login')}>방 만들기</button>
        <div className="th-two">
          <Link href="/game?mode=practice" className="th-btn">혼자 연습하기</Link>
          <button type="button" className="th-btn" onClick={() => setOpen('guide')}>하는 법</button>
        </div>
      </div>
      {error && <p className="th-error" role="alert">{error}</p>}

      <section>
        <h2>열린 방</h2>
        {sorted === null
          ? (failed ? <LoadError what="방 목록을" onRetry={reload} /> : <p className="loading-note">불러오는 중…</p>)
          : sorted.length === 0
            ? <p>지금은 열린 방이 없어요. 방을 만들고 길드원을 불러 보세요!</p>
            : (
              <ul className="th-rooms">
                {sorted.map((room) => (
                  <li key={room.id} data-last={room.id === last || undefined}>
                    <button type="button" onClick={() => enter(room.id)}>
                      <span>
                        <strong>{room.host_name}의 방</strong>
                        <small>{MODES[room.mode]?.name} · 사람 {room.people}명{room.player_count > room.people ? `, AI ${room.player_count - room.people}명` : ''} · 정원 {room.max_players}명</small>
                      </span>
                      <em data-status={room.status}>{room.id === last ? '돌아가기' : room.status === 'waiting' ? '들어가기' : '게임 중'}</em>
                    </button>
                  </li>
                ))}
              </ul>
            )}
      </section>

      <Ranking />

      <section>
        <h2>손님 도감</h2>
        <p>AI 손님은 성격마다 표정을 짓는 버릇이 달라요. 외워 두면 빵도둑이 어디 있는지 보여요.</p>
        <Tempers />
      </section>

      {open === 'guide' && <Guide onClose={() => { markGuideSeen(); setOpen(null) }} />}
      {open === 'create' && <CreateRoom busy={busy} onCreate={(mode, max) => void create(mode, max)} onClose={() => setOpen(null)} />}
      {open === 'login' && (
        <Sheet title="로그인이 필요해요" onClose={() => setOpen(null)}>
          <p>방을 만들거나 참가하려면 길드 멤버로 로그인해 주세요. 혼자 연습하기는 로그인하지 않아도 할 수 있어요.</p>
          <Link href="/login" className="th-btn th-primary">로그인하기</Link>
        </Sheet>
      )}
    </div>
  )
}

function CreateRoom({ busy, onCreate, onClose }: { busy: boolean; onCreate: (mode: Mode, max: number) => void; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('party')
  const [max, setMax] = useState(8)
  return (
    <Sheet title="방 만들기" onClose={onClose}>
      <h3>게임 모드</h3>
      <ModePicker value={mode} onPick={setMode} />
      <h3>정원</h3>
      <CountPicker label="정원" value={max} from={MIN_PLAYERS} to={MAX_PLAYERS} onPick={setMax} />
      <p className="th-hint">사람이 모자라면 AI가 채워 줘요.</p>
      <button type="button" className="th-btn th-primary" disabled={busy} onClick={() => onCreate(mode, max)}>{busy ? '여는 중…' : '방 열기'}</button>
    </Sheet>
  )
}

function Ranking() {
  const { status, data, retry } = useLoad(gameApi.getRanking)
  if (data === null) return status === 'error' ? <section><h2>이달의 랭킹</h2><LoadError what="랭킹을" onRetry={retry} /></section> : null
  const { month, top, mine, thief } = data
  const rows = mine && mine.rank > top.length ? [...top, mine] : top
  return (
    <section className="appear">
      <h2>{month}월의 탈출왕</h2>
      {rows.length === 0
        ? <p>아직 기록이 없어요. 길드원 두 명 이상이 함께한 판부터 점수가 쌓여요.</p>
        : (
          <>
            <ol className="th-ranks">
              {rows.map((row) => (
                <li key={row.rank} data-me={row.me || undefined} data-gap={row.rank > top.length || undefined}>
                  <em>{row.rank}</em>
                  <p><strong>{row.nickname}</strong><small>{[`${row.games}판`, row.firsts > 0 && `1등 ${row.firsts}번`, row.caught > 0 && `체포 ${row.caught}번`].filter(Boolean).join(' · ')}</small></p>
                  <b>{row.points}점</b>
                </li>
              ))}
            </ol>
            {thief && <p className="th-worst"><Raccoon /><span><strong>{month}월의 빵도둑</strong><small>{thief.nickname} · 빵도둑 {thief.thief}번</small></span></p>}
          </>
        )}
    </section>
  )
}
