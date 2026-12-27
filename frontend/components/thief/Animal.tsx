// 손님(플레이어) 얼굴. 머리 모양은 동물마다 다르고, 표정은 모두 같은 틀을 쓴다.
import type { ReactNode } from 'react'
import { ANIMALS, FACES } from '@/lib/thief/content'
import type { Animal as AnimalId, Face } from '@/lib/thief/types'

const INK = '#43302a'
const TEAR = '#8fd6ff'

interface Look {
  /** 얼굴 뒤에 그리는 것 (귀) */
  back: ReactNode
  /** 얼굴 위, 표정 아래에 그리는 것 (무늬, 주둥이) */
  front?: ReactNode
  fur: string
  /** 눈의 높이와 가운데에서 떨어진 거리 */
  eyeY?: number
  eyeX?: number
  /** 어두운 털 위의 눈 색 */
  eye?: string
  mouthY?: number
}

const LOOKS: Record<AnimalId, Look> = {
  rabbit: {
    fur: '#fbf4ea',
    back: <><path d="M36 42C24 30 20 6 29 4s17 18 17 34zM64 42C76 30 80 6 71 4S54 22 54 38z" /><path d="M35 34c-7-9-9-22-5-23s9 12 9 22zM65 34c7-9 9-22 5-23s-9 12-9 22z" fill="#f7b8bf" stroke="none" /></>,
    front: <path d="M46.5 64q3.5-2.5 7 0-1 4-3.5 4t-3.5-4z" fill="#ee8f9b" strokeWidth="2" />,
  },
  fox: {
    fur: '#f0893a',
    back: <><path d="M18 50C10 30 12 14 18 12s18 10 24 22zM82 50c8-20 6-36 0-38S64 22 58 34z" /><path d="M20 24c-1-5 0-9 1-9s8 5 12 11zM80 24c1-5 0-9-1-9s-8 5-12 11z" fill="#43302a" stroke="none" /></>,
    front: <><path d="M18 64c8-4 16-2 22 3 4 4 6 7 10 7s6-3 10-7c6-5 14-7 22-3-4 15-16 25-32 25S22 79 18 64z" fill="#fff5e6" stroke="none" /><ellipse cx="50" cy="65" rx="4.2" ry="3" fill={INK} stroke="none" /></>,
  },
  bear: {
    fur: '#a96f42',
    back: <><circle cx="23" cy="34" r="12" /><circle cx="77" cy="34" r="12" /><circle cx="23" cy="34" r="6" fill="#e0b58a" stroke="none" /><circle cx="77" cy="34" r="6" fill="#e0b58a" stroke="none" /></>,
    front: <><ellipse cx="50" cy="71" rx="16" ry="12" fill="#eccba2" stroke="none" /><ellipse cx="50" cy="64.5" rx="5" ry="3.5" fill={INK} stroke="none" /></>,
  },
  cat: {
    fur: '#9b96aa',
    back: <><path d="M17 48C13 32 13 16 18 13c7 0 16 9 22 19zM83 48c4-16 4-32-1-35-7 0-16 9-22 19z" /><path d="M21 34c-1-7 0-13 1-14 4 1 8 6 11 11zM79 34c1-7 0-13-1-14-4 1-8 6-11 11z" fill="#f2b6be" stroke="none" /></>,
    front: <><path d="M50 32v9M41 33l2 7M59 33l-2 7" stroke="#6b6579" strokeWidth="3.6" /><path d="M47 64h6l-3 3.5z" fill="#ee8f9b" strokeWidth="2" /><path d="M20 65l-11-2M20 70l-10 3M80 65l11-2M80 70l10 3" stroke="#6b6579" strokeWidth="1.8" /></>,
  },
  dog: {
    fur: '#e8b97b',
    back: null,
    front: <><path d="M26 34c-10-4-18 4-19 17-1 12 5 20 11 18 6-3 9-17 11-27zM74 34c10-4 18 4 19 17 1 12-5 20-11 18-6-3-9-17-11-27z" fill="#a0673a" /><path d="M50 32c5 0 8 5 7 12-1 8-1 11 3 16 6 6 4 21-10 21s-16-15-10-21c4-5 4-8 3-16-1-7 2-12 7-12z" fill="#fff6e8" stroke="none" /><ellipse cx="50" cy="64" rx="5.2" ry="3.8" fill={INK} stroke="none" /></>,
  },
  panda: {
    fur: '#fdf9f3', eye: '#ffffff',
    back: <g fill="#4b4654"><circle cx="23" cy="33" r="12.5" /><circle cx="77" cy="33" r="12.5" /></g>,
    front: <><ellipse cx="34" cy="57" rx="10.5" ry="12" transform="rotate(28 34 57)" fill="#4b4654" stroke="none" /><ellipse cx="66" cy="57" rx="10.5" ry="12" transform="rotate(-28 66 57)" fill="#4b4654" stroke="none" /><ellipse cx="50" cy="65.5" rx="4.2" ry="3" fill={INK} stroke="none" /></>,
  },
  penguin: {
    fur: '#41567c',
    back: <path d="M50 34C46 24 46 16 52 12c0 5 3 6 8 5-4 4-6 9-6 17z" />,
    front: <><path d="M50 50c-3-8-10-12-17-11-10 2-15 12-13 23 3 15 15 25 30 25s27-10 30-25c2-11-3-21-13-23-7-1-14 3-17 11z" fill="#fff8ee" stroke="none" /><path d="M43 63q7-5 14 0-2 5.5-7 5.5T43 63z" fill="#ffab3d" strokeWidth="2.2" /></>,
    mouthY: 75,
  },
  frog: {
    fur: '#8cc45a', eyeY: 41, eyeX: 19,
    back: <><circle cx="31" cy="40" r="13.5" /><circle cx="69" cy="40" r="13.5" /></>,
    front: <><circle cx="31" cy="41" r="9.5" fill="#fdfbf0" stroke="none" /><circle cx="69" cy="41" r="9.5" fill="#fdfbf0" stroke="none" /><path d="M22 72c6 10 17 15 28 15s22-5 28-15c-8 5-18 7-28 7s-20-2-28-7z" fill="#cfe8a4" stroke="none" /><path d="M47 61.5v.1M53 61.5v.1" strokeWidth="2.6" /></>,
    mouthY: 70,
  },
  pig: {
    fur: '#f9bcc4',
    back: null,
    front: <><path d="M20 47C11 36 12 22 18 21c8 0 17 7 21 14zM80 47c9-11 8-25 2-26-8 0-17 7-21 14z" fill="#f29aa8" /><ellipse cx="50" cy="65" rx="11" ry="7.5" fill="#f08c9d" strokeWidth="2.4" /><path d="M46.5 63.5v3M53.5 63.5v3" strokeWidth="3" /></>,
    mouthY: 78,
  },
  koala: {
    fur: '#a9b4c2',
    back: <><path d="M27 24c-14-5-25 5-23 18 1 11 11 19 20 16zM73 24c14-5 25 5 23 18-1 11-11 19-20 16z" /><path d="M23 32c-7-2-13 3-12 10 1 6 6 9 11 8zM77 32c7-2 13 3 12 10-1 6-6 9-11 8z" fill="#fdf5f2" stroke="none" /></>,
    front: <path d="M50 52c5 0 6.5 5 6.5 10S54 69 50 69s-6.5-2-6.5-7 1.5-10 6.5-10z" fill={INK} stroke="none" />,
    mouthY: 76,
  },
  hamster: {
    fur: '#f0bd78',
    back: <><circle cx="26" cy="33" r="9.5" /><circle cx="74" cy="33" r="9.5" /><circle cx="26" cy="33" r="4.5" fill="#f7b8bf" stroke="none" /><circle cx="74" cy="33" r="4.5" fill="#f7b8bf" stroke="none" /></>,
    front: <><path d="M50 58c-6-7-18-4-26 2-5 4-6 10-3 15 5 9 16 14 29 14s24-5 29-14c3-5 2-11-3-15-8-6-20-9-26-2z" fill="#fff6e6" stroke="none" /><path d="M44 31c2 6 2 10 2 15M56 31c-2 6-2 10-2 15" stroke="#c98a45" strokeWidth="3.6" /><path d="M47 64q3-2 6 0-1 3-3 3t-3-3z" fill="#ee8f9b" strokeWidth="2" /></>,
  },
  duck: {
    fur: '#ffd95c',
    back: <path d="M47 34C41 26 42 17 49 14c-1 5 2 6 5 4-1 4 3 5 7 4-2 4-6 7-8 12z" />,
    front: <path d="M31 69c0-5 9-8 19-8s19 3 19 8c0 7-8 13-19 13s-19-6-19-13z" fill="#ff9f3a" strokeWidth="2.6" />,
    eyeX: 17, mouthY: 71,
  },
}

