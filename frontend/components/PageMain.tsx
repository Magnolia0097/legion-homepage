'use client'

import { usePathname } from 'next/navigation'
import { Suspense, useLayoutEffect, useRef } from 'react'
import ScrollKeeper from '@/components/ScrollKeeper'

/**
 * children을 <main> 바로 아래에 두지 않으려고 끼운 한 겹이다. 지우면 안 된다.
 * 첫 화면을 이어받을 때(하이드레이션) children이 아직 덜 왔으면 React는 그 부모를 처음부터 다시 시도하는데,
 * 부모가 <main> 같은 태그면 같은 자리를 두 번 세어 오류(#418)를 내고 화면 전체를 새로 그린다.
 */
function Page({ children }: { children: React.ReactNode }) {
  return children
}

/**
 * 모든 페이지의 본문 자리.
 * - 높이를 늘 한 화면 이상으로 잡는다. 내용을 불러오는 동안 페이지가 짧아지면 스크롤바와 푸터가 들락거려 화면이 흔들린다.
 * - 페이지를 옮기면 새 본문이 부드럽게 나타난다. 처음 들어올 때는 정적 화면이 이미 보이므로 건너뛴다.
 */
export default function PageMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const main = useRef<HTMLElement>(null)
  const shown = useRef(pathname)
  const fullScreen = pathname.startsWith('/rpg') // 화면 전체를 덮는 게임이라 둘 다 필요 없다

  useLayoutEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    if (fullScreen || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    main.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
  }, [pathname, fullScreen])

  return (
    <>
      <main
        ref={main}
        className={`flex-1 max-w-4xl mx-auto w-full px-4 py-8 pb-20 md:pb-8${fullScreen ? '' : ' min-h-[calc(100vh-60px+var(--hold,0px))]'}`}
      >
        <Page>{children}</Page>
      </main>
      {/* useSearchParams를 쓰므로 정적 HTML이 비지 않게 따로 감싼다 */}
      <Suspense fallback={null}><ScrollKeeper /></Suspense>
    </>
  )
}
