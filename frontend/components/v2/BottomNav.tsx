'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useRef } from 'react'
import { adminIcon, isActive, profileIcon, tabs } from '@/components/navTabs'
import { signOut, useSession } from '@/lib/session'

/** 하단 탭 (모바일 전용) */
export default function BottomNavV2() {
  const pathname = usePathname()
  const router = useRouter()
  const { loggedIn, isAdmin, nickname } = useSession()
  const logoutSheet = useRef<HTMLDialogElement>(null)

  async function handleLogout() {
    logoutSheet.current?.close()
    await signOut()
    router.push('/')
  }

  return (
    <>
      <dialog
        ref={logoutSheet}
        className="v2 v2-sheet"
        aria-label="로그아웃"
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }} // 바깥쪽을 누르면 닫는다
      >
        <div>
          <p><strong>{nickname}</strong> 로 로그인 중</p>
          <button type="button" className="v2-danger" onClick={handleLogout}>로그아웃</button>
          <button type="button" onClick={() => logoutSheet.current?.close()}>취소</button>
        </div>
      </dialog>

      <nav className="v2 v2-tabs" aria-label="하단 메뉴">
        {tabs.map(({ href, label, icon }) => (
          <Link key={href} href={href} aria-current={isActive(pathname, href) ? 'page' : undefined}>
            {icon}
            {label}
          </Link>
        ))}
        {isAdmin ? (
          <Link href="/admin/notice" aria-current={pathname.startsWith('/admin') ? 'page' : undefined}>
            {adminIcon}
            관리자
          </Link>
        ) : loggedIn ? (
          <button type="button" onClick={() => logoutSheet.current?.showModal()}>
            {profileIcon}
            <span>{nickname}</span>
          </button>
        ) : (
          <Link href="/login" className="wait-login" aria-current={isActive(pathname, '/login') ? 'page' : undefined}>
            {profileIcon}
            로그인
          </Link>
        )}
      </nav>
    </>
  )
}
