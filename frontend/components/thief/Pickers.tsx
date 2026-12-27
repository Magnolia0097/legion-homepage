'use client'

import { ANIMAL_IDS, ANIMALS, MODES } from '@/lib/thief/content'
import type { Animal as AnimalId, Mode } from '@/lib/thief/types'
import Animal from './Animal'

export function AnimalPicker({ value, taken = [], onPick }: { value: AnimalId; taken?: AnimalId[]; onPick: (animal: AnimalId) => void }) {
  return (
    <div className="th-animals" role="group" aria-label="내 캐릭터">
      {ANIMAL_IDS.map((id) => (
        <button key={id} type="button" aria-pressed={value === id} aria-label={ANIMALS[id].name} disabled={taken.includes(id)} onClick={() => onPick(id)}>
          <Animal animal={id} face={value === id ? 'smile' : 'calm'} />
        </button>
      ))}
    </div>
  )
}

export function ModePicker({ value, disabled = false, onPick }: { value: Mode; disabled?: boolean; onPick: (mode: Mode) => void }) {
  return (
    <div className="th-modes" role="group" aria-label="게임 모드">
      {(Object.keys(MODES) as Mode[]).map((mode) => (
        <button key={mode} type="button" aria-pressed={value === mode} disabled={disabled} onClick={() => onPick(mode)}>
          <strong>{MODES[mode].name}</strong>
          <span>{MODES[mode].text}</span>
        </button>
      ))}
    </div>
  )
}

export function CountPicker({ label, value, from, to, onPick }: { label: string; value: number; from: number; to: number; onPick: (count: number) => void }) {
  return (
    <div className="th-counts" role="group" aria-label={label}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((count) => (
        <button key={count} type="button" aria-pressed={value === count} aria-label={`${count}명`} onClick={() => onPick(count)}>{count}</button>
      ))}
    </div>
  )
}
