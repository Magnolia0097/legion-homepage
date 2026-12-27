// 도둑잡기에서 서버(workers)와 화면(frontend)이 함께 쓰는 타입

export type SeatId = string

/** 카드 한 장. 0은 빵도둑, 나머지는 빵의 번호다. 같은 빵이 두 장씩 있고, 한 손에 모이면 바로 사라진다. */
export type Card = number
export const THIEF: Card = 0

/** classic: 뽑기와 표정 싸움만. party: 신고, 아이템, 사건까지. */
export type Mode = 'classic' | 'party'

export type Animal =
  | 'rabbit' | 'fox' | 'bear' | 'cat' | 'dog' | 'panda'
  | 'penguin' | 'frog' | 'pig' | 'koala' | 'hamster' | 'duck'

export type Face = 'calm' | 'smile' | 'smirk' | 'nervous' | 'shock' | 'cry' | 'angry'

/** AI의 성격. 표정에 속마음이 드러나는 방식과, 남의 표정을 믿는 정도가 다르다. */
export type Temper = 'honest' | 'bluffer' | 'poker' | 'prankster' | 'nervous' | 'sly'

export type Item = 'peek' | 'tongs' | 'tray' | 'closed' | 'backdoor' | 'gift' | 'cctv'

export type Happening = 'tip' | 'pass' | 'sale' | 'treat' | 'reverse'

/**
 * deal: 카드를 나누는 중 / pick: 고르는 중 / peel: 뽑은 카드를 아직 뒤집지 않음
 * show: 결과나 사건을 보여 주는 중 / over: 끝
 */
export type Step = 'deal' | 'pick' | 'peel' | 'show' | 'over'

export interface Tally {
  pairs: number
  /** 남이 내 손에서 빵도둑을 가져간 횟수 */
  passes: number
  /** 신고로 빵도둑을 잡은 횟수 */
  caught: number
}

export interface Player {
  id: SeatId
  name: string
  animal: Animal
  temper: Temper
  bot: boolean
  /** 사람이 자리를 비웠다. 돌아올 때까지 AI가 대신 둔다. */
  away: boolean
  /** 연달아 시간을 넘긴 횟수 */
  missed: number
  /** 놓인 순서 그대로 남에게 보인다(뒷면으로). 그래서 순서도 심리전에 쓰인다. */
  hand: Card[]
  items: Item[]
  /** 탈출한 순서. 0이면 아직 게임 중 */
  place: number
  face: Face
  faceAt: number
  chatAt: number
  /** 살짝 올려 둔 카드 */
  bait: Card | null
  /** 시식 쟁반에 내놓은 카드. 다음 사람은 이 안에서만 고른다. */
  tray: Card[] | null
  /** 신고에 걸려 빵도둑 카드가 모두에게 보인다. 카드가 남에게 넘어가면 풀린다. */
  wanted: boolean
  /** 빵도둑을 한 번이라도 쥐었다. 누구에게 갔는지 아는 사람이므로 신고할 수 없다. */
  touched: boolean
  reported: boolean
  /** CCTV로 알아낸 것 */
  intel: { who: SeatId; hit: boolean; turn: number } | null
  /** 탈출한 뒤에 건 예측 */
  bet: SeatId | null
  tally: Tally
}

export type TrailWay = 'deal' | 'draw' | 'gift' | 'pass'

/** 빵도둑이 거쳐 간 길. 끝날 때까지 아무에게도 보여 주지 않는다. */
export interface TrailStop { who: SeatId; turn: number; how: TrailWay }

/**
 * 게임에서 일어난 일. 화면은 이것을 차례로 받아 움직임과 소리를 낸다.
 * see가 있으면 비밀(secret)은 거기 적힌 자리에만 보낸다.
 */
export type GameEvent = { n: number; at: number; see?: SeatId[] } & (
  | { t: 'deal'; pairs: Record<SeatId, Card[]> }
  | { t: 'turn'; by: SeatId; from: SeatId }
  | { t: 'draw'; by: SeatId; from: SeatId; index: number; secret?: Card }
  /** gift: 황금 빵이라 아이템을 받았다. 무엇인지는 받은 사람만 안다. */
  | { t: 'pair'; by: SeatId; card: Card; gift: boolean; secret?: Item }
  | { t: 'keep'; by: SeatId; from: SeatId; secret?: Card }
  | { t: 'escape'; who: SeatId; place: number }
  | { t: 'say'; who: SeatId; text: string }
  | { t: 'toss'; by: SeatId; to: SeatId }
  | { t: 'item'; by: SeatId; item: Item; to?: SeatId; index?: number; secret?: { card?: Card; got?: Card; hit?: boolean } }
  | { t: 'report'; by: SeatId; who: SeatId; hit: boolean; card?: Card; twin?: SeatId; secret?: Card }
  | { t: 'happening'; kind: Happening; who?: SeatId[] }
  | { t: 'closing' }
  /** 빵 한 쌍이 손님에게 팔려 나갔다. who는 그 빵을 쥐고 있던 두 사람 */
  | { t: 'sold'; card: Card; who: SeatId[] }
  | { t: 'duel'; who: SeatId[] }
  | { t: 'away' | 'back'; who: SeatId }
  | { t: 'takeover'; who: SeatId; name: string }
  | { t: 'over'; thief: SeatId }
)

