'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSession } from '@/lib/session'
import { rememberRoom } from '@/lib/thief/device'
import { createOnlineRoom, useRoomLink } from '@/lib/thief/link'
import { unlock } from '@/lib/thief/sound'
import Raccoon from './Raccoon'
import Table from './Table'
import WaitingRoom from './WaitingRoom'
import './thief.css'

/** 온라인 방: 대기실과 게임을 오간다 */
export default function RoomPage({ id }: { id: string }) {
  const router = useRouter()
  const { loggedIn } = useSession()
  const [link] = useState(() => createOnlineRoom(id))
  const snapshot = useRoomLink(link)
  const { state, room } = snapshot
  /** 결과를 다 보고 대기실로 간 판 */
  const [closed, setClosed] = useState<number | null>(null)
  const [arrived, setArrived] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!arrived && room) {
    setArrived(true)
    if (room.game?.step === 'over') setClosed(room.gameNo) // 이미 끝난 판의 결과부터 보여 주지 않는다
  }

  const seated = room !== null && room.me !== null
  useEffect(() => { if (seated) rememberRoom(id) }, [seated, id])

  const toLobby = () => router.push('/game?mode=thief')
  function leave() {
    if (seated) void link.send({ type: 'leave' })
    rememberRoom('')
    toLobby()
  }
  async function join() {
    unlock()
    setError(await link.join())
  }

  if (state === 'gone') {
    return (
      <div className="th-page th-closed">
        <Raccoon />
        <h1>방이 없어졌어요</h1>
        <p>모두 떠나서 문을 닫았어요.</p>
        <Link className="th-btn th-primary" href="/game?mode=thief">다른 방 보기</Link>
      </div>
    )
  }
  if (!room) {
    return (
      <div className="th-page th-closed loading-note">
        <p>{state === 'lost' ? '연결이 불안정해요. 다시 잇는 중…' : '방에 들어가는 중…'}</p>
      </div>
    )
  }

  const { game } = room
  const playing = game !== null && game.step !== 'over'
  const isHost = room.me === room.host
  const joinButton = loggedIn
    ? <button type="button" className="th-btn th-primary" onClick={() => void join()}>{room.canReturn ? '내 자리로 돌아가기' : '참가하기'}</button>
    : <Link className="th-btn th-primary" href="/login" onClick={() => rememberRoom(id)}>로그인하고 참가하기</Link>

  return (
    <>
      {game && closed !== room.gameNo ? (
        <Table
          link={link}
          snapshot={snapshot}
          onExit={leave}
          exitNote={seated && game.me && playing ? '지금 나가면 AI가 내 카드를 이어받아요. 이 판이 끝나기 전에는 언제든 돌아올 수 있어요.' : undefined}
          guest={seated
            ? <p>다음 판부터 함께해요. 이번 판은 구경해 주세요.</p>
            : <><p>{error ?? '구경하는 중이에요. 참가하면 AI의 자리를 이어받아요.'}</p>{joinButton}</>}
          after={(
            <>
              {!seated ? joinButton
                : isHost ? <button type="button" className="th-btn th-primary" onClick={() => void link.send({ type: 'start' })}>한 판 더</button>
                  : <p>방장이 다음 판을 열면 바로 이어져요.</p>}
              <div className="th-two">
                <button type="button" className="th-btn" onClick={() => setClosed(room.gameNo)}>대기실로</button>
                <button type="button" className="th-btn" onClick={leave}>나가기</button>
              </div>
            </>
          )}
        />
      ) : <WaitingRoom id={id} link={link} room={room} loggedIn={loggedIn} onLeave={leave} />}
      {state === 'idle' && createPortal(
        <div className="th-idle">
          <p>오래 조용해서 잠시 쉬고 있어요.</p>
          <button type="button" className="th-btn th-primary" onClick={() => link.wake()}>다시 잇기</button>
        </div>,
        document.body,
      )}
    </>
  )
}