export const furOf = (animal: AnimalId) => LOOKS[animal].fur

/** 빵도둑으로 밝혀진 손님에게 씌우는 털모자 */
const HAT = (
  <>
    <path d="M20 40C20 20 33 11 50 11s30 9 30 29z" fill="#c9443f" />
    <path d="M15 39c0-4 3-7 7-7h56c4 0 7 3 7 7s-3 6-7 6H22c-4 0-7-2-7-6z" fill="#e8645a" />
    <path d="M30 34v9M40 34v9M50 34v9M60 34v9M70 34v9" stroke="#a83430" strokeWidth="2.2" />
    <circle cx="50" cy="10" r="6" fill="#f3eee6" />
  </>
)

/** 한쪽 눈. side는 왼쪽 -1, 오른쪽 1 */
function Eye({ face, x, y, side, color }: { face: Face; x: number; y: number; side: 1 | -1; color: string }) {
  switch (face) {
    case 'smile':
      return <path d={`M${x - 6} ${y + 2.5}q6-9 12 0`} stroke={color} strokeWidth="3.6" fill="none" />
    case 'smirk':
      return <><path d={`M${x - 6} ${y - 1.5}h12q-1 7.5-6 7.5t-6-7.5z`} fill="#fff" strokeWidth="2.2" /><circle cx={x + 1.5} cy={y + 1.5} r="2.7" fill={INK} stroke="none" /><path d={side === 1 ? `M${x - 6} ${y - 9}q6-5 12-1` : `M${x - 6} ${y - 5}h12`} strokeWidth="3" fill="none" /></>
    case 'nervous':
      return <><circle cx={x} cy={y} r="6.5" fill="#fff" strokeWidth="2.2" /><circle cx={x + 2.5} cy={y + 1} r="2.3" fill={INK} stroke="none" /><path d={`M${x - 6} ${y - 9 - side * 2.5}L${x + 6} ${y - 9 + side * 2.5}`} strokeWidth="3" /></>
    case 'shock':
      return <><circle cx={x} cy={y} r="8.5" fill="#fff" strokeWidth="2.4" /><circle cx={x} cy={y} r="2.2" fill={INK} stroke="none" /></>
    case 'cry':
      return <><path d={`M${x - 4.5} ${y + 1}h9v22q-4.5 4-9 0z`} fill={TEAR} stroke="none" /><path d={`M${x - 6} ${y - 2}q6 7 12 0`} stroke={color} strokeWidth="3.4" fill="none" /><path d={`M${x - 6} ${y - 9 - side * 3}L${x + 6} ${y - 9 + side * 3}`} strokeWidth="3" /></>
    case 'angry':
      return <><ellipse cx={x} cy={y + 1} rx="4" ry="4.8" fill={color} stroke="none" /><path d={`M${x - 7.5} ${y - 6 + side * 3.5}L${x + 7.5} ${y - 6 - side * 3.5}`} strokeWidth="4.2" /></>
    default:
      return <><ellipse className="blink" cx={x} cy={y} rx="4" ry="5.2" fill={color} stroke="none" /><circle cx={x + 1.4} cy={y - 1.8} r="1.3" fill={color === INK ? '#fff' : INK} stroke="none" /></>
  }
}

