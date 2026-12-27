'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ANIMALS, ITEMS, LINES, TEMPERS } from '@/lib/thief/content'
import type { Action, Card, GameEvent, GameView, Item, PlayerView, SeatId } from '@/lib/thief/types'
import { describe, josa } from '@/lib/thief/words'
import Animal from './Animal'
import { CardBack, CardFace } from './cards'
import { HappeningIcon, ItemIcon } from './icons'

/** 아래에서 올라오는 창. dialog라서 초점이 밖으로 새지 않고 Esc로 닫힌다. */
export function Sheet({ title, named = false, icon, onClose, children }: {
  title: string
  /** 제목이 사람 이름이다. 제목용 글꼴에는 없는 글자가 있을 수 있어서 본문 글꼴로 쓴다. */
  named?: boolean
  icon?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="th-sheet"
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div>
        <header>
          {icon}
          <h2 data-named={named || undefined}>{title}</h2>
          <button type="button" className="th-close" onClick={onClose} aria-label="닫기">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

/** 사람 고르기 */
export function People({ people, value, onPick }: { people: PlayerView[]; value: SeatId | null; onPick: (id: SeatId) => void }) {
  return (
    <div className="th-people">
      {people.map((p) => (
        <button key={p.id} type="button" aria-pressed={value === p.id} onClick={() => onPick(p.id)}>
          <Animal animal={p.animal} face={value === p.id ? 'shock' : 'calm'} />
          <span>{p.name}</span>
          <small>{p.count}장</small>
        </button>
      ))}
    </div>
  )
}

interface ItemProps {
  item: Item
  g: GameView
  me: SeatId
  /** 지금 쓸 수 없는 까닭. 쓸 수 있으면 null */
  block: string | null
  onUse: (action: Action) => void
  onClose: () => void
}

/** 아이템 설명과, 쓰는 데 필요한 것(사람, 카드) 고르기 */
export function ItemSheet({ item, g, me, block, onUse, onClose }: ItemProps) {
  const [to, setTo] = useState<SeatId | null>(null)
  const [index, setIndex] = useState<number | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const target = g.players.find((p) => p.id === g.target)!
  const others = g.players.filter((p) => p.id !== me && p.place === 0)
  const wantsPerson = item === 'tongs' || item === 'gift' || item === 'cctv'
  const wantsCards = item === 'tray' ? 2 : item === 'gift' ? 1 : 0
  const hand = g.me!.hand
  const lack = block
    ?? (item === 'tray' && hand.length < 3 ? '카드가 세 장 이상일 때 쓸 수 있어요.' : null)
    ?? (item === 'tongs' && others.length < 2 ? '고를 사람이 없어요.' : null)
  const ready = lack === null && (!wantsPerson || to !== null) && cards.length === wantsCards && (item !== 'peek' || index !== null)

  const toggle = (card: Card) => setCards(cards.includes(card) ? cards.filter((c) => c !== card) : [...cards, card].slice(-wantsCards))

  return (
    <Sheet title={ITEMS[item].name} icon={<ItemIcon item={item} />} onClose={onClose}>
      <p>{ITEMS[item].text}</p>
      {lack !== null ? <p className="th-block">{lack}</p> : (
        <>
          {item === 'peek' && (
            <>
              <h3>{target.name}의 카드</h3>
              <div className="th-choices">
                {Array.from({ length: target.count }, (_, i) => (
                  <button key={i} type="button" aria-label={`${i + 1}번째 카드`} aria-pressed={index === i} data-up={target.bait === i || undefined}
                    disabled={target.tray !== null && !target.tray.includes(i)} onClick={() => setIndex(i)}><CardBack /></button>
                ))}
              </div>
            </>
          )}
          {wantsCards > 0 && (
            <>
              <h3>{item === 'gift' ? '보낼 카드' : '내놓을 카드 두 장'}</h3>
              <div className="th-choices">
                {hand.map((card) => (
                  <button key={card} type="button" aria-pressed={cards.includes(card)} onClick={() => toggle(card)}><CardFace card={card} gold={g.gold.includes(card)} /></button>
                ))}
              </div>
            </>
          )}
          {wantsPerson && (
            <>
              <h3>{item === 'gift' ? '받을 사람' : item === 'cctv' ? '확인할 사람' : '카드를 뽑을 상대'}</h3>
              <People people={item === 'tongs' ? others.filter((p) => p.id !== g.target) : others} value={to} onPick={setTo} />
            </>
          )}
          <button type="button" className="th-btn th-primary" disabled={!ready}
            onClick={() => onUse({ type: 'item', item, to: to ?? undefined, index: index ?? undefined, card: item === 'gift' ? cards[0] : undefined, cards: item === 'tray' ? cards : undefined })}>
            쓰기
          </button>
        </>
      )}
    </Sheet>
  )
}

export function ReportSheet({ g, me, block, first, onReport, onClose }: {
  g: GameView
  me: SeatId
  block: string | null
  first: SeatId | null
  onReport: (who: SeatId) => void
  onClose: () => void
}) {
  const [who, setWho] = useState<SeatId | null>(first)
  const others = g.players.filter((p) => p.id !== me && p.place === 0)
  return (
    <Sheet title="신고하기" icon={<HappeningIcon kind="report" />} onClose={onClose}>
      <p>빵도둑을 쥐고 있는 사람을 신고해요. 한 판에 한 번뿐이에요.</p>
      <ul className="th-rules">
        <li data-good><b>맞히면</b> 빵도둑 카드가 모두에게 보이고, 내 카드 한 장이 짝과 함께 사라져요.</li>
        <li><b>틀리면</b> 그 사람의 카드 한 장을 내가 떠안아요.</li>
      </ul>
      {block !== null ? <p className="th-block">{block}</p> : (
        <>
          <People people={others} value={who} onPick={setWho} />
          <button type="button" className="th-btn th-danger" data-named disabled={who === null} onClick={() => onReport(who!)}>
            {who === null ? '누구를 신고할까요?' : `${josa(others.find((p) => p.id === who)?.name ?? '', '을/를')} 신고하기`}
          </button>
        </>
      )}
    </Sheet>
  )
}

/** 한 사람을 눌렀을 때 */
export function SeatSheet({ p, onToss, onReport, onClose }: {
  p: PlayerView
  /** 구경하는 사람은 던질 수 없으므로 null */
  onToss: (() => void) | null
  /** 지금 신고할 수 없으면 null */
  onReport: (() => void) | null
  onClose: () => void
}) {
  const temper = p.temper && TEMPERS[p.temper]
  return (
    <Sheet title={p.name} named icon={<Animal animal={p.animal} face="smile" />} onClose={onClose}>
      {temper
        ? <><p><b>{temper.name}</b> {ANIMALS[p.animal].name}</p><ul className="th-rules"><li>{temper.tell}</li><li>{temper.fool}</li></ul></>
        : <p>사람이에요. 표정이 진심인지는 아무도 몰라요.</p>}
      {p.away && <p className="th-block">자리를 비워서 AI가 대신 두고 있어요.</p>}
      <div className="th-two">
        {onToss && <button type="button" className="th-btn" onClick={onToss}>빵 던지기</button>}
        {onReport && <button type="button" className="th-btn th-danger" onClick={onReport}>신고하기</button>}
      </div>
    </Sheet>
  )
}

export function TalkSheet({ onSay, onClose }: { onSay: (line: number) => void; onClose: () => void }) {
  return (
    <Sheet title="한마디" onClose={onClose}>
      <div className="th-lines">
        {LINES.map((line, i) => <button key={line} type="button" className="th-btn" onClick={() => onSay(i)}>{line}</button>)}
      </div>
    </Sheet>
  )
}

/** 지금까지 있었던 일. 새 줄이 생기면 맨 아래로 내려간다. */
export function LogList({ events, me, nameOf }: { events: GameEvent[]; me: SeatId | null; nameOf: (id: SeatId) => string }) {
  const end = useRef<HTMLLIElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [events])
  const start = events.findLastIndex((event) => event.t === 'deal')
  return (
    <ol className="th-log" tabIndex={0}>
      {events.slice(Math.max(start, 0)).map((event) => {
        const line = describe(event, me, nameOf)
        return line && <li key={event.n} data-kind={event.t}>{line}</li>
      })}
      <li ref={end} />
    </ol>
  )
}
