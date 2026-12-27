'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useSession } from '@/lib/session'
import { addPracticeResult, favoriteAnimal, hasSeenGuide, markGuideSeen, practiceRecord, rememberAnimal } from '@/lib/thief/device'
import { createPractice, useRoomLink, type RoomLink } from '@/lib/thief/link'
import { unlock } from '@/lib/thief/sound'
import type { Mode } from '@/lib/thief/types'
import Guide from './Guide'
import { useNewEvents } from './hooks'
import { AnimalPicker, CountPicker, ModePicker } from './Pickers'
import Table from './Table'
import './thief.css'

/** 혼자 하는 연습. 로그인하지 않아도 되고 서버를 쓰지 않는다. */
export default function Practice() {
  const router = useRouter()
  const { loggedIn, nickname } = useSession()
  const [mode, setMode] = useState<Mode>('party')
  const [players, setPlayers] = useState(4)
  const [animal, setAnimal] = useState(() => favoriteAnimal() ?? 'rabbit')
  const [link, setLink] = useState<RoomLink | null>(null)
  const [guide, setGuide] = useState(false)

  function start() {
    rememberAnimal(animal)
    setLink(createPractice(loggedIn ? nickname : '나', mode, players))
  }
  const exit = () => router.push('/game?mode=thief')

  if (link) return <Game link={link} onSetup={() => setLink(null)} onExit={exit} />
  return (
    <div className="th-page">
      <header className="th-head">
        <h1>혼자 연습하기</h1>
        <p>성격이 저마다 다른 AI 손님과 겨뤄요.</p>
      </header>
      <section>
        <h2>게임 모드</h2>
        <ModePicker value={mode} onPick={setMode} />
      </section>
      <section>
        <h2>몇 명이서 할까요?</h2>
        <CountPicker label="나를 포함한 인원" value={players} from={3} to={8} onPick={setPlayers} />
      </section>
      <section>
        <h2>내 캐릭터</h2>
        <AnimalPicker value={animal} onPick={setAnimal} />
      </section>
      <div className="th-do">
        <button type="button" className="th-btn th-primary" onClick={() => { unlock(); if (hasSeenGuide()) start(); else setGuide(true) }}>시작하기</button>
      </div>
      <p className="th-links">
        <button type="button" onClick={exit}>돌아가기</button>
      </p>
      {guide && <Guide done="게임 시작" onClose={() => { markGuideSeen(); setGuide(false); start() }} />}
    </div>
  )
}

function Game({ link, onSetup, onExit }: { link: RoomLink; onSetup: () => void; onExit: () => void }) {
  const snapshot = useRoomLink(link)
  const room = snapshot.room!
  const result = room.game?.result ?? null
  const [record, setRecord] = useState(practiceRecord)
  useNewEvents(snapshot.events, link.clock, (event) => {
    const mine = event.t === 'over' && result?.rows.find((row) => row.id === room.me)
    if (!mine) return
    addPracticeResult(mine.place, mine.thief)
    setRecord(practiceRecord())
  })

  return (
    <Table
      link={link}
      snapshot={snapshot}
      onExit={onExit}
      exitNote={result ? undefined : '지금 나가면 이 판은 사라져요.'}
      note={<p className="th-record">연습 {record.games}판 · 1등 {record.firsts}번 · 빵도둑 {record.thief}번</p>}
      after={(
        <>
          <button type="button" className="th-btn th-primary" onClick={() => void link.send({ type: 'start' })}>한 판 더</button>
          <div className="th-two">
            <button type="button" className="th-btn" onClick={onSetup}>설정 바꾸기</button>
            <button type="button" className="th-btn" onClick={onExit}>나가기</button>
          </div>
        </>
      )}
    />
  )
}
