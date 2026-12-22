/**
 * 게임은 플레이어를 로그인 이메일로 구분하는데, 방 조회는 로그인하지 않아도 할 수 있다.
 * 그래서 응답에는 이메일 대신 그 방 안에서만 통하는 번호(p1, p2, …)를 내보낸다.
 * AI 번호(ai_…)는 이메일이 아니고 'AI 제거' 요청에 쓰이므로 그대로 둔다.
 */
export function publicPlayerIds(players: { player_id: string; is_ai: number }[]): (playerId: string) => string {
  const ids = new Map(players.map((p, i) => [p.player_id, p.is_ai ? p.player_id : `p${i + 1}`]))
  return (playerId) => ids.get(playerId) ?? 'unknown'
}
