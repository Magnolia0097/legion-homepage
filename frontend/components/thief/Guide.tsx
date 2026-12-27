'use client'

import { useState, type ReactNode } from 'react'
import { ANIMAL_IDS, ANIMALS, HAPPENINGS, ITEM_IDS, ITEMS, TEMPERS } from '@/lib/thief/content'
import type { Happening, Temper } from '@/lib/thief/types'
import Animal from './Animal'
import { CardBack, CardFace } from './cards'
import { HappeningIcon, ItemIcon } from './icons'
import { Sheet } from './Sheets'

const STEPS: { title: string; text: string; art: ReactNode }[] = [
  {
    title: '빵도둑을 피해 탈출하기',
    text: '같은 빵 두 장이 모이면 저절로 버려져요. 손을 다 비우면 탈출! 마지막까지 빵도둑을 쥐고 있으면 범인이 돼요.',
    art: (
      <>
        <figure><div><CardFace card={2} /><CardFace card={2} /></div><figcaption>짝은 버리고</figcaption></figure>
        <figure data-bad><div><CardFace card={0} /></div><figcaption>이건 피하고</figcaption></figure>
      </>
    ),
  },
  {
    title: '내 차례: 표정을 떠보기',
    text: '상대의 카드를 톡 누르면 상대가 표정을 지어요. 한 턴에 세 번까지 떠보고, 마음을 정했으면 그 카드를 한 번 더 눌러 뽑으세요. AI는 성격마다 표정을 짓는 버릇이 달라요.',
    art: <><Animal animal="bear" face="nervous" /><CardBack /><CardBack /></>,
  },
  {
    title: '남의 차례: 표정으로 속이기',
    text: '누가 내 카드를 짚으면 아래의 표정을 눌러 속이세요. 내 카드를 톡 누르면 살짝 올라가고, 끌면 순서가 바뀌어요. 함정을 파기 좋아요.',
    art: <><Animal animal="fox" face="smirk" /><Animal animal="rabbit" face="cry" /></>,
  },
  {
    title: '뽑은 카드 쪼기',
    text: '뽑은 카드는 위로 조금씩 밀어 올리며 확인해요. 급하면 톡 눌러 한 번에 뒤집어도 돼요.',
    art: <><CardBack /><i className="th-to" /><CardFace card={16} /></>,
  },
  {
    title: '대소동: 아이템, 신고, 사건',
    text: '금테를 두른 황금 빵의 짝을 맞추면 아이템을 얻어요. 빵도둑이 누구인지 알 것 같으면 한 판에 한 번 신고할 수 있어요. 몇 턴마다 깜짝 사건도 일어나요.',
    art: <><CardFace card={7} gold /><ItemIcon item="gift" /><HappeningIcon kind="report" /></>,
  },
  {
    title: '마감 시간과 최후의 대결',
    text: '턴이 많이 지나면 마감이 시작돼서 빵이 한 쌍씩 팔려 나가요. 둘만 남으면 아이템 없이 표정만으로 겨뤄요.',
    art: <><HappeningIcon kind="closing" /><HappeningIcon kind="duel" /></>,
  },
]

export const TEMPER_IDS = Object.keys(TEMPERS) as Temper[]

/** 하는 법. 한 장씩 넘겨 보고, 마지막에 아이템과 사건 목록이 있다. */
export default function Guide({ onClose, done = '알겠어요' }: { onClose: () => void; done?: string }) {
  const [page, setPage] = useState(0)
  const last = page === STEPS.length
  const step = STEPS[page]
  return (
    <Sheet title={last ? '아이템과 사건' : step.title} onClose={onClose}>
      {last ? (
        <dl className="th-list">
          {ITEM_IDS.map((id) => <div key={id}><dt><ItemIcon item={id} /> {ITEMS[id].name}</dt><dd>{ITEMS[id].text}</dd></div>)}
          {(Object.keys(HAPPENINGS) as Happening[]).map((id) => <div key={id}><dt><HappeningIcon kind={id} /> {HAPPENINGS[id].name}</dt><dd>{HAPPENINGS[id].text}</dd></div>)}
        </dl>
      ) : (
        <>
          <div className="th-guide-art" aria-hidden="true">{step.art}</div>
          <p className="th-guide-text">{step.text}</p>
        </>
      )}
      <div className="th-pages" aria-hidden="true">{[...STEPS, null].map((_, i) => <i key={i} data-on={i === page || undefined} />)}</div>
      <div className="th-two">
        <button type="button" className="th-btn" disabled={page === 0} onClick={() => setPage(page - 1)}>이전</button>
        <button type="button" className="th-btn th-primary" onClick={() => (last ? onClose() : setPage(page + 1))}>{last ? done : '다음'}</button>
      </div>
    </Sheet>
  )
}

/** 캐릭터 성격 도감 */
export function Tempers() {
  return (
    <ul className="th-tempers">
      {TEMPER_IDS.map((id) => (
        <li key={id}>
          <div>{ANIMAL_IDS.filter((animal) => ANIMALS[animal].temper === id).map((animal) => <Animal key={animal} animal={animal} face={FACE_OF[id]} />)}</div>
          <p>
            <strong>{TEMPERS[id].name}</strong>
            <small>{ANIMAL_IDS.filter((animal) => ANIMALS[animal].temper === id).map((animal) => `${ANIMALS[animal].bot}(${ANIMALS[animal].name})`).join(', ')}</small>
            <span>{TEMPERS[id].tell}</span>
          </p>
        </li>
      ))}
    </ul>
  )
}

const FACE_OF = { honest: 'smile', bluffer: 'smirk', poker: 'calm', prankster: 'shock', nervous: 'nervous', sly: 'smirk' } as const
