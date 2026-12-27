// 아이템과 사건의 그림. 빵, 동물과 같은 굵은 테두리로 그린다.
import type { ReactNode } from 'react'
import type { Happening, Item } from '@/lib/thief/types'

const INK = '#43302a'

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">{children}</g>
    </svg>
  )
}

/** 화살표 두 개가 도는 모양 */
const SPIN = (color: string) => (
  <><path d="M20 44c3-15 15-25 30-25 11 0 20 5 26 13l7-7v23H60l8-8c-4-6-10-9-18-9-10 0-17 5-20 13z" fill={color} /><path d="M80 56c-3 15-15 25-30 25-11 0-20-5-26-13l-7 7V52h23l-8 8c4 6 10 9 18 9 10 0 17-5 20-13z" fill="#fff6e2" /></>
)

const ITEM_ART: Record<Item, ReactNode> = {
  peek: <><path d="M62 62l24 24" strokeWidth="17" /><path d="M64 64l22 22" stroke="#c9732a" strokeWidth="9" /><circle cx="42" cy="42" r="29" fill="#f6c15c" /><circle cx="42" cy="42" r="20" fill="#d3f0fb" /><path d="M31 40c2-6 6-9 11-10" stroke="#fff" strokeWidth="5" /></>,
  tongs: <><path d="M44 12c-3 24-14 38-27 52-4 5-5 12-1 18 3 5 9 5 11 0 9-21 20-38 23-62zM56 12c3 24 14 38 27 52 4 5 5 12 1 18-3 5-9 5-11 0C64 61 53 44 50 20z" fill="#cfd8e3" /><circle cx="50" cy="15" r="8" fill="#f6c15c" /><path d="M35 78c0-9 7-14 15-14s15 5 15 14c0 6-7 9-15 9s-15-3-15-9z" fill="#dc9340" /><path d="M43 72l4 6M53 72l4 6" stroke="#ffe7b8" strokeWidth="3" /></>,
  tray: <><path d="M20 52c0-12 7-19 16-19s16 7 16 19zM50 52c0-12 7-19 16-19s16 7 16 19z" fill="#e9a94f" /><path d="M28 42c2-3 5-4 8-4M58 42c2-3 5-4 8-4" stroke="#ffe7b8" strokeWidth="4" /><path d="M8 54h84c0 8-5 13-13 13H21C13 67 8 62 8 54z" fill="#cfd8e3" /><path d="M36 12v9M66 12v9M51 9v12" stroke="#ffcf5c" strokeWidth="5" /></>,
  closed: <><path d="M50 12L24 38M50 12l26 26" /><circle cx="50" cy="12" r="4" fill="#cfd8e3" /><rect x="10" y="37" width="80" height="44" rx="9" fill="#ef6a5b" /><rect x="17" y="44" width="66" height="30" rx="5" fill="#fff6e2" strokeWidth="2.5" /><path d="M58 50a10 10 0 1 0 3 16 12 12 0 0 1-3-16z" fill="#f6c15c" strokeWidth="2.5" /><path d="M32 52h9l-9 13h9" strokeWidth="3.5" /></>,
  backdoor: <><path d="M22 10h42v80H22z" fill="#8a5a3a" /><path d="M29 18h28v26H29zM29 54h28v28H29z" fill="#a9714a" strokeWidth="2.5" /><circle cx="54" cy="50" r="3.5" fill="#f6c15c" strokeWidth="2.5" /><path d="M50 64h22V53l19 18-19 18V78H50z" fill="#7fd1ae" /></>,
  gift: <><path d="M16 42h68v40c0 4-3 7-7 7H23c-4 0-7-3-7-7z" fill="#ff9db4" /><path d="M10 28h80v17H10z" fill="#ffb9c9" /><path d="M42 28h16v61H42z" fill="#fff3c4" /><path d="M50 27C40 27 26 24 27 14c1-9 17-7 23 13zM50 27c10 0 24-3 23-13-1-9-17-7-23 13z" fill="#ef4b52" /></>,
  cctv: <><path d="M18 16v32M18 32h17" strokeWidth="8" /><path d="M30 24l48 13c5 1 7 6 6 10l-3 11c-1 5-6 7-10 6L23 51c-5-1-7-6-6-10l3-11c1-5 6-7 10-6z" fill="#e7edf4" /><path d="M66 34l12 3c5 1 7 6 6 10l-3 11c-1 5-6 7-10 6l-12-3z" fill="#41567c" /><circle cx="71" cy="49" r="6" fill="#8fd6ff" strokeWidth="3" /><circle cx="33" cy="38" r="3.5" fill="#ef4b52" stroke="none" /><path d="M60 74l-6 14M70 77l-1 14M80 74l5 13" stroke="#ffcf5c" strokeWidth="5" /></>,
}

