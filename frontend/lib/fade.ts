// 화면이 한꺼번에 바뀔 때 부드럽게 넘긴다.
//
// 앞뒤 화면을 찍어 겹치는 방식(View Transitions)은 쓰지 않는다. 주소창이 아래에 있는 휴대폰 브라우저(삼성 인터넷)는
// 주소창 자리까지 찍은 화면을 보이는 높이에 눌러 담아서, 바뀌는 동안 화면이 위로 올라갔다 내려온다.

let timer = 0

/** 테마를 바꿀 때 색만 서서히 바꾼다. 어떤 색이 바뀌는지는 globals.css의 [data-fading]에 있다. */
export function fadeColors(change: () => void) {
  const { dataset } = document.documentElement
  dataset.fading = ''
  change()
  window.clearTimeout(timer)
  // 색은 0.25초 동안 바뀐다. 느린 기기는 첫 장면이 늦게 그려지므로 넉넉히 기다렸다가 지운다.
  timer = window.setTimeout(() => { delete dataset.fading }, 500)
}

/**
 * 신·구버전을 바꾼 다음에 부른다. 새 화면이 서서히 나타난다.
 * 헤더와 푸터는 뒤가 비치지 않게 배경을 두고 안의 내용만 나타낸다. 하단 탭은 두 버전이 거의 같아서 바로 바꾼다.
 */
export function fadeInScreen() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  document.querySelectorAll('body > :is(.ui-v1, .ui-v2) > :not(nav) > *, #hero-root > *, main').forEach((part) => {
    part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
  })
}
