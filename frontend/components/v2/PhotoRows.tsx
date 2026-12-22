'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useState } from 'react'
import ThemeSong from '@/components/v2/ThemeSong'
import { getImageUrl } from '@/lib/api'
import { usePhotoRatios } from '@/lib/photoRatio'
import { useMediaQuery } from '@/lib/useMediaQuery'
import type { Photo } from '@/types'

const PhotoViewer = dynamic(() => import('@/components/PhotoViewer'), { ssr: false })

const WIDE = 16 / 9
// 아주 길쭉한 화면 캡처는 목록에서만 잘라 보여 준다. 누르면 원본 비율로 열린다.
const clampRatio = (ratio: number) => Math.min(Math.max(ratio, 0.75), 2.2)
// 너비를 비율대로 나눈다. flex-grow의 합이 1보다 작으면 줄이 다 차지 않으므로 넉넉히 10을 곱한다.
const share = (ratio: number) => ({ flex: `${ratio * 10} 1 0` })

interface Props {
  /** 보여 줄 순서대로 정렬된 사진 */
  photos: Photo[]
  /** PC에서 한 줄에 놓을 장수. 줄이 더 많으면 마지막 값을 되풀이한다. */
  pattern: number[]
  /** 이달의 모델을 맨 앞에 크게 놓는다 */
  lead?: boolean
  /** 사진을 눌러 크게 볼 때 이전/다음으로 넘겨 볼 전체 목록 */
  album?: Photo[]
}

/** 사진을 제 비율대로, 한 줄의 높이가 같도록 늘어놓는다 */
export default function PhotoRows({ photos, pattern, lead = false, album = photos }: Props) {
  const ratios = usePhotoRatios(photos.map((photo) => photo.file_key))
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  if (!ratios) return <div className="v2-skeleton v2-photos-loading" aria-busy="true" />

  const ratioOf = (photo: Photo) => clampRatio(ratios[photo.file_key])
  const card = (photo: Photo, ratio: number, grow = true) => (
    <figure key={photo.id} className="v2-photo" style={grow ? share(ratio) : undefined}>
      <button type="button" style={{ aspectRatio: ratio }} onClick={() => setOpenIndex(album.indexOf(photo))}>
        <Image src={getImageUrl(photo.file_key)} alt={photo.description || '레기온 사진'} fill />
      </button>
      <figcaption>
        <strong>{photo.description || '제목 없는 사진'}</strong>
        <span>{photo.uploader}</span>
        {lead && photo.is_featured === 1 && <ThemeSong photo={photo} />}
      </figcaption>
    </figure>
  )

  let rest = photos
  let leadBlock: React.ReactNode = null
  const model = lead ? photos.find((photo) => photo.is_featured === 1) : undefined
  if (model) {
    rest = photos.filter((photo) => photo !== model)
    const side = rest.filter((photo) => ratioOf(photo) >= 1.4).slice(0, 2)
    if (isDesktop && side.length === 2) {
      rest = rest.filter((photo) => !side.includes(photo))
      leadBlock = (
        <div className="v2-lead">
          {card(model, ratioOf(model), false)}
          <div>{side.map((photo) => card(photo, WIDE, false))}</div>
        </div>
      )
    } else {
      leadBlock = (
        <div className="v2-row">
          {card(model, ratioOf(model))}
          {isDesktop && <span aria-hidden="true" style={share(1)} />}
        </div>
      )
    }
  }

  const rows = isDesktop ? desktopRows(rest, pattern) : mobileRows(rest, ratioOf)

  return (
    <div className="v2-photos">
      {leadBlock}
      {rows.map(({ photos: row, slots }) => {
        // 사진이 모자라거나 세로 사진뿐인 줄은 빈칸을 두어 사진이 지나치게 커지지 않게 한다
        const width = row.reduce((sum, photo) => sum + ratioOf(photo), 0)
        const blank = isDesktop ? Math.max((slots - row.length) * WIDE, 2 - width) : 0
        return (
          <div key={row[0].id} className="v2-row">
            {row.map((photo) => card(photo, ratioOf(photo)))}
            {blank > 0 && <span aria-hidden="true" style={share(blank)} />}
          </div>
        )
      })}
      {openIndex !== null && (
        <PhotoViewer
          photos={album}
          initialIndex={openIndex}
          initialShowComments={false}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </div>
  )
}

interface Row {
  photos: Photo[]
  slots: number
}

function desktopRows(photos: Photo[], pattern: number[]): Row[] {
  const rows: Row[] = []
  for (let i = 0; i < photos.length;) {
    const slots = pattern[Math.min(rows.length, pattern.length - 1)]
    rows.push({ photos: photos.slice(i, i + slots), slots })
    i += slots
  }
  return rows
}

/** 가로로 넓은 사진은 한 줄에 하나, 좁은 사진은 둘씩 짝지어 놓는다 */
function mobileRows(photos: Photo[], ratioOf: (photo: Photo) => number): Row[] {
  const rows: Row[] = []
  let waiting: Photo | null = null
  for (const photo of photos) {
    if (ratioOf(photo) >= 1.3) {
      rows.push({ photos: [photo], slots: 1 })
    } else if (waiting) {
      rows.push({ photos: [waiting, photo], slots: 2 })
      waiting = null
    } else {
      waiting = photo
    }
  }
  if (waiting) rows.push({ photos: [waiting], slots: 1 })
  return rows
}