const HAPPENING_ART: Record<Happening | 'closing' | 'report' | 'duel', ReactNode> = {
  tip: <><path d="M24 58l8-18h36l8 18v20c0 5-3 8-8 8H32c-5 0-8-3-8-8z" fill="#ef6a5b" /><circle cx="50" cy="64" r="13" fill="#fff6e2" /><circle cx="50" cy="64" r="4" fill={INK} stroke="none" /><path d="M12 38c0-14 17-21 38-21s38 7 38 21c0 6-4 8-9 7l-9-2c-4-1-5-4-5-8-4-2-9-3-15-3s-11 1-15 3c0 4-1 7-5 8l-9 2c-5 1-9-1-9-7z" fill="#c9443f" /><path d="M14 12l-7-6M26 7l-4-6M86 12l7-6M74 7l4-6" stroke="#ffcf5c" strokeWidth="5" /></>,
  pass: <>{SPIN('#ffcf5c')}<path d="M36 52c0-8 6-13 14-13s14 5 14 13z" fill="#dc9340" /><path d="M34 52h32" /></>,
  sale: <><path d="M12 46l36-34h34c4 0 6 2 6 6v34L54 88c-3 3-7 3-10 0L12 56c-3-3-3-7 0-10z" fill="#ef6a5b" /><circle cx="72" cy="28" r="6" fill="#fff6e2" /><path d="M36 62l26-20" stroke="#fff6e2" strokeWidth="5" /><circle cx="38" cy="47" r="5" stroke="#fff6e2" /><circle cx="59" cy="59" r="5" stroke="#fff6e2" /></>,
  treat: <><path d="M14 66c0-24 15-40 36-40s36 16 36 40z" fill="#cfd8e3" /><circle cx="50" cy="20" r="7" fill="#f6c15c" /><path d="M28 54c2-9 8-15 15-17" stroke="#fff" strokeWidth="5.5" /><path d="M7 68h86c0 8-5 13-13 13H20C12 81 7 76 7 68z" fill="#f6c15c" /></>,
  reverse: SPIN('#7fd1ae'),
  closing: <><circle cx="50" cy="52" r="38" fill="#fff6e2" /><circle cx="50" cy="52" r="29" fill="#2b3f5c" strokeWidth="2.5" /><path d="M50 52V31M50 52l-9-13" stroke="#ffcf5c" strokeWidth="6" /><circle cx="50" cy="52" r="4" fill="#ffcf5c" stroke="none" /><path d="M65 62v.1M36 66v.1M66 44v.1" stroke="#fff6e2" strokeWidth="4" /><path d="M24 14L12 26M76 14l12 12" strokeWidth="9" /></>,
  report: <><path d="M26 66V48c0-14 10-24 24-24s24 10 24 24v18z" fill="#ff5a4e" /><path d="M36 50c1-8 5-12 11-13" stroke="#ffc7c0" strokeWidth="5.5" /><path d="M16 66h68v17H16z" fill="#41567c" /><path d="M50 13V4M22 24l-7-7M78 24l7-7M11 47H3M89 47h8" stroke="#ffcf5c" strokeWidth="5.5" /></>,
  duel: <><g transform="rotate(45 50 50)"><rect x="40" y="2" width="20" height="96" rx="10" fill="#e9a94f" /><path d="M45 24l10-7M45 42l10-7M45 60l10-7M45 78l10-7" stroke="#ffe7b8" strokeWidth="5" /></g><g transform="rotate(-45 50 50)"><rect x="40" y="2" width="20" height="96" rx="10" fill="#c9732a" /><path d="M45 24l10-7M45 42l10-7M45 60l10-7M45 78l10-7" stroke="#ffd79c" strokeWidth="5" /></g></>,
}

export const ItemIcon = ({ item, className }: { item: Item; className?: string }) => (
  <Icon className={className}>{ITEM_ART[item]}</Icon>
)

export const HappeningIcon = ({ kind, className }: { kind: keyof typeof HAPPENING_ART; className?: string }) => (
  <Icon className={className}>{HAPPENING_ART[kind]}</Icon>
)
