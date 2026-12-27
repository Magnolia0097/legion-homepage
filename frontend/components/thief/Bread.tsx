// 빵 그림. 번호는 lib/thief/content.ts의 BREADS 순서와 같다. 모두 100×100 칸에 그린다.
import type { ReactNode } from 'react'
import { BREADS } from '@/lib/thief/content'
import type { Card } from '@/lib/thief/types'
import Raccoon from './Raccoon'

export const INK = '#5a3520'

const deg = (angle: number) => (angle * Math.PI) / 180
const round = (n: number) => Math.round(n * 10) / 10

/** 울퉁불퉁한 동그라미 */
function bumpy(cx: number, cy: number, rx: number, ry: number, bumps: number, depth: number): string {
  const at = (i: number, grow: number) => {
    const a = deg((360 / bumps) * i - 90)
    return `${round(cx + Math.cos(a) * (rx + grow))} ${round(cy + Math.sin(a) * (ry + grow))}`
  }
  let d = `M${at(0, 0)}`
  for (let i = 0; i < bumps; i++) d += `Q${at(i + 0.5, depth)} ${at(i + 1, 0)}`
  return `${d}Z`
}

/** 흩뿌린 점들: [x, y, 회전] */
const scatter = (points: [number, number, number?][], draw: (key: number) => ReactNode) =>
  points.map(([x, y, turn = 0], i) => <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>{draw(i)}</g>)

