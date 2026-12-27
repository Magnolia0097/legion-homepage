'use client'

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BREADS, FACE_BUTTONS, MODES } from '@/lib/thief/content'
import type { RoomLink, Snapshot } from '@/lib/thief/link'
import type { RoomAction } from '@/lib/thief/room'
import { nextSoundMode, play, setTense, soundMode, startMusic, stopMusic, subscribeSound, unlock, type SoundMode } from '@/lib/thief/sound'
import { THIEF, type Card, type Face, type GameEvent, type GameView, type Item, type SeatId } from '@/lib/thief/types'
import { describe, josa, of } from '@/lib/thief/words'
import { furOf } from './Animal'
import Bakery from './Bakery'
import Cinema, { REVEAL_MS, type Change } from './Cinema'
import { Faces, Tools } from './Dock'
import Flights, { type Flight } from './Flights'
import Guide from './Guide'
import Hand from './Hand'
import { buzz, useNewEvents, usePast, useSecondsLeft, useWakeLock } from './hooks'
import { HappeningIcon } from './icons'
import Results from './Results'
import Ring from './Ring'
import { isCinema, sceneOf, type StageEvent } from './scene'
import { ItemSheet, LogList, People, ReportSheet, SeatSheet, Sheet, TalkSheet } from './Sheets'
import Stage from './Stage'
import './thief.css'

type Open =
  | { kind: 'item'; item: Item }
  | { kind: 'report'; who: SeatId | null }
  | { kind: 'seat'; who: SeatId }
  | { kind: 'talk' | 'log' | 'guide' | 'exit' }

interface Props {
  link: RoomLink
  snapshot: Snapshot
  /** 나가기 전에 확인할 말. 없으면 바로 나간다. */
  exitNote?: string
  /** 구경하는 사람에게 손패 대신 보여 줄 것 */
  guest?: ReactNode
  /** 결과 아래에 덧붙일 말 */
  note?: ReactNode
  /** 결과 화면의 버튼 */
  after: ReactNode
  onExit: () => void
}

