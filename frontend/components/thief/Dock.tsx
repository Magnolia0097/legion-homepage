'use client'

import { FACE_BUTTONS, FACES, ITEMS } from '@/lib/thief/content'
import type { Animal as AnimalId, Face, Item } from '@/lib/thief/types'
import Animal from './Animal'
import { HappeningIcon, ItemIcon } from './icons'

/** 표정 여섯 개와 한마디 */
export function Faces({ animal, called, onFace, onTalk }: {
  animal: AnimalId
  /** 누가 내 카드를 고르고 있다: 지금이 표정을 지을 때 */
  called: boolean
  onFace: (face: Face) => void
  onTalk: () => void
}) {
  return (
    <div className="th-faces" data-called={called || undefined} role="group" aria-label="표정 짓기">
      {FACE_BUTTONS.map((face, i) => (
        <button key={face} type="button" aria-label={FACES[face]} title={`${FACES[face]} (${i + 1})`} onClick={() => onFace(face)}>
          <Animal animal={animal} face={face} />
        </button>
      ))}
      <button type="button" className="th-talk" onClick={onTalk}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11h-9l-5 4v-4H4z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
        <span>한마디</span>
      </button>
    </div>
  )
}

/** 가진 아이템과 신고. 내가 고를 차례에만 쓸 수 있다. */
export function Tools({ items, ready, reportReady, onItem, onReport }: {
  items: Item[]
  ready: boolean
  reportReady: boolean
  onItem: (item: Item) => void
  onReport: () => void
}) {
  return (
    <div className="th-tools">
      {[0, 1, 2].map((slot) => {
        const item = items[slot]
        return item
          ? (
            <button key={slot} type="button" className="th-tool" data-ready={ready || undefined} onClick={() => onItem(item)}>
              <ItemIcon item={item} /><span>{ITEMS[item].name}</span>
            </button>
          )
          : <span key={slot} className="th-tool" data-empty><span>빈칸</span></span>
      })}
      <button type="button" className="th-tool th-report" data-ready={reportReady || undefined} onClick={onReport}>
        <HappeningIcon kind="report" /><span>신고</span>
      </button>
    </div>
  )
}
