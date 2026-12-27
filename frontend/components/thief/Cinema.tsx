'use client'

import { useEffect, type ReactNode } from 'react'
import { BREADS, HAPPENINGS, ITEMS, MODES } from '@/lib/thief/content'
import { play } from '@/lib/thief/sound'
import type { Card, GameEvent, GameView, Item, PlayerView, SeatId } from '@/lib/thief/types'
import { josa, of } from '@/lib/thief/words'
import Animal from './Animal'
import { CardFace, vars } from './cards'
import { buzz, usePast } from './hooks'
import { HappeningIcon, ItemIcon } from './icons'
import Raccoon from './Raccoon'
import type { CinemaEvent, Event } from './scene'

/** 사건으로 내게 생긴 변화. 사건에는 적혀 있지 않아서 앞뒤의 손을 견줘 알아낸다. */
export interface Change {
  n: number
  /** 빵 돌리기에서 주고받은 카드 */
  swap?: { gave: Card; got: Card }
  /** 시식회에서 받은 아이템. 자리가 없어서 못 받았으면 null */
  item?: Item | null
}

interface Props {
  g: GameView
  me: SeatId | null
  events: GameEvent[]
  scene: CinemaEvent
  clock: () => number
  change: Change | null
}

/** 화면을 통째로 덮는 장면 */
export default function Cinema({ g, me, events, scene, clock, change }: Props) {
  const seat = (id: SeatId) => g.players.find((p) => p.id === id)!
  const nameOf = (id: SeatId) => (id === me ? '나' : seat(id).name)

  switch (scene.t) {
    case 'deal':
      return (
        <Frame key={scene.n} kind="deal">
          <Raccoon className="th-sneak" />
          <h2>빵집에 도둑이 들었다!</h2>
          <p>{MODES[g.mode].name}</p>
        </Frame>
      )
    case 'closing':
      return (
        <Frame key={scene.n} kind="closing">
          <HappeningIcon kind="closing" className="th-big" />
          <h2>마감 시간!</h2>
          <p>이제 턴이 끝날 때마다 빵이 한 쌍씩 팔려 나가요.</p>
        </Frame>
      )
    case 'duel':
      return (
        <Frame key={scene.n} kind="duel">
          <div className="th-versus">
            {scene.who.map((id) => <figure key={id}><Animal animal={seat(id).animal} face="angry" /><figcaption>{nameOf(id)}</figcaption></figure>)}
            <HappeningIcon kind="duel" className="th-vs" />
          </div>
          <h2>최후의 대결</h2>
          <p>둘 중 한 명은 빵도둑이에요.</p>
        </Frame>
      )
    case 'report':
      return <Report key={scene.n} scene={scene} seat={seat} nameOf={nameOf} me={me} clock={clock} />
    case 'over':
      return <Reveal key={scene.n} scene={scene} seat={seat} nameOf={nameOf} me={me} clock={clock} />
    case 'happening': {
      const { swap, item } = change?.n === scene.n ? change : {}
      const face = (card: Card) => <CardFace card={card} gold={g.gold.includes(card)} />
      const sold = scene.kind === 'sale' ? events.find((event): event is Event<'sold'> => event.t === 'sold' && event.n > scene.n) : undefined
      return (
        <Frame key={scene.n} kind={scene.kind}>
          <HappeningIcon kind={scene.kind} className="th-big" />
          <h2>{HAPPENINGS[scene.kind].name}</h2>
          <p>{HAPPENINGS[scene.kind].text}</p>
          {scene.who && (
            <div className="th-suspects">
              {scene.who.map((id) => <figure key={id}><Animal animal={seat(id).animal} face="nervous" /><figcaption>{nameOf(id)}</figcaption></figure>)}
            </div>
          )}
          {sold && <div className="th-swap"><figure>{face(sold.card)}<figcaption>{BREADS[sold.card]} 두 장</figcaption></figure></div>}
          {swap && (
            <div className="th-swap">
              <figure>{face(swap.gave)}<figcaption>넘긴 카드</figcaption></figure>
              <i className="th-to" aria-hidden="true" />
              <figure>{face(swap.got)}<figcaption>받은 카드</figcaption></figure>
            </div>
          )}
          {item && <p className="th-gain"><ItemIcon item={item} /> {josa(ITEMS[item].name, '을/를')} 받았어요!</p>}
          {item === null && <p className="th-note">나는 이미 세 개를 들고 있어서 못 받았어요.</p>}
        </Frame>
      )
    }
  }
}