/** 게임 화면. 사이트의 머리말과 탭까지 모두 덮는다. */
export default function Table({ link, snapshot, exitNote, guest, note, after, onExit }: Props) {
  const { room, events, state } = snapshot
  const { clock } = link
  const g = room!.game!
  const me = g.me ? room!.me : null
  const mine = g.players.find((p) => p.id === me)
  const nameOf = (id: SeatId) => (id === me ? '나' : g.players.find((p) => p.id === id)?.name ?? '')
  const playing = g.me !== null && mine !== undefined && mine.place === 0 && g.step !== 'over'
  const canAct = playing && g.step === 'pick' && g.picker === me
  const isWatched = playing && g.step === 'pick' && g.target === me
  const scene = sceneOf(events)
  const cinema = (g.step === 'show' || g.step === 'deal') && isCinema(scene) ? scene : null

  const [open, setOpen] = useState<Open | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const [drawing, setDrawing] = useState<number | null>(null)
  const [change, setChange] = useState<Change | null>(null)
  const nextId = useRef(1)
  const before = useRef<{ hand: Card[]; items: Item[] }>({ hand: [], items: [] })
  const stung = useRef(false)

  useWakeLock()
  useMusic(g.closing || g.duel)

  const tell = (text: string) => setToast({ id: nextId.current++, text })
  const fly = (list: Omit<Flight, 'id'>[]) => setFlights((now) => [...now, ...list.map((flight) => ({ ...flight, id: nextId.current++ }))])

  async function send(action: RoomAction) {
    const error = await link.send(action)
    if (error) tell(error)
  }

  async function draw(index: number) {
    if (drawing !== null) return
    setDrawing(index)
    await send({ type: 'draw', index })
    setDrawing(null)
  }

  useNewEvents(events, clock, (event) => {
    if (g.step === 'over' && event.t !== 'over') return // 결과로 건너뛰면 남은 일이 한꺼번에 온다
    react(event, me, { stung: stung.current })
    switch (event.t) {
      case 'turn':
        stung.current = false
        break
      case 'draw':
        if (event.by !== me) fly([{ from: event.from, to: event.by }])
        break
      case 'toss':
        fly([{ from: event.by, to: event.to, bread: 1 + (event.n % 20) }])
        break
      case 'item':
        if (event.item === 'gift' && event.to) fly([{ from: event.by, to: event.to }, { from: event.to, to: event.by, delay: 180 }])
        break
      case 'happening': {
        if (event.kind === 'treat' && playing) {
          setChange({ n: event.n, item: g.me!.items.length > before.current.items.length ? g.me!.items.at(-1) : null })
        }
        if (event.kind !== 'pass') break
        const ring = g.players.filter((p) => p.place === 0)
        fly(ring.map((p, i) => ({ from: p.id, to: ring[(i + g.dir + ring.length) % ring.length].id, delay: 700 })))
        if (g.me) setChange({ n: event.n, swap: swapOf(event.n, before.current.hand, g.me.hand, events, me) })
        break
      }
      case 'away': case 'back': case 'takeover': {
        const line = describe(event, me, nameOf)
        if (line) tell(line)
        break
      }
    }
  })
  // 위의 처리가 끝난 다음에 갱신해야 바뀌기 전의 손을 알 수 있다
  useEffect(() => { before.current = { hand: g.me?.hand ?? [], items: g.me?.items ?? [] } })

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const face = FACE_BUTTONS[Number(e.key) - 1]
    if (face && mine && !e.repeat && !document.querySelector('dialog[open]')) void send({ type: 'face', face })
  })
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', listener)
    document.documentElement.classList.add('th-lock')
    return () => {
      window.removeEventListener('keydown', listener)
      document.documentElement.classList.remove('th-lock')
    }
  }, [])
  useEffect(() => {
    if (!canAct) return
    const title = document.title
    document.title = '내 차례! | 도둑잡기'
    return () => { document.title = title }
  }, [canAct])

  const stamps = useStamps(`${room!.gameNo}-${g.turn}-${g.target}`, g)
  const overAt = g.step === 'over' ? events.findLast((event) => event.t === 'over')?.at ?? 0 : Infinity
  const revealed = usePast(overAt + REVEAL_MS, clock)
  const [skipped, setSkipped] = useState(0)
  const showResult = g.result !== null && (revealed || skipped === room!.gameNo)

  const itemBlock = g.duel ? '최후의 대결에서는 아이템을 쓸 수 없어요.'
    : g.me?.itemUsed ? '아이템은 한 턴에 하나만 쓸 수 있어요.'
      : canAct ? null : '내가 고를 차례에 쓸 수 있어요.'
  const reportBlock = g.me?.reportBlock ?? (canAct ? null : '내가 고를 차례에 신고할 수 있어요.')
  const picker = g.players.find((p) => p.id === g.picker)!
  const alone = g.players.filter((p) => !p.bot).length === 1
  const close = () => setOpen(null)

  return createPortal(
    <div className="th" data-tense={g.closing || undefined} data-duel={g.duel || undefined} data-mine={canAct || undefined}>
      <Bakery className="th-scene" />
      <div className="th-main">
        <header className="th-top">
          <button type="button" className="th-icon" aria-label="나가기" onClick={() => (exitNote ? setOpen({ kind: 'exit' }) : onExit())}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>
          </button>
          <strong>{MODES[g.mode].name}</strong>
          {g.mode === 'party' && !g.closing && !g.duel && g.step !== 'over' && (
            <button type="button" className="th-chip" aria-label={`${g.oven}턴 뒤에 사건`} onClick={() => tell(`${g.oven}턴 뒤에 깜짝 사건이 일어나요.`)}>
              <HappeningIcon kind="treat" /> {g.oven}턴
            </button>
          )}
          {!g.duel && g.step !== 'over' && (
            <button type="button" className="th-chip" data-hot={g.closing || g.closingIn <= 5 || undefined}
              aria-label={g.closing ? '마감 중' : `마감까지 ${g.closingIn}턴`}
              onClick={() => tell(g.closing ? '마감 중이에요. 턴마다 빵이 한 쌍씩 팔려 나가요.' : `${g.closingIn}턴 뒤에 마감이 시작돼요. 그때부터 빵이 한 쌍씩 팔려 나가요.`)}>
              <HappeningIcon kind="closing" /> {g.closing ? '마감 중' : `${g.closingIn}턴`}
            </button>
          )}
          <span className="th-space" />
          <button type="button" className="th-icon th-only-narrow" aria-label="기록" onClick={() => setOpen({ kind: 'log' })}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v16H6zM9.5 9h5M9.5 13h5" /></svg>
          </button>
          <button type="button" className="th-icon" aria-label="하는 법" onClick={() => setOpen({ kind: 'guide' })}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18.5v.1" /></svg>
          </button>
          <SoundButton />
        </header>

        <Ring g={g} me={me} events={events} clock={clock} onStage={onStageNow(g, me, scene)} onSeat={(p) => (p.id === me ? setOpen({ kind: 'talk' }) : setOpen({ kind: 'seat', who: p.id }))} />

        <Stage g={g} me={me} events={events} clock={clock} stamps={stamps} drawing={drawing}
          scene={scene && !isCinema(scene) ? (scene as StageEvent) : null}
          onAim={(index) => void send({ type: 'aim', index })}
          onDraw={(index) => void draw(index)}
          onFlip={() => { stung.current = true; void send({ type: 'flip' }) }} />

        <div className="th-guide" data-call={canAct || isWatched || undefined}>
          <p role="status">{state === 'lost' ? '연결이 끊겼어요. 다시 잇는 중…' : guideOf(g, me, scene, nameOf)}</p>
          {canAct && g.aim !== null && (
            <button type="button" className="th-btn th-primary" disabled={drawing !== null} onClick={() => void draw(g.aim!)}>뽑기</button>
          )}
          {g.timed && g.due > 0 && !picker.bot && !picker.away && (g.step === 'pick' || g.step === 'peel') && (
            <Countdown key={g.due} due={g.due} clock={clock} mine={g.picker === me} />
          )}
        </div>

        {!mine || !g.me ? <div className="th-mine th-guest">{guest}</div> : (
          <div className="th-mine">
            {mine.place > 0 && g.step !== 'over' ? (
              <div className="th-bet">
                <p><b>{mine.place}등으로 탈출했어요!</b> {g.me.bet ? `내 예측은 ${nameOf(g.me.bet)}. 끝까지 지켜보세요.` : '빵도둑은 결국 누가 될까요? 맞히면 1점이에요.'}</p>
                {!g.me.bet && <People people={g.players.filter((p) => p.place === 0)} value={null} onPick={(who) => void send({ type: 'bet', who })} />}
                {alone && <button type="button" className="th-btn" onClick={() => void send({ type: 'skip' })}>결과 바로 보기</button>}
              </div>
            ) : (
              <Hand hand={g.me.hand} gold={g.gold} bait={g.me.bait} tray={g.me.tray} locked={isWatched}
                aimed={isWatched && g.aim !== null ? { index: g.aim, fur: furOf(picker.animal) } : null}
                onBait={(card) => { play('tap'); void send({ type: 'bait', card }) }}
                onArrange={(hand) => { play('flip'); void send({ type: 'arrange', hand }) }} />
            )}
            <Faces animal={mine.animal} called={isWatched} onFace={(face) => { play('pop'); void send({ type: 'face', face }) }} onTalk={() => setOpen({ kind: 'talk' })} />
            {g.mode === 'party' && playing && (
              <Tools items={g.me.items} ready={itemBlock === null} reportReady={reportBlock === null}
                onItem={(item) => setOpen({ kind: 'item', item })} onReport={() => setOpen({ kind: 'report', who: null })} />
            )}
          </div>
        )}
      </div>

      <aside className="th-side" aria-label="기록"><h2>기록</h2><LogList events={events} me={me} nameOf={nameOf} /></aside>

      {cinema && <Cinema g={g} me={me} events={events} scene={cinema} clock={clock} change={change} />}
      {g.step === 'over' && !showResult && scene?.t === 'over' && (
        <div className="th-reveal" onClick={() => setSkipped(room!.gameNo)}><Cinema g={g} me={me} events={events} scene={scene} clock={clock} change={null} /></div>
      )}
      <Flights flights={flights} onLand={(flight, face) => {
        setFlights((now) => now.filter(({ id }) => id !== flight.id))
        if (flight.bread === undefined) return
        play('splat')
        if (flight.to === me) buzz(30)
        face?.animate([{ transform: 'none' }, { transform: 'translateX(-14%) rotate(-12deg)' }, { transform: 'translateX(12%) rotate(9deg)' }, { transform: 'none' }], 320)
      }} />
      {showResult && <Results g={g} me={me} note={note}>{after}</Results>}
      {toast && <p key={toast.id} className="th-toast" role="alert" onAnimationEnd={() => setToast(null)}>{toast.text}</p>}

      {open?.kind === 'item' && g.me && me && g.me.items.includes(open.item) && (
        <ItemSheet key={g.turn} item={open.item} g={g} me={me} block={itemBlock} onClose={close} onUse={(action) => { close(); void send(action) }} />
      )}
      {open?.kind === 'report' && me && (
        <ReportSheet key={g.turn} g={g} me={me} block={reportBlock} first={open.who} onClose={close} onReport={(who) => { close(); void send({ type: 'report', who }) }} />
      )}
      {open?.kind === 'seat' && (
        <SeatSheet p={g.players.find((p) => p.id === open.who)!} onClose={close}
          onToss={me ? () => { close(); void send({ type: 'toss', to: open.who }) } : null}
          onReport={canAct && reportBlock === null && g.players.find((p) => p.id === open.who)?.place === 0 ? () => setOpen({ kind: 'report', who: open.who }) : null} />
      )}
      {open?.kind === 'talk' && me && <TalkSheet onClose={close} onSay={(line) => { close(); void send({ type: 'say', line }) }} />}
      {open?.kind === 'log' && <Sheet title="기록" onClose={close}><LogList events={events} me={me} nameOf={nameOf} /></Sheet>}
      {open?.kind === 'guide' && <Guide onClose={close} />}
      {open?.kind === 'exit' && (
        <Sheet title="나갈까요?" onClose={close}>
          <p>{exitNote}</p>
          <div className="th-two">
            <button type="button" className="th-btn" onClick={close}>계속하기</button>
            <button type="button" className="th-btn th-danger" onClick={onExit}>나가기</button>
          </div>
        </Sheet>
      )}
    </div>,
    document.body,
  )
}

