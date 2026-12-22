import Link from 'next/link'

export default function FooterV2() {
  return (
    <footer className="v2 v2-footer">
      <div className="v2-footer-in">
        <span>
          © 2026 나니아 성심당. 아이온2 나니아 서버의 레기온 커뮤니티이며, 제과업체 (주)로쏘 성심당과는 관련이 없습니다.
        </span>{' '}
        <Link href="/#join">개발자에게 문의</Link>
      </div>
    </footer>
  )
}