function Frame({ kind, told, children }: { kind: string; told?: boolean; children: ReactNode }) {
  return <div className="th-cine" data-kind={kind} data-told={told || undefined}><div>{children}</div></div>
}

interface SceneProps {
  seat: (id: SeatId) => PlayerView
  nameOf: (id: SeatId) => string
  me: SeatId | null
  clock: () => number
}

/** 신고: 북소리로 뜸을 들인 뒤에 결과를 알린다 */
function Report({ scene, seat, nameOf, me, clock }: SceneProps & { scene: Event<'report'> }) {
  const told = usePast(scene.at + 2_500, clock)
  const { hit, by, who, card, twin, secret } = scene
  useEffect(() => {
    if (!told) return
    play(hit ? 'hit' : 'miss')
    buzz(hit ? [60, 40, 60, 40, 200] : 120)
  }, [told, hit])

  return (
    <Frame kind="report" told={told}>
      <i className="th-siren" /><i className="th-siren" />
      <h2>{!told ? '신고합니다!' : hit ? '체포!' : '헛다리!'}</h2>
      <div className="th-lineup">
        <figure><Animal animal={seat(by).animal} face={!told ? 'angry' : hit ? 'smile' : 'shock'} /><figcaption>{nameOf(by)}</figcaption></figure>
        <i className="th-to" aria-hidden="true" />
        <figure className="th-accused"><Animal animal={seat(who).animal} face={!told ? 'nervous' : hit ? 'shock' : 'angry'} hat={told && hit} /><figcaption>{nameOf(who)}</figcaption></figure>
      </div>
      {!told ? <p>{who === me ? '내가 신고당했어요!' : `${josa(nameOf(who), '이/가')} 빵도둑을 쥐고 있을까요?`}</p> : hit ? (
        <>
          <p>{josa(nameOf(who), '이/가')} 빵도둑을 쥐고 있었어요!</p>
          {card !== undefined && twin && <p className="th-note">상으로 {of(nameOf(by))} {josa(BREADS[card], '과/와')} {of(nameOf(twin))} 짝이 함께 사라졌어요.</p>}
        </>
      ) : (
        <>
          <p>{josa(nameOf(who), '은/는')} 빵도둑이 없었어요.</p>
          <p className="th-note">벌로 {of(nameOf(who))} {secret === undefined ? '카드 한 장을' : josa(BREADS[secret], '을/를')} {josa(nameOf(by), '이/가')} 떠안았어요.</p>
        </>
      )}
    </Frame>
  )
}

export const REVEAL_MS = 5_200

/** 범인 공개 */
function Reveal({ scene, seat, nameOf, me, clock }: SceneProps & { scene: Event<'over'> }) {
  const told = usePast(scene.at + 2_100, clock)
  const mine = scene.thief === me
  useEffect(() => {
    if (!told) { play('drum'); return }
    play(mine ? 'lose' : 'hit')
    buzz(mine ? [200, 80, 300] : 80)
  }, [told, mine])
  const p = seat(scene.thief)

  return (
    <Frame kind="over" told={told}>
      <p>마지막까지 빵도둑을 쥐고 있던 사람은…</p>
      <div className="th-culprit"><Animal animal={p.animal} face={told ? 'cry' : 'calm'} hat={told} /></div>
      <h2>{told ? (mine ? '바로 나!' : '잡았다!') : '두구두구…'}</h2>
      <p className="th-name">{told ? nameOf(scene.thief) : '\u00a0'}</p>
      {told && !mine && <Confetti />}
    </Frame>
  )
}

const COLORS = ['#ffc857', '#ff6f61', '#7fd1ae', '#8fd6ff', '#ff9db4']

export function Confetti() {
  return (
    <div className="th-confetti" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <i key={i} style={vars({ '--x': (i * 37) % 100, '--d': `${(i * 53) % 90}0ms`, '--c': COLORS[i % 5], '--s': 0.7 + ((i * 29) % 60) / 100 })} />
      ))}
    </div>
  )
}
