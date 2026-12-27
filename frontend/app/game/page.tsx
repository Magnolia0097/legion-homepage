'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import Bakery from '@/components/thief/Bakery'
import Lobby, { useRooms } from '@/components/thief/Lobby'
import Practice from '@/components/thief/Practice'
import Raccoon from '@/components/thief/Raccoon'
import RoomPage from '@/components/thief/RoomPage'
import { useSession } from '@/lib/session'

function GameHub() {
  const { isAdmin } = useSession()
  const { rooms } = useRooms()
  const people = rooms?.reduce((sum, room) => sum + room.people, 0) ?? 0

  return (
    <div className="th-page">
      <header className="th-head">
        <h1>게임</h1>
        <p>성심당 멤버들과 함께 즐기세요!</p>
      </header>
      <Link href="/game?mode=thief" className="th-hero">
        <Bakery><Raccoon x={452} y={132} width={230} height={230} /></Bakery>
        <h2>도둑잡기</h2>
        <p>{people > 0 ? `지금 ${people}명이 놀고 있어요` : '표정으로 속이고, 빵도둑을 떠넘기세요!'}</p>
      </Link>
      <ul className="th-games">
        <li><Link href="/marble"><span aria-hidden="true">🔮</span><strong>구슬치기</strong><small>구슬을 튕겨 상대를 밀어내고 배팅한 구슬을 가져가라!</small></Link></li>
        {isAdmin && <li><Link href="/rpg"><span aria-hidden="true">🏰</span><strong>성심당 RPG</strong><small>판타지 마을을 탐험하고 멤버들과 대화하자!</small></Link></li>}
      </ul>
    </div>
  )
}

function GamePageInner() {
  const params = useSearchParams()
  const room = params.get('room')
  if (room) return <RoomPage key={room} id={room} />
  switch (params.get('mode')) {
    case 'thief': return <Lobby />
    case 'practice': return <Practice />
    default: return <GameHub />
  }
}

export default function GamePage() {
  return (
    <Suspense fallback={<div className="loading-note flex items-center justify-center min-h-[50vh]"><p style={{ color: 'var(--text-muted)' }}>로딩 중...</p></div>}>
      <GamePageInner />
    </Suspense>
  )
}
