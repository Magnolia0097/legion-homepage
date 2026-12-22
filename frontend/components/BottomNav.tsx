'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { isLoggedIn, getDisplayNickname, getAdminRole, logout } from '@/lib/firebase'
import { tabs, isActive, adminIcon, profileIcon } from '@/components/navTabs'

export default function BottomNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [loggedIn, setLoggedIn] = useState(false)
  const [nickname, setNickname] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [showLogout, setShowLogout] = useState(false)

  useEffect(() => {
    const logged = isLoggedIn()
    setLoggedIn(logged)
    setNickname(getDisplayNickname())
    setIsAdmin(!!(getAdminRole()))
  }, [pathname])

  async function handleLogout() {
    setShowLogout(false)
    await logout()
    setLoggedIn(false)
    setNickname('')
    setIsAdmin(false)
    router.push('/')
  }

  // 4번째 탭: 관리자 or 사용자 or 로그인
  const profileTab = {
    label: loggedIn ? (isAdmin ? '관리자' : (nickname.slice(0, 4) || '메뉴')) : '로그인',
    href: isAdmin ? '/admin/notice' : '/login',
    icon: isAdmin ? adminIcon : profileIcon,
  }

  const allTabs = [...tabs]

  return (
    <>
      {/* 로그아웃 확인 팝업 */}
      {showLogout && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={() => setShowLogout(false)}
        >
          <div
            className="w-full rounded-t-2xl p-6 space-y-4"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border-gold)' }}
            onClick={e => e.stopPropagation()}
          >
            <p className="text-center font-semibold" style={{ color: 'var(--text-main)' }}>
              <span style={{ color: 'var(--gold-mid)' }}>{nickname}</span> 로 로그인 중
            </p>
            <button
              onClick={handleLogout}
              className="w-full py-3 rounded-xl font-semibold"
              style={{ background: '#e05050', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '15px' }}
            >
              로그아웃
            </button>
            <button
              onClick={() => setShowLogout(false)}
              className="w-full py-3 rounded-xl font-semibold"
              style={{ background: 'var(--bg-base)', color: 'var(--text-muted)', border: '1px solid var(--border-dark)', cursor: 'pointer', fontFamily: 'inherit', fontSize: '15px' }}
            >
              취소
            </button>
          </div>
        </div>
      )}

      {/* 하단 탭바 — 모바일 전용 */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-stretch"
        style={{
          background: 'var(--bg-header)',
          borderTop: '1px solid var(--gold-dark)',
          height: '60px',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {/* 일반 탭 3개 */}
        {allTabs.map((tab) => {
          const active = isActive(pathname, tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex-1 flex flex-col items-center justify-center gap-0.5"
              style={{
                color: active ? 'var(--gold-light)' : 'var(--text-muted)',
                textDecoration: 'none',
                fontSize: '10px',
                fontWeight: active ? 700 : 400,
              }}
            >
              <span style={{ color: active ? 'var(--gold-light)' : 'var(--text-muted)' }}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </Link>
          )
        })}

        {/* 4번째 탭: 프로필/관리자/로그인 */}
        {loggedIn && !isAdmin ? (
          // 일반 사용자 로그인 상태 → 탭하면 로그아웃 팝업
          <button
            onClick={() => setShowLogout(true)}
            className="flex-1 flex flex-col items-center justify-center gap-0.5"
            style={{
              color: 'var(--gold-mid)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: '10px',
              fontWeight: 700,
              fontFamily: 'inherit',
            }}
          >
            <span style={{ color: 'var(--gold-mid)' }}>{profileTab.icon}</span>
            <span style={{ maxWidth: '50px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {nickname.slice(0, 5) || '메뉴'}
            </span>
          </button>
        ) : (
          <Link
            href={profileTab.href}
            className="flex-1 flex flex-col items-center justify-center gap-0.5"
            style={{
              color: isAdmin ? 'var(--gold-mid)' : 'var(--text-muted)',
              textDecoration: 'none',
              fontSize: '10px',
              fontWeight: isAdmin ? 700 : 400,
            }}
          >
            <span style={{ color: isAdmin ? 'var(--gold-mid)' : 'var(--text-muted)' }}>
              {profileTab.icon}
            </span>
            <span>{profileTab.label}</span>
          </Link>
        )}
      </nav>
    </>
  )
}
