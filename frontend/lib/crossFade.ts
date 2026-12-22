import { flushSync } from 'react-dom'

/**
 * 테마나 인터페이스 버전처럼 화면 전체가 한꺼번에 바뀔 때, 앞뒤 화면을 겹쳐 부드럽게 넘긴다.
 * 지원하지 않는 브라우저에서는 바로 바뀐다.
 */
export function crossFade(change: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change()
    return
  }
  const transition = document.startViewTransition(() => flushSync(change))
  // 넘어가는 중에 또 누르면 앞의 전환이 취소된다. 오류가 아니다.
  transition.ready.catch(() => {})
  transition.finished.catch(() => {})
}