function Mouth({ face, y }: { face: Face; y: number }) {
  switch (face) {
    case 'smile':
      return <><path d={`M41 ${y - 2}h18q-1 11-9 11t-9-11z`} fill="#b23b3f" strokeWidth="2.6" /><path d={`M45 ${y + 6.5}q5-4 10 0-2 2.5-5 2.5t-5-2.5z`} fill="#ff9aa0" stroke="none" /></>
    case 'smirk':
      return <path d={`M42 ${y + 1}q9 5 17-4`} strokeWidth="3" fill="none" />
    case 'nervous':
      return <path d={`M40 ${y + 1}q2.5-5 5 0t5 0 5 0 5 0`} strokeWidth="2.8" fill="none" />
    case 'shock':
      return <ellipse cx="50" cy={y + 4} rx="5.5" ry="7" fill="#7d2b30" strokeWidth="2.6" />
    case 'cry':
      return <path d={`M42 ${y + 6}q1-8 8-8t8 8q-8-3-16 0z`} fill="#b23b3f" strokeWidth="2.6" />
    case 'angry':
      return <path d={`M42 ${y + 5}q8-8 16 0`} strokeWidth="3.2" fill="none" />
    default:
      return <path d={`M44 ${y}q3 3.5 6 0 3 3.5 6 0`} strokeWidth="2.6" fill="none" />
  }
}