/** 무대에 크게 서 있는 사람들 */
function onStageNow(g: GameView, me: SeatId | null, scene: ReturnType<typeof sceneOf>): SeatId[] {
  if (g.step === 'pick') return [g.picker, g.target].filter((id) => id !== me)
  if (g.step === 'peel') return g.picker === me ? [] : [g.picker]
  if (g.step === 'show' && scene && 'by' in scene && scene.t !== 'report') return [scene.by]
  return []
}

function guideOf(g: GameView, me: SeatId | null, scene: ReturnType<typeof sceneOf>, nameOf: (id: SeatId) => string): string {
  const target = g.players.find((p) => p.id === g.target)!
  switch (g.step) {
    case 'deal':
      return '같은 빵 두 장은 바로 버리고 시작해요.'
    case 'pick':
      if (g.picker === me) {
        if (g.aim !== null) return target.bot && g.probesLeft > 0 ? '이걸로 할까요? 더 떠봐도 돼요.' : '이걸로 할까요?'
        return target.tray ? '내놓은 두 장 중에서 골라야 해요.' : `${of(target.name)} 카드를 눌러 떠보세요.`
      }
      if (g.target === me) {
        return g.aim === null ? '표정으로 속여 보세요. 카드를 올려 둬도 좋아요.' : `${josa(nameOf(g.picker), '이/가')} 카드를 짚었어요! 표정을 지으세요.`
      }
      return `${josa(nameOf(g.picker), '이/가')} ${of(nameOf(g.target))} 카드를 고르고 있어요.`
    case 'peel': {
      if (g.picker === me) return '위로 밀어 조금씩 보거나, 톡 눌러 뒤집으세요.'
      const card = g.held?.card
      if (card === THIEF) return `빵도둑이 ${nameOf(g.picker)}에게 넘어갔어요! 모른 척하세요.`
      if (card !== null && card !== undefined) return `${josa(nameOf(g.picker), '이/가')} 내 ${josa(BREADS[card], '을/를')} 뽑아 갔어요.`
      return `${josa(nameOf(g.picker), '이/가')} 뽑은 카드를 살며시 들춰 봐요…`
    }
    case 'show':
      return (scene && describe(scene, me, nameOf)) ?? ''
    case 'over':
      return '게임이 끝났어요.'
  }
}

