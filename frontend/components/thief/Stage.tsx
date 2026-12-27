'use client'

import type { ReactNode } from 'react'
import { BREADS, ITEMS, TEMPERS } from '@/lib/thief/content'
import { THIEF, type Card, type Face, type GameEvent, type GameView, type PlayerView, type SeatId } from '@/lib/thief/types'
import { josa, of } from '@/lib/thief/words'
import Actor from './Actor'
import Animal, { furOf } from './Animal'
import { CardBack, CardFace, Fan, Paw, vars } from './cards'
import { ItemIcon } from './icons'
import Peel from './Peel'
import { justEscaped, lastSay, type StageEvent } from './scene'

interface Props {
  g: GameView
  me: SeatId | null
  events: GameEvent[]
  scene: StageEvent | null
  clock: () => number
  /** 이번 턴에 카드를 짚었을 때 본 표정: 자리 → 표정 */
  stamps: Record<number, Face>
  /** 뽑는 요청을 보내고 기다리는 카드 */
  drawing: number | null
  onAim: (index: number) => void
  onDraw: (index: number) => void
  onFlip: () => void
}

/** 화면 가운데. 누가 누구의 카드를 고르는지, 뽑은 카드가 무엇이었는지를 보여 준다. */
export default function Stage(props: Props) {
  const { g, me, events, scene, clock, onFlip } = props
  const seat = (id: SeatId) => g.players.find((p) => p.id === id)!
  const picker = seat(g.picker)
  const say = (p: PlayerView) => lastSay(events, p.id)

  if (g.step === 'peel' && g.held) {
    const { card, from } = g.held
    if (picker.id === me && card !== null) {
      return <div className="th-stage"><Peel key={g.turn} card={card} gold={g.gold.includes(card)} onDone={onFlip} /></div>
    }
    return (
      <div className="th-stage">
        <Actor p={picker} me={me} clock={clock} say={say(picker)} />
        <div className="th-held">{card !== null && from === me ? <CardFace card={card} /> : <CardBack />}</div>
      </div>
    )
  }

  if (g.step === 'show' && scene) return <Outcome {...props} scene={scene} seat={seat} />
  if (g.step !== 'pick') return <div className="th-stage" />

  const target = seat(g.target)
  if (target.id === me) {
    return (
      <div className="th-stage" data-role="target">
        <Actor p={picker} me={me} clock={clock} say={say(picker)} label="내 카드를 고르는 중" />
      </div>
    )
  }
  return <Picking {...props} picker={picker} target={target} mine={picker.id === me} />
}

function Picking({ g, me, events, clock, stamps, drawing, onAim, onDraw, picker, target, mine }: Props & {
  picker: PlayerView
  target: PlayerView
  mine: boolean
}) {
  const say = (p: PlayerView) => lastSay(events, p.id)
  const peeked = new Map(g.peeked)
  const open = (i: number) => target.tray === null || target.tray.includes(i)

  return (
    <div className="th-stage" data-role={mine ? 'picker' : 'watch'}>
      <div className="th-pair">
        {!mine && <><Actor p={picker} me={me} clock={clock} say={say(picker)} small /><i className="th-to" aria-hidden="true" /></>}
        <Actor p={target} me={me} clock={clock} say={say(target)} held={g.aim !== null && target.bot}>
          {mine && target.temper && (
            <>
              <p className="th-tell">{TEMPERS[target.temper].tell}</p>
              <p className="th-probes" aria-label={`떠보기 ${g.probesLeft}번 남음`}>떠보기 {[0, 1, 2].map((i) => <i key={i} data-used={i >= g.probesLeft || undefined} />)}</p>
            </>
          )}
        </Actor>
      </div>
      <Fan count={target.count} className="th-deck">
        {Array.from({ length: target.count }, (_, i) => {
          const known = target.wanted === i ? THIEF : peeked.get(i)
          const aimed = g.aim === i
          return (
            <button
              key={`${target.id}-${i}`}
              type="button"
              className="th-slot"
              style={vars({ '--i': i })}
              disabled={!mine || !open(i) || drawing !== null}
              data-up={target.bait === i || undefined}
              data-aimed={aimed || undefined}
              data-shut={!open(i) || undefined}
              data-drawing={drawing === i || undefined}
              aria-label={`${i + 1}번째 카드${known === undefined ? '' : `, ${BREADS[known]}`}${aimed ? ', 한 번 더 누르면 뽑아요' : ''}`}
              onClick={() => (aimed ? onDraw(i) : onAim(i))}
            >
              {known === undefined ? <CardBack /> : <CardFace card={known} gold={g.gold.includes(known)} />}
              {mine && stamps[i] && <span className="th-stamp"><Animal animal={target.animal} face={stamps[i]} /></span>}
              {!mine && aimed && <Paw fur={furOf(picker.animal)} />}
            </button>
          )
        })}
      </Fan>
    </div>
  )
}

