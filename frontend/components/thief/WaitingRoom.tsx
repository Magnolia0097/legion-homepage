'use client'

import Link from 'next/link'
import { useState } from 'react'
import { MODES, TEMPERS } from '@/lib/thief/content'
import { hasSeenGuide, markGuideSeen, rememberAnimal, rememberRoom } from '@/lib/thief/device'
import type { RoomLink } from '@/lib/thief/link'
import { COZY, type RoomAction, type RoomView } from '@/lib/thief/room'
import { unlock } from '@/lib/thief/sound'
import Animal from './Animal'
import Guide from './Guide'
import { AnimalPicker, ModePicker } from './Pickers'

/** 게임을 시작하기 전에 모이는 곳 */
export default function WaitingRoom({ id, link, room, loggedIn, onLeave }: {
  id: string
  link: RoomLink
  room: RoomView
  loggedIn: boolean
  onLeave: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [guide, setGuide] = useState(false)
  const [isNew, setIsNew] = useState(() => !hasSeenGuide())
  const seats = room.seats.filter((seat) => !seat.left)
  const mine = seats.find((seat) => seat.id === room.me)
  const host = seats.find((seat) => seat.id === room.host)
  const isHost = room.me === room.host
  const empty = room.max - seats.length
  const willAdd = Math.max(Math.min(COZY, room.max) - seats.length, 0)

  const send = async (action: RoomAction) => setError(await link.send(action))

  async function invite() {
    const url = `${location.origin}/game/?room=${id}`
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ title: '도둑잡기', text: '빵집에 도둑이 들었어요. 같이 잡아요!', url }).catch(() => { /* 보내지 않고 닫았다 */ })
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2_500)
    } catch {
      window.prompt('이 주소를 복사하세요.', url)
    }
  }

  return (
    <div className="th-page th-waiting">
      <header className="th-head">
        <h1>대기실</h1>
        <p>{host ? `${host.name}의 방` : ''} · {seats.length}/{room.max}명</p>
      </header>

      <ul className="th-seats">
        {seats.map((seat) => (
          <li key={seat.id} data-me={seat.id === room.me || undefined} data-offline={seat.offline || undefined}>
            <Animal animal={seat.animal} face={seat.id === room.me ? 'smile' : 'calm'} />
            <strong>{seat.name}</strong>
            <small>{[seat.id === room.host && '방장', seat.id === room.me && '나', seat.temper && TEMPERS[seat.temper].name, seat.offline && '자리 비움'].filter(Boolean).join(' · ')}</small>
            {isHost && seat.id !== room.me && (
              <button type="button" aria-label={`${seat.name} 내보내기`} onClick={() => void send({ type: 'kick', seat: seat.id })}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg>
              </button>
            )}
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li key={`empty${i}`} className="th-vacant">
            {isHost && i === 0
              ? <button type="button" onClick={() => void send({ type: 'addBot' })}><i aria-hidden="true">+</i>AI 부르기</button>
              : <span>빈자리</span>}
          </li>
        ))}
      </ul>

      {error && <p className="th-error" role="alert">{error}</p>}

      <div className="th-do">
        {!mine ? (
          loggedIn
            ? <button type="button" className="th-btn th-primary" onClick={async () => { unlock(); setError(await link.join()) }}>참가하기</button>
            : (
              <>
                <Link href="/login" className="th-btn th-primary" onClick={() => rememberRoom(id)}>로그인하고 참가하기</Link>
                <p>로그인한 다음 게임 메뉴의 도둑잡기로 오면 이 방이 맨 위에 있어요.</p>
              </>
            )
        ) : isHost ? (
          <>
            <button type="button" className="th-btn th-primary" onClick={() => { unlock(); void send({ type: 'start' }) }}>시작하기</button>
            {willAdd > 0 && <p>빈자리에 AI {willAdd}명을 채워서 시작해요.</p>}
          </>
        ) : <p className="th-wait">{room.game && room.game.step !== 'over' ? '게임이 진행 중이에요.' : '방장이 시작하기를 기다리고 있어요.'}</p>}
        <button type="button" className="th-btn" onClick={() => void invite()}>{copied ? '링크를 복사했어요' : '초대 링크 보내기'}</button>
      </div>

      {isNew && (
        <button type="button" className="th-new" onClick={() => setGuide(true)}>
          <strong>처음이세요?</strong><span>기다리는 동안 하는 법을 읽어 보세요.</span>
        </button>
      )}

      <section>
        <h2>게임 모드</h2>
        {isHost ? <ModePicker value={room.mode} onPick={(mode) => void send({ type: 'mode', mode })} /> : <p><b>{MODES[room.mode].name}</b> {MODES[room.mode].text}</p>}
      </section>

      {mine && (
        <section>
          <h2>내 캐릭터</h2>
          <AnimalPicker value={mine.animal} taken={seats.filter((seat) => !seat.bot && seat !== mine).map((seat) => seat.animal)}
            onPick={(animal) => { rememberAnimal(animal); void send({ type: 'animal', animal }) }} />
        </section>
      )}

      <p className="th-links">
        <button type="button" onClick={() => setGuide(true)}>하는 법</button>
        <button type="button" onClick={onLeave}>{mine ? '방에서 나가기' : '다른 방 보기'}</button>
      </p>
      {guide && <Guide onClose={() => { markGuideSeen(); setIsNew(false); setGuide(false) }} />}
    </div>
  )
}
