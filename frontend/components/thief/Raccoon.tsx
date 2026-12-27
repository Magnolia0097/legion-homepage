/** 빵도둑 너구리. 털모자를 쓰고 빵 자루를 멨다. */
export default function Raccoon({ className, ...place }: { className?: string; x?: number; y?: number; width?: number; height?: number }) {
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="빵도둑" {...place}>
      <g stroke="#2b2433" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {/* 어깨에 멘 빵 자루 */}
        <g transform="rotate(38 80 40)"><rect x="73" y="12" width="13" height="40" rx="6.5" fill="#dc9340" /><path d="M76 24l7-4M76 33l7-4M76 42l7-4" stroke="#ffe7b8" fill="none" /></g>
        <path d="M66 52c14-6 29 4 30 21 1 14-8 22-22 22H58z" fill="#c9a36b" />
        <path d="M72 58c5 1 9 1 13-1M80 68l6 9M86 66l-6 11" stroke="#94713f" fill="none" />
        {/* 몸 */}
        <path d="M20 97c0-15 9-24 25-24s25 9 25 24z" fill="#5d566b" />
        <path d="M24 90h42M22 97h46" stroke="#f3eee6" strokeWidth="4" fill="none" />
        {/* 귀 */}
        <path d="M22 44C9 40-1 25 4 16c8-3 20 4 27 15zM68 44c13-4 23-19 18-28-8-3-20 4-27 15z" fill="#8a8398" />
        <path d="M17 34C10 30 7 24 8 21c4 0 11 4 15 10zM73 34c7-4 10-10 9-13-4 0-11 4-15 10z" fill="#f2b8bd" stroke="none" />
        {/* 얼굴 */}
        <path d="M45 24c20 0 34 12 34 30 0 5 3 7 5 9-6 2-9 1-12 1-6 9-15 14-27 14s-21-5-27-14c-3 0-6 1-12-1 2-2 5-4 5-9 0-18 14-30 34-30z" fill="#a19aae" />
        <path d="M45 40c4 0 5-6 14-6 11 0 16 6 18 14-1 9-8 14-16 13-8-1-10-8-16-8s-8 7-16 8c-8 1-15-4-16-13 2-8 7-14 18-14 9 0 10 6 14 6z" fill="#3a3344" stroke="none" />
        <path d="M45 55c9 0 16 5 16 12s-7 11-16 11-16-4-16-11 7-12 16-12z" fill="#f3eee6" stroke="none" />
        {/* 눈과 입 */}
        <path d="M23 47c4-5 12-5 15 1-3 5-12 5-15-1zM67 47c-4-5-12-5-15 1 3 5 12 5 15-1z" fill="#ffe27a" strokeWidth="2" />
        <circle cx="32" cy="48" r="2.8" fill="#2b2433" stroke="none" /><circle cx="60" cy="48" r="2.8" fill="#2b2433" stroke="none" />
        <ellipse cx="45" cy="60" rx="4.5" ry="3.2" fill="#2b2433" stroke="none" />
        <path d="M34 67c5 5 14 5 22-2" fill="none" strokeWidth="2.6" />
        <path d="M52 68l2.5 4 2-5.5z" fill="#fff" strokeWidth="1.4" />
        {/* 털모자 */}
        <path d="M17 31C17 14 29 6 45 6s28 8 28 25z" fill="#c9443f" />
        <path d="M14 30c0-4 3-6 7-6h48c4 0 7 2 7 6s-3 6-7 6H21c-4 0-7-2-7-6z" fill="#e8645a" />
        <path d="M27 25v10M36 25v10M45 25v10M54 25v10M63 25v10" stroke="#a83430" strokeWidth="2" fill="none" />
        <circle cx="45" cy="6" r="5" fill="#f3eee6" strokeWidth="2.4" />
      </g>
    </svg>
  )
}
