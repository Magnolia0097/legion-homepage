import { Suspense } from 'react'
import UiSwitch from '@/components/UiSwitch'
import GalleryV1, { GalleryV1Loading } from '@/components/v1/Gallery'
import GalleryV2, { GalleryV2Loading } from '@/components/v2/Gallery'

export default function GalleryPage() {
  return (
    <Suspense fallback={<UiSwitch v1={<GalleryV1Loading />} v2={<GalleryV2Loading />} />}>
      <UiSwitch v1={<GalleryV1 />} v2={<GalleryV2 />} />
    </Suspense>
  )
}
