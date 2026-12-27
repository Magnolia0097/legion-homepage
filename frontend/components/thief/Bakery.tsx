// 문 닫은 빵집의 밤. 로비의 그림과 게임의 배경이 함께 쓴다.
import type { ReactNode } from 'react'

const LINE = '#120f22'

/** 진열장의 빵 실루엣 */
const LOAVES: ReactNode[] = [
  <path key="loaf" d="M0 0c0-14 6-20 18-20s18 6 18 20z" />,
  <path key="round" d="M0 0c0-10 5-16 13-16s13 6 13 16z" />,
  <path key="long" d="M0 0c-3-7 2-11 8-11h34c6 0 11 4 8 11z" />,
  <path key="toast" d="M4 0v-15c-5-3-4-11 3-11 4 0 5-2 9-2s5 2 9 2c7 0 8 8 3 11V0z" />,
]

function Shelf({ x, y, width, breads }: { x: number; y: number; width: number; breads: [number, number, string][] }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {breads.map(([kind, at, color], i) => (
        <g key={i} transform={`translate(${at} 0)`} fill={color} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round">{LOAVES[kind]}</g>
      ))}
      <path d={`M-6 0h${width + 12}v9H-6z`} fill="#5b3f4d" stroke={LINE} strokeWidth="2.5" />
      <path d={`M8 9v14M${width - 8} 9v14`} stroke={LINE} strokeWidth="5" />
    </g>
  )
}

function Lamp({ x, drop, delay }: { x: number; drop: number; delay: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g className="th-lamp" style={{ animationDelay: `${delay}s` }}>
        <path d={`M0 0v${drop}`} stroke={LINE} strokeWidth="3" />
        <ellipse className="th-glow" cx="0" cy={drop + 40} rx="120" ry="95" fill="url(#th-glow)" />
        <path d={`M-9 ${drop}h18l15 22h-48z`} fill="#d3694f" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
        <path d={`M-11 ${drop + 23}a11 9 0 0 0 22 0z`} fill="#ffe7a6" stroke={LINE} strokeWidth="2.5" />
      </g>
    </g>
  )
}

/** children은 진열대 앞, 계산대 뒤에 선다 */
export default function Bakery({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <svg viewBox="0 0 800 440" preserveAspectRatio="xMidYMin slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="th-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b1732" /><stop offset="1" stopColor="#372c58" /></linearGradient>
        <linearGradient id="th-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#16264a" /><stop offset="1" stopColor="#3a5a8c" /></linearGradient>
        <radialGradient id="th-glow"><stop offset="0" stopColor="#ffd27d" stopOpacity=".5" /><stop offset="1" stopColor="#ffd27d" stopOpacity="0" /></radialGradient>
      </defs>
      <path d="M0 0h800v440H0z" fill="url(#th-wall)" />
      {/* 벽지 줄무늬 */}
      <path d="M40 0v440M120 0v440M200 0v440M280 0v440M360 0v440M440 0v440M520 0v440M600 0v440M680 0v440M760 0v440" stroke="#fff" strokeOpacity=".025" strokeWidth="38" />
      {/* 창밖의 달밤 */}
      <g stroke={LINE} strokeWidth="4">
        <path d="M318 262V134c0-46 36-74 82-74s82 28 82 74v128z" fill="url(#th-sky)" />
        <circle cx="438" cy="118" r="21" fill="#ffeeb8" stroke="none" />
        <circle cx="430" cy="112" r="21" fill="#1c2f57" stroke="none" />
        <path d="M352 112v.1M376 90v.1M366 150v.1M404 142v.1M452 172v.1M340 186v.1" stroke="#fff" strokeOpacity=".85" strokeWidth="4" strokeLinecap="round" />
        <path d="M318 236c14-12 26-4 34-16 10-14 28-10 34 4 10-10 26-6 32 6 12-12 30-14 38 2 8-6 18-6 26 2v28H318z" fill="#15203e" stroke="none" />
        <path d="M400 60v202M318 166h164" fill="none" />
        <path d="M308 258h184v13H308z" fill="#5b3f4d" />
      </g>
      <Shelf x={64} y={150} width={196} breads={[[0, 6, '#a8683a'], [1, 50, '#c07c3c'], [1, 80, '#a8683a'], [3, 116, '#c98b4a'], [1, 158, '#b8743a']]} />
      <Shelf x={64} y={222} width={196} breads={[[2, 8, '#b8743a'], [3, 72, '#a8683a'], [0, 112, '#c07c3c'], [1, 158, '#a8683a']]} />
      <Shelf x={540} y={150} width={196} breads={[[1, 8, '#c07c3c'], [0, 44, '#b8743a'], [2, 90, '#a8683a'], [3, 154, '#c98b4a']]} />
      <Shelf x={540} y={222} width={196} breads={[[3, 8, '#a8683a'], [1, 48, '#b8743a'], [1, 80, '#c98b4a'], [0, 116, '#a8683a'], [1, 162, '#c07c3c']]} />
      <Lamp x={160} drop={34} delay={0} />
      <Lamp x={400} drop={18} delay={-1.6} />
      <Lamp x={640} drop={34} delay={-2.8} />
      {children}
      {/* 계산대 */}
      <path d="M-10 336h820v110H-10z" fill="#6d4636" stroke={LINE} strokeWidth="4" />
      <path d="M-10 326h820v18H-10z" fill="#96624a" stroke={LINE} strokeWidth="4" />
      <path d="M70 366h140v90H70zM240 366h140v90H240zM420 366h140v90H420zM590 366h140v90H590z" fill="#7d5140" stroke={LINE} strokeOpacity=".5" strokeWidth="3" />
    </svg>
  )
}
