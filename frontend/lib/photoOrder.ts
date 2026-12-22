import type { Photo } from '@/types'

/** 최근에 올린 사진부터 */
export function newestFirst(photos: Photo[]): Photo[] {
  return [...photos].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
}