type WithoutStamp<T> = T extends unknown ? Omit<T, 'n' | 'at'> : never
export type NewEvent = WithoutStamp<GameEvent>

export interface Game {
  mode: Mode
  /** 사람이 둘 이상이면 시간 제한이 있다 */
  timed: boolean
  /** 앉은 순서 */
  players: Player[]
  /** 짝을 맞추면 아이템을 주는 빵 */
  gold: Card[]
  dir: 1 | -1
  turn: number
  picker: SeatId
  target: SeatId
  step: Step
  /** 이 시각이 되면 tick()이 다음으로 넘긴다. 0이면 사람을 기다린다. */
  due: number
  /** show가 끝난 뒤 할 일. pick: 하던 턴을 마저 한다. next: 턴을 끝낸다. turn: 사건까지 봤으니 바로 다음 사람 차례다. */
  after: 'pick' | 'next' | 'turn'
  /** 마감 시간이다. 턴이 끝날 때마다 빵이 한 쌍씩 팔려 나간다. */
  closing: boolean
  /** 둘만 남은 최후의 대결 */
  duel: boolean
  aim: Card | null
  aimAt: number
  /** 이번 턴에 떠본 카드와 그때 본 표정. 단서가 되는 표정이 (아직) 없으면 null */
  probes: { card: Card; face: Face | null }[]
  /** 이번 턴에 돋보기로 본 카드 */
  peeked: Card[]
  itemUsed: boolean
  /** 이번 턴에 AI가 신고와 아이템을 쓸지 이미 정했다 */
  botReady: boolean
  /** 뽑았지만 아직 뒤집지 않은 카드 */
  held: { card: Card; from: SeatId } | null
  tip: { who: SeatId[]; turn: number } | null
  /** 다음 사건까지 남은 턴 */
  oven: number
  /** 지금까지 버린 빵 (최근 것이 뒤) */
  pile: Card[]
  trail: TrailStop[]
  seq: number
  log: GameEvent[]
}

export type Action =
  | { type: 'aim'; index: number }
  | { type: 'draw'; index: number }
  | { type: 'flip' }
  | { type: 'face'; face: Face }
  | { type: 'say'; line: number }
  | { type: 'toss'; to: SeatId }
  | { type: 'bait'; card: Card | null }
  | { type: 'arrange'; hand: Card[] }
  | { type: 'item'; item: Item; to?: SeatId; index?: number; card?: Card; cards?: Card[] }
  | { type: 'report'; who: SeatId }
  | { type: 'bet'; who: SeatId }
  | { type: 'back' }
  | { type: 'skip' }

// ─── 화면에 보내는 모양. 그 자리에서 알아도 되는 것만 담는다. ───

export interface PlayerView {
  id: SeatId
  name: string
  animal: Animal
  /** AI일 때만. 사람의 성격은 알 수 없다. */
  temper: Temper | null
  bot: boolean
  away: boolean
  count: number
  items: number
  place: number
  face: Face
  faceAt: number
  bait: number | null
  tray: number[] | null
  /** 수배 중일 때 빵도둑 카드의 자리 */
  wanted: number | null
  reported: boolean
}

export interface ResultRow {
  id: SeatId
  place: number
  points: number
  thief: boolean
  betHit: boolean
  tally: Tally
}

export interface GameView {
  mode: Mode
  timed: boolean
  players: PlayerView[]
  gold: Card[]
  dir: 1 | -1
  turn: number
  picker: SeatId
  target: SeatId
  step: Step
  due: number
  closing: boolean
  /** 마감까지 남은 턴 */
  closingIn: number
  duel: boolean
  aim: number | null
  probesLeft: number
  /** 내가 이번 턴에 카드를 짚어 본 표정: [자리, 표정] */
  faces: [number, Face][]
  /** 내가 돋보기로 본 카드: [자리, 카드] */
  peeked: [number, Card][]
  held: { from: SeatId; card: Card | null } | null
  tip: { who: SeatId[]; turn: number } | null
  oven: number
  pile: Card[]
  log: GameEvent[]
  me: {
    hand: Card[]
    items: Item[]
    bait: Card | null
    tray: Card[] | null
    itemUsed: boolean
    /** 신고할 수 없는 까닭. 할 수 있으면 null */
    reportBlock: string | null
    intel: Player['intel']
    bet: SeatId | null
  } | null
  /** 빵도둑이 있는 자리. 예측을 건 탈출자와 끝난 뒤에만 보인다. */
  thiefAt: SeatId | null
  result: { rows: ResultRow[]; trail: TrailStop[] } | null
}