/** 빵 돌리기로 넘긴 카드와 받은 카드. 받은 카드가 짝을 만나 바로 사라졌을 수도 있다. */
function swapOf(n: number, before: Card[], after: Card[], events: GameEvent[], me: SeatId | null): Change['swap'] {
  const paired = events.find((event) => event.t === 'pair' && event.by === me && event.n > n)
  const matched = paired?.t === 'pair' ? paired.card : null
  const got = after.find((card) => !before.includes(card)) ?? matched
  const gave = before.find((card) => !after.includes(card) && card !== matched)
  return got !== null && got !== undefined && gave !== undefined ? { gave, got } : undefined
}

/** 카드를 짚었을 때 상대가 지은 표정을 카드마다 기억해 둔다 */
function useStamps(key: string, g: GameView): Record<number, Face> {
  const target = g.players.find((p) => p.id === g.target)!
  const [seen, setSeen] = useState<{ key: string; at: number; left: number; faces: Record<number, Face> }>({ key: '', at: 0, left: 0, faces: {} })
  if (seen.key !== key) {
    setSeen({ key, at: target.faceAt, left: g.probesLeft, faces: {} })
  } else if (g.aim !== null && target.faceAt !== seen.at) {
    // 떠볼 기회를 다 쓴 뒤의 무표정은 단서가 아니다
    const counts = !target.bot || seen.left > 0
    setSeen({ key, at: target.faceAt, left: g.probesLeft, faces: counts ? { ...seen.faces, [g.aim]: target.face } : seen.faces })
  }
  return seen.key === key ? seen.faces : {}
}