const ART: ReactNode[] = [
  null, // 0번은 빵도둑

  // 식빵 — 성심당 로고처럼 웃는다
  <g key="toast">
    <path d="M50 13c-9 0-13 3-20 3-12 0-18 8-18 17 0 7 4 12 7 14v32c0 5 3 8 8 8h46c5 0 8-3 8-8V47c3-2 7-7 7-14 0-9-6-17-18-17-7 0-11-3-20-3z" fill="#dd8c3d" />
    <path d="M50 22c-8 0-12 3-19 3-7 0-11 4-11 9s3 8 6 10v32c0 2 1 4 4 4h40c3 0 4-2 4-4V44c3-2 6-5 6-10s-4-9-11-9c-7 0-11-3-19-3z" fill="#fdefcf" stroke="none" />
    <g stroke="none"><circle cx="31" cy="59" r="5.5" fill="#f7a3a0" /><circle cx="69" cy="59" r="5.5" fill="#f7a3a0" /><ellipse cx="38" cy="52" rx="3.3" ry="4.6" fill={INK} /><ellipse cx="62" cy="52" rx="3.3" ry="4.6" fill={INK} /></g>
    <path d="M44 57q6 7 12 0" fill="none" />
  </g>,

  // 튀김소보로
  <g key="soboro">
    <path d={bumpy(50, 54, 35, 30, 15, 6)} fill="#dc8a2f" />
    <path d="M20 46c3-16 16-24 30-24s27 8 30 24c-4 6-8 1-12 5s-8-2-13 2-10-2-14 1-8-4-12-1-6-3-9-7z" fill="#f6c15c" stroke="none" />
    <g fill="#ffe09a" stroke="none">{scatter([[33, 36], [47, 30], [60, 34], [70, 42], [40, 45], [55, 44], [27, 45]], (i) => <path key={i} d="M-4-1l3-3 4 1 1 4-4 3-4-2z" />)}</g>
    <g fill="#b9691d" stroke="none">{scatter([[30, 64], [44, 68], [59, 65], [70, 60], [52, 58], [37, 57]], (i) => <path key={i} d="M-3 0l3-2 3 2-3 2z" />)}</g>
  </g>,

  // 단팥빵
  <g key="redbean">
    <path d="M13 58c0-22 16-36 37-36s37 14 37 36c0 13-14 20-37 20S13 71 13 58z" fill="#c06a28" />
    <path d="M15 62c2 11 15 16 35 16s33-5 35-16c-8 6-20 8-35 8s-27-2-35-8z" fill="#eeb873" stroke="none" />
    <path d="M25 47c3-9 11-15 21-16" stroke="#e6a05c" strokeWidth="5" fill="none" />
    <g fill="#33241b" stroke="none">{scatter([[46, 42, 20], [55, 39, -30], [52, 47, 70], [60, 46, 10], [43, 50, -20], [66, 40, 40]], (i) => <ellipse key={i} rx="3.1" ry="1.8" />)}</g>
  </g>,

  // 크림빵
  <g key="cream">
    <path d="M12 62c0 11 12 18 38 18s38-7 38-18z" fill="#dd9340" />
    <path d="M10 60c0-6 5-8 9-6 1-6 9-8 13-3 3-6 12-6 15 0 3-6 12-6 15 0 4-6 12-4 14 2 5-2 11 1 11 7 0 7-8 9-13 6-4 5-12 5-15 0-4 5-12 5-15 0-4 5-12 4-15-1-6 4-19 3-19-5z" fill="#fffaf0" />
    <path d="M14 50c-1-16 14-28 36-28s37 12 36 28c-3 4-9 2-12 0-4 4-10 3-13 0-4 4-11 4-14 0-4 4-10 4-13 0-6 4-16 4-20 0z" fill="#e9a94f" />
    <path d="M28 38c4-6 10-9 17-9" stroke="#fbd899" strokeWidth="4.5" fill="none" />
  </g>,

  // 크루아상
  <g key="croissant">
    <path d="M9 70c-3-11 4-20 14-22l9 17c-6 1-12 9-23 5z" fill="#d98b33" />
    <path d="M91 70c3-11-4-20-14-22l-9 17c6 1 12 9 23 5z" fill="#d98b33" />
    <path d="M22 49c1-11 8-18 18-21l5 29c-6 1-10 4-13 9z" fill="#e9a344" />
    <path d="M78 49c-1-11-8-18-18-21l-5 29c6 1 10 4 13 9z" fill="#e9a344" />
    <path d="M39 28c7-3 15-3 22 0l-6 30c-3-1-7-1-10 0z" fill="#f4b95c" />
    <path d="M44 35c0 6 1 11 2 16M56 35c0 6-1 11-2 16M29 43c2 5 4 9 7 13M71 43c-2 5-4 9-7 13M16 59c4 0 7 2 10 4M84 59c-4 0-7 2-10 4" stroke="#bd6f22" strokeWidth="2.4" fill="none" />
  </g>,

  // 바게트
  <g key="baguette" transform="rotate(-40 50 50)">
    <rect x="3" y="35" width="94" height="30" rx="15" fill="#dc9340" />
    <path d="M8 56c6 7 16 8 42 8s36-1 42-8" stroke="#b86d24" strokeWidth="4" fill="none" opacity=".6" />
    <g fill="#ffe7b8" strokeWidth="2.4">{scatter([[21, 48], [40, 48], [59, 48], [78, 48]], (i) => <path key={i} d="M-7 6C-6-3 0-10 8-10 7-1 1 6-7 6z" />)}</g>
  </g>,

  // 도넛
  <g key="donut">
    <path fillRule="evenodd" d="M50 13a37 37 0 1 0 0 74 37 37 0 0 0 0-74zm0 25a12 12 0 1 1 0 24 12 12 0 0 1 0-24z" fill="#dc9a4c" />
    <path fillRule="evenodd" d="M50 16c-20 0-33 14-33 31 0 6 5 7 8 4 2 7 9 8 12 3 2-3 2-6 2-8a11.5 11.5 0 0 1 22 0c0 3 0 7 3 9 4 3 9 1 10-4 4 4 9 1 9-5 0-17-13-30-33-30z" fill="#ff9db4" />
    <g strokeWidth="4">{scatter([[30, 36, 40], [44, 25, -20], [60, 26, 50], [72, 38, 100], [26, 47, 80], [52, 32, 90], [66, 47, 20], [38, 34, 110]], (i) => <path key={i} d="M-2.5 0h5" stroke={['#fff3c4', '#7ad0e8', '#fff', '#ffd23f'][i % 4]} />)}</g>
  </g>,

  // 꽈배기
  <g key="twist" transform="rotate(-38 50 50)">
    <path d="M4 50c0-9 8-14 16-11l8 11-8 11C12 64 4 59 4 50zM96 50c0-9-8-14-16-11l-8 11 8 11c8 3 16-2 16-11z" fill="#c97c2c" />
    {[24, 41, 58, 75].map((x, i) => <ellipse key={x} cx={x} cy="50" rx="10.5" ry="19" transform={`rotate(32 ${x} 50)`} fill={i % 2 ? '#dc9340' : '#eba952'} />)}
    <g fill="#fffaf0" stroke="none">{scatter([[22, 42], [27, 55], [40, 40], [43, 57], [57, 42], [60, 56], [74, 43], [77, 57], [33, 48], [50, 49], [67, 49], [12, 49], [88, 50]], (i) => <circle key={i} r="1.9" />)}</g>
  </g>,

  // 프레첼
  <g key="pretzel" fill="none">
    <path d="M31 80C20 70 62 54 70 34c5-13 21-9 19 9-2 20-20 37-39 37S13 63 11 43C9 25 25 21 30 34c8 20 50 36 39 46" strokeWidth="17" />
    <path d="M31 80C20 70 62 54 70 34c5-13 21-9 19 9-2 20-20 37-39 37S13 63 11 43C9 25 25 21 30 34c8 20 50 36 39 46" stroke="#c9732a" strokeWidth="11" />
    <path d="M18 34c3-5 7-3 8 2M74 36c2-5 7-6 9-1" stroke="#eba45c" strokeWidth="3.2" />
    <g fill="#fffaf0" stroke="none">{scatter([[14, 50, 20], [22, 65, 50], [36, 77, 10], [64, 77, 30], [79, 64, 70], [86, 49, 15], [43, 54, 40], [58, 53, 60], [50, 80, 45]], (i) => <rect key={i} x="-2" y="-2" width="4" height="4" rx="1" />)}</g>
  </g>,

  // 베이글
  <g key="bagel">
    <path d="M12 54c0-18 16-30 38-30s38 12 38 30-15 25-38 25S12 72 12 54z" fill="#c98a45" />
    <path d="M15 50c1-15 15-25 35-25s34 10 35 25c-2 12-16 18-35 18S17 62 15 50z" fill="#e8b76f" stroke="none" />
    <ellipse cx="50" cy="48" rx="13" ry="8" fill="#8a5426" />
    <path d="M39 51c3 3 7 4 11 4s8-1 11-4" stroke="#b57a3c" strokeWidth="3" fill="none" />
    <g stroke="none">{scatter([[27, 42, 30], [36, 33, -20], [50, 31, 10], [64, 33, 60], [74, 42, -40], [72, 55, 20], [58, 63, 80], [41, 63, -10], [27, 55, 50], [45, 36, 70], [66, 44, 0]], (i) => <ellipse key={i} rx="2.7" ry="1.6" fill={i % 3 ? '#fff6dc' : '#3b2a1e'} />)}</g>
  </g>,

  // 머핀
  <g key="muffin">
    <path d="M25 52l7 30c1 4 3 6 7 6h22c4 0 6-2 7-6l7-30z" fill="#ee7a63" />
    <path d="M36 54l4 33M50 54v33M64 54l-4 33" stroke="#fff1dc" strokeWidth="4.5" />
    <path d="M18 50c-6-8 0-18 9-17 1-12 12-20 23-20s22 8 23 20c9-1 15 9 9 17-3 6-10 7-14 4-4 5-12 5-16 1-5 4-12 4-16-1-5 4-14 3-18-4z" fill="#c17a3a" />
    <g fill="#5b3018" stroke="none">{scatter([[36, 34, 20], [50, 25, -30], [62, 36, 60], [47, 42, 0], [29, 45, 40], [71, 46, -20]], (i) => <rect key={i} x="-3" y="-2.5" width="6" height="5" rx="1.6" />)}</g>
    <path d="M36 23c3-3 7-5 11-5" stroke="#e3a766" strokeWidth="3.5" fill="none" />
  </g>,

  // 마카롱
  <g key="macaron">
    <path d="M14 63h72c1 13-14 20-36 20s-37-7-36-20z" fill="#7cc9b1" />
    <path d={`M13 62${'q3 6 6 0'.repeat(12)}v-4H13z`} fill="#a5e0cd" />
    <path d="M16 47h68v11H16z" fill="#fff6e4" />
    <path d={`M13 47${'q3 6 6 0'.repeat(12)}v-4H13z`} fill="#a5e0cd" />
    <path d="M13 43c-1-16 15-27 37-27s38 11 37 27z" fill="#8bd6be" />
    <path d="M26 33c4-6 11-9 18-10" stroke="#d3f5ea" strokeWidth="4.5" fill="none" />
  </g>,

  // 쿠키
  <g key="cookie">
    <path d="M46 13c5 4 5 10 12 11 1 7 7 9 13 7 2 7 8 9 15 8 2 27-14 48-37 48S12 71 12 50s15-37 34-37z" fill="#dda155" />
    <g fill="#5b3018" strokeWidth="2">{scatter([[33, 38, 10], [50, 46, 40], [30, 60, -20], [48, 69, 0], [66, 56, 30], [68, 72, 60], [44, 27, 0]], (i) => <path key={i} d="M-5-2c1-4 7-5 9-1s-1 8-5 7-5-3-4-6z" />)}</g>
    <g fill="#b87a34" stroke="none">{scatter([[22, 48], [40, 55], [57, 36], [58, 80], [76, 62], [38, 76]], (i) => <circle key={i} r="1.7" />)}</g>
  </g>,

  // 딸기케이크
  <g key="cake">
    <path d="M10 50l44-20c18 2 32 10 36 20v28c0 3-2 5-5 5H15c-3 0-5-2-5-5z" fill="#fde2a4" />
    <path d="M10 62h80v9H10z" fill="#ff9aa8" />
    <path d="M10 50l44-20c18 2 32 10 36 20 0 5-4 8-8 6-3 5-10 5-13 0-4 5-11 5-14 0-4 5-11 5-14 0-4 4-10 4-13 0-6 4-14 1-14-6z" fill="#fffaf2" />
    <path d="M50 12c10-3 20 4 18 14-1 7-8 14-16 17-8-4-15-11-15-18 0-9 7-13 13-13z" fill="#ef4b52" />
    <path d="M52 16c-5 1-9-1-11-5 4-2 8-1 10 1 0-3 2-6 5-7 1 3 0 5-1 7 3-1 7 0 9 3-4 3-8 3-12 1z" fill="#6fae4b" strokeWidth="2.4" />
    <g fill="#ffe08a" stroke="none">{scatter([[45, 25], [54, 24], [62, 26], [50, 33], [58, 33]], (i) => <ellipse key={i} rx="1.2" ry="1.9" />)}</g>
  </g>,

  // 롤케이크
  <g key="roll">
    <path d="M40 20h34c10 0 17 13 17 30S84 80 74 80H40z" fill="#c67f39" />
    <path d="M50 24h22M52 76h20" stroke="#e2a765" strokeWidth="3" fill="none" />
    <ellipse cx="38" cy="50" rx="28" ry="31" fill="#c67f39" />
    <ellipse cx="38" cy="50" rx="22.5" ry="25.5" fill="#ffe3a0" stroke="none" />
    <path d="M38 50c-1-5 7-5 7 1 0 8-14 9-15-1-1-13 23-14 23 2 0 18-31 18-30-3 0-9 7-17 15-17" stroke="#fffdf6" strokeWidth="5" fill="none" />
    <path d="M38 50c-1-5 7-5 7 1 0 8-14 9-15-1-1-13 23-14 23 2 0 18-31 18-30-3 0-9 7-17 15-17" stroke="#d99a4c" strokeWidth="1.4" fill="none" transform="translate(1.5 2)" />
  </g>,

  // 에그타르트
  <g key="tart">
    <path d="M12 46l9 29c1 5 5 8 10 8h38c5 0 9-3 10-8l9-29z" fill="#d18a3a" />
    <path d="M27 52l5 29M41 54l2 29M59 54l-2 29M73 52l-5 29" stroke="#a8641f" strokeWidth="3" />
    <path d={bumpy(50, 44, 38, 19, 16, 5)} fill="#e6a550" />
    <ellipse cx="50" cy="43" rx="31" ry="14" fill="#ffd84f" />
    <g stroke="none"><ellipse cx="40" cy="40" rx="7" ry="3.5" fill="#c97a2a" /><ellipse cx="60" cy="46" rx="8" ry="3.5" fill="#d98b32" /><ellipse cx="62" cy="37" rx="4" ry="2" fill="#c97a2a" /><path d="M27 44c2 6 9 9 16 10" stroke="#fff0a8" strokeWidth="3" fill="none" /></g>
  </g>,

  // 붕어빵
  <g key="fish">
    <path d="M72 50c6-3 11-13 20-17 3 7 1 13-2 17 3 4 5 10 2 17-9-4-14-14-20-17z" fill="#c97a2c" />
    <path d="M6 53c4-18 20-29 39-29 17 0 29 12 34 26-5 14-17 26-34 26C26 76 10 67 6 53z" fill="#e09a45" />
    <path d="M40 24c3-8 12-11 21-8-1 5-3 9-6 12zM43 76c2 6 9 9 17 7-1-5-3-8-6-10z" fill="#c97a2c" />
    <path d="M31 27c7 8 9 16 9 23s-2 17-9 24" fill="none" />
    <path d="M46 38c5 2 5 9 0 11M46 52c5 2 5 9 0 11M57 38c5 2 5 9 0 11M57 52c5 2 5 9 0 11M67 45c4 2 4 8 0 10" stroke="#a8601d" strokeWidth="2.6" fill="none" />
    <circle cx="22" cy="46" r="4" fill={INK} stroke="none" /><circle cx="23.5" cy="44.5" r="1.4" fill="#fff" stroke="none" />
    <path d="M8 58c4 1 7 0 9-3" fill="none" />
  </g>,

  // 와플
  <g key="waffle">
    <path d="M22 16h56c6 0 9 3 9 9v53c0 6-3 9-9 9H22c-6 0-9-3-9-9V25c0-6 3-9 9-9z" fill="#e6a94f" />
    <g fill="#b9732a" stroke="none">{[22, 41.5, 61].map((x) => [25, 44, 63].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="16.5" height="16" rx="3.5" />))}</g>
    <path d="M30 14c10-5 38-4 44 3 5 6-2 10-3 17-1 8 1 15-4 15s-3-9-6-12-7 2-7 10c0 6 0 12-4 12s-4-9-4-15c0-7-5-9-10-8-7 1-14-17-6-22z" fill="#8a4316" strokeWidth="2.6" />
    <path d="M40 17l20-3 5 9-20 5z" fill="#ffe680" strokeWidth="2.6" />
  </g>,

  // 부추빵
  <g key="chive">
    <path d="M10 47c0-16 16-27 40-27s40 11 40 27c0 5-3 8-7 9H17c-4-1-7-4-7-9z" fill="#e6ac5c" />
    <path d="M24 36c5-6 13-9 22-9" stroke="#f9d9a2" strokeWidth="4.5" fill="none" />
    <path d="M12 53h76c1 17-10 28-38 28S11 70 12 53z" fill="#fff3d8" />
    <path d="M18 55h64c0 12-10 20-32 20S18 67 18 55z" fill="#79b356" stroke="none" />
    <g strokeWidth="3.2">{scatter([[27, 60, 30], [36, 66, -20], [44, 59, 60], [52, 68, 10], [60, 60, -40], [69, 63, 25], [74, 58, 70], [47, 71, -10]], (i) => <path key={i} d="M-4 0h8" stroke={i % 2 ? '#3f7d34' : '#a5d57c'} />)}</g>
    <g fill="#ffe06a" stroke="none">{scatter([[32, 60], [56, 64], [66, 68], [40, 70]], (i) => <circle key={i} r="2.6" />)}</g>
  </g>,

  // 푸딩
  <g key="pudding">
    <ellipse cx="50" cy="80" rx="42" ry="9" fill="#dbe8f0" />
    <path d="M31 24h38l11 51c-6 5-17 7-30 7s-24-2-30-7z" fill="#ffd866" />
    <path d="M31 24c0-6 8-9 19-9s19 3 19 9l4 17c-1 5-6 5-7 0-2-4-6-2-6 3 0 7-8 7-8 0 0-5-6-5-7 0 0 5-6 6-8 1-1-4-6-4-7-1s-5 2-4-3z" fill="#a4501d" />
    <path d="M39 22c3-2 7-2 11-2" stroke="#da8a4c" strokeWidth="3" fill="none" />
    <path d="M33 55l-3 14" stroke="#fff2b8" strokeWidth="4.5" />
  </g>,
]

/** 빵 그림 한 장. 0번이면 빵도둑을 그린다. */
export default function Bread({ card, className }: { card: Card; className?: string }) {
  if (card === 0) return <Raccoon className={className} />
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={BREADS[card]}>
      <g stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{ART[card]}</g>
    </svg>
  )
}
