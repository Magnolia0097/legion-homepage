export default function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="v2-state" role="alert">
      <p>{what} 불러오지 못했어요.</p>
      <button type="button" className="v2-outline" onClick={onRetry}>다시 시도</button>
    </div>
  )
}