/** 일어난 일마다 소리와 진동을 낸다 */
function react(event: GameEvent, me: SeatId | null, { stung }: { stung: boolean }) {
  switch (event.t) {
    case 'deal': return play('spin')
    case 'turn':
      if (event.by !== me) return
      buzz(40)
      return play('door')
    case 'draw':
      play('draw')
      if (event.from === me && event.secret === THIEF) setTimeout(() => play('relief'), 260)
      return
    case 'pair': return play('pair')
    case 'keep':
      if (event.by !== me || event.secret !== THIEF) return play('keep')
      return stung ? undefined : play('thief') // 직접 쪼아서 봤으면 그때 이미 소리를 냈다
    case 'escape': return play('escape')
    case 'say': return play('pop')
    case 'item': return play('item')
    case 'report':
      play('siren')
      setTimeout(() => play('drum'), 850)
      return
    case 'happening': return play(event.kind === 'tip' ? 'phone' : event.kind === 'treat' ? 'item' : event.kind === 'sale' ? 'pair' : 'spin')
    case 'closing': return play('chime')
    case 'sold': return play('keep')
    case 'duel': return play('gong')
  }
}

function Countdown({ due, clock, mine }: { due: number; clock: () => number; mine: boolean }) {
  const left = useSecondsLeft(due, clock)
  const [full] = useState(() => Math.max(due - clock(), 0))
  const hurry = left <= 5
  useEffect(() => { if (mine && left > 0 && left <= 5) play('tick') }, [mine, left])
  return (
    <div className="th-timer" data-hurry={hurry || undefined}>
      <i style={{ animationDuration: `${full}ms` }} />
      {(mine || hurry) && <b>{left}</b>}
    </div>
  )
}

const SOUND_LABEL: Record<SoundMode, string> = { all: '소리 켜짐', sfx: '음악만 끔', off: '소리 꺼짐' }

function SoundButton() {
  const mode = useSyncExternalStore(subscribeSound, soundMode, () => 'all' as const)
  return (
    <button type="button" className="th-icon" aria-label={`${SOUND_LABEL[mode]}. 누르면 바뀌어요.`} onClick={() => { unlock(); nextSoundMode(); play('tap') }}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {mode === 'all' ? <path d="M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z" />
          : <path d={`M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z${mode === 'sfx' ? 'M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10' : 'M16 9.5l5 5M21 9.5l-5 5'}`} />}
      </svg>
    </button>
  )
}

/** 게임하는 동안 배경음악을 튼다. 브라우저가 소리를 막고 있으면 처음 누르는 순간 시작한다. */
function useMusic(tense: boolean) {
  useEffect(() => { setTense(tense) }, [tense])
  useEffect(() => {
    const start = () => { unlock(); startMusic() }
    if (navigator.userActivation?.hasBeenActive) start()
    window.addEventListener('pointerdown', start)
    window.addEventListener('keydown', start)
    return () => {
      window.removeEventListener('pointerdown', start)
      window.removeEventListener('keydown', start)
      stopMusic()
      setTense(false)
    }
  }, [])
}
