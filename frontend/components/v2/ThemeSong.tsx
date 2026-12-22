'use client'

import { useEffect, useRef, useState } from 'react'
import { getImageUrl } from '@/lib/api'
import type { Photo } from '@/types'

const DEFAULT_SONG = '/hero-music2.mp3'

/** 이달의 모델 테마곡 버튼. 곡이 크기 때문에(약 6MB) 누르기 전에는 내려받지 않는다. */
export default function ThemeSong({ photo }: { photo: Photo }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => () => { audio.current?.pause() }, [])

  function toggle() {
    if (playing) {
      audio.current?.pause()
      setPlaying(false)
      return
    }
    if (!audio.current) {
      audio.current = new Audio(photo.music_key ? getImageUrl(photo.music_key) : DEFAULT_SONG)
      audio.current.loop = true
    }
    setPlaying(true)
    audio.current.play().catch(() => setPlaying(false))
  }

  return (
    <button type="button" className="v2-song" onClick={toggle}>
      <svg aria-hidden="true" width="12" height="14" viewBox="0 0 12 14">
        <path d={playing ? 'M0 0H4V14H0ZM8 0H12V14H8Z' : 'M0 0L12 7L0 14Z'} fill="currentColor" />
      </svg>
      <span>{playing ? '테마곡 멈추기' : '테마곡 듣기'}</span>
    </button>
  )
}