/** 뽑기의 결과나 아이템을 보여 준다 */
function Outcome({ g, me, events, scene, clock, seat }: Props & { scene: StageEvent; seat: (id: SeatId) => PlayerView }) {
  const nameOf = (id: SeatId) => (id === me ? '나' : seat(id).name)
  const face = (card: Card) => <CardFace card={card} gold={g.gold.includes(card)} />
  const escaped = justEscaped(events)
  const banner = escaped.map(({ who, place }) => (
    <p key={who} className="th-escape" data-me={who === me || undefined}>
      <strong>{place}등 탈출!</strong><span>{who === me ? '무사히 빠져나왔어요' : seat(who).name}</span>
    </p>
  ))

  if (scene.t === 'sold') {
    return (
      <div className="th-stage">
        <p className="th-title">다 팔렸어요!</p>
        <div className="th-cards" data-kind="sold">{face(scene.card)}{face(scene.card)}</div>
        <p className="th-note">{josa(nameOf(scene.who[0]), '과/와')} {of(nameOf(scene.who[1]))} {BREADS[scene.card]}</p>
        {banner}
      </div>
    )
  }

  const actor = seat(scene.by)
  return (
    <div className="th-stage">
      <Actor p={actor} me={me} clock={clock} say={lastSay(events, actor.id)} />
      {scene.t === 'item' ? <ItemUse scene={scene} me={me} nameOf={nameOf} face={face} /> : (
        <>
          <div className="th-cards" data-kind={scene.t === 'keep' && scene.secret === THIEF ? 'thief' : scene.t}>
            {scene.t === 'pair' ? <>{face(scene.card)}{face(scene.card)}</>
              : scene.secret !== undefined ? face(scene.secret) : <CardBack />}
          </div>
          {scene.t === 'pair' && scene.gift && (
            <p className="th-gain">
              {scene.secret ? <><ItemIcon item={scene.secret} /> {josa(ITEMS[scene.secret].name, '을/를')} 얻었어요!</> : '황금 빵! 아이템을 얻었어요'}
            </p>
          )}
        </>
      )}
      {banner}
    </div>
  )
}

function ItemUse({ scene, me, nameOf, face }: {
  scene: Extract<StageEvent, { t: 'item' }>
  me: SeatId | null
  nameOf: (id: SeatId) => string
  face: (card: Card) => ReactNode
}) {
  const { item, to, by, secret } = scene
  const name = to ? nameOf(to) : ''
  const swap = item === 'gift' && secret?.card !== undefined && secret.got !== undefined
    ? (by === me ? [secret.card, secret.got] : [secret.got, secret.card])
    : null
  return (
    <div className="th-use">
      <ItemIcon item={item} />
      <p className="th-title">{ITEMS[item].name}</p>
      {swap ? (
        <div className="th-swap">
          <figure>{face(swap[0])}<figcaption>준 카드</figcaption></figure>
          <i className="th-to" aria-hidden="true" />
          <figure>{face(swap[1])}<figcaption>받은 카드</figcaption></figure>
        </div>
      ) : item === 'peek' && secret?.card !== undefined ? (
        <div className="th-swap"><figure>{face(secret.card)}<figcaption>나만 봤어요</figcaption></figure></div>
      ) : item === 'cctv' && secret ? (
        <p className="th-note" data-hit={secret.hit || undefined}>{josa(name, '은/는')} 빵도둑을 쥐고 <b>{secret.hit ? '있어요!' : '있지 않아요.'}</b></p>
      ) : (
        <p className="th-note">{
          item === 'closed' ? '이번 턴은 쉬어 갑니다'
            : item === 'tray' ? '다음 사람은 두 장 중에서만 고를 수 있어요'
              : item === 'backdoor' ? `도는 방향이 바뀌었어요. 이제 상대는 ${name}!`
                : `상대는 ${name}!`
        }</p>
      )}
    </div>
  )
}