export default function Animal({ animal, face = 'calm', hat = false, className }: {
  animal: AnimalId
  face?: Face
  hat?: boolean
  className?: string
}) {
  const { back, front, fur, eyeY = 56, eyeX = 16, eye = INK, mouthY = 72 } = LOOKS[animal]
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={`${ANIMALS[animal].name} ${FACES[face]}`}>
      <g stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill={fur}>
        {back}
        <path d="M50 30c21 0 36 13 36 31 0 17-15 28-36 28S14 78 14 61c0-18 15-31 36-31z" />
        {front}
        {face === 'nervous' && <path d="M27 38c9-6 37-6 46 0-2 6-44 6-46 0z" fill="#7fa3d8" stroke="none" opacity=".35" />}
        <g fill={face === 'angry' ? '#e8573f' : '#f58f93'} stroke="none" opacity={face === 'calm' || face === 'nervous' || face === 'shock' ? 0.45 : 0.8}>
          <ellipse cx="24" cy="68" rx="5.5" ry="4" /><ellipse cx="76" cy="68" rx="5.5" ry="4" />
        </g>
        <Eye face={face} x={50 - eyeX} y={eyeY} side={-1} color={eye} />
        <Eye face={face} x={50 + eyeX} y={eyeY} side={1} color={eye} />
        <Mouth face={face} y={mouthY} />
        {hat && HAT}
        {face === 'nervous' && <path d="M84 34q6 8 1.5 11.5T79 41q0-3 5-7z" fill={TEAR} strokeWidth="2" />}
        {face === 'angry' && <path d="M79 22q1 6-5 6M84 22q0 6 6 6M79 38q0-6-5-6M84 38q0-6 6-6" stroke="#e8402f" strokeWidth="3.2" fill="none" />}
        {face === 'shock' && <path d="M12 28l-6-7M22 18l-3-9M88 28l6-7M78 18l3-9" stroke="#ffcf5c" strokeWidth="3.6" />}
      </g>
    </svg>
  )
}
