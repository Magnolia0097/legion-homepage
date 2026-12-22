'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { isActive, tabs } from '@/components/navTabs'
import { useTheme } from '@/components/ThemeProvider'
import { signOut, useSession } from '@/lib/session'

export default function HeaderV2() {
  const pathname = usePathname()
  const router = useRouter()
  const { theme, toggle } = useTheme()
  const { loggedIn, isAdmin, nickname } = useSession()

  async function handleLogout() {
    await signOut()
    router.push('/')
  }

  return (
    <header className="v2 v2-header">
      <div className="v2-header-in ui-room">
        <Link href="/" className="v2-logo">
          <Image src="/toast.svg" alt="" width={38} height={38} loading="eager" />
          <span>
            <strong>성심당</strong>
            <small>아이온2 나니아 서버</small>
          </span>
        </Link>

        {/* 모바일에서는 하단 탭이 이 메뉴를 대신한다 */}
        <nav className="v2-nav wait-login" aria-label="주 메뉴">
          {tabs.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={isActive(pathname, href) ? 'page' : undefined}>
              {label}
            </Link>
          ))}
          <span className="v2-account">
            {loggedIn ? (
              <>
                <strong>{nickname}</strong>
                {isAdmin && <Link href="/admin/notice">관리</Link>}
                <button type="button" onClick={handleLogout}>로그아웃</button>
              </>
            ) : (
              <Link href="/login" className="v2-login">로그인</Link>
            )}
          </span>
        </nav>

        <button
          type="button"
          className="v2-theme"
          onClick={toggle}
          aria-label={theme === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기'}
        >
          <svg className="v2-moon" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
            <path d="M21 13.2A8.6 8.6 0 1 1 10.8 3a6.8 6.8 0 0 0 10.2 10.2Z" fill="currentColor" />
          </svg>
          <svg className="v2-sun" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="4.6" fill="currentColor" />
            <path
              d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M4.9 4.9l1.9 1.9M17.2 17.2l1.9 1.9M4.9 19.1l1.9-1.9M17.2 6.8l1.9-1.9"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </header>
  )
}
