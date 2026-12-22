import { Suspense } from 'react'
import UiSwitch from '@/components/UiSwitch'
import GalleryV1 from '@/components/v1/Gallery'
import GalleryV2, { GalleryV2Loading } from '@/components/v2/Gallery'

export default function GalleryPage() {
  return (
    <Suspense
      fallback={
        <UiSwitch
          v1={<p className="text-center py-8" style={{ color: 'var(--text-muted)' }}>불러오는 중...</p>}
          v2={<GalleryV2Loading />}
        />
      }
    >
      <UiSwitch v1={<GalleryV1 />} v2={<GalleryV2 />} />
    </Suspense>
  )
}
