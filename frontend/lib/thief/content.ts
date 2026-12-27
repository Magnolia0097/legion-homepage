// 도둑잡기의 이름, 설명, 대사. 규칙은 rules.ts에 있다.
import type { Animal, Face, Happening, Item, Mode, Temper } from './types.ts'

/** 카드 번호 순서대로. 0번은 빵도둑 */
export const BREADS = [
  '빵도둑',
  '식빵', '튀김소보로', '단팥빵', '크림빵', '크루아상',
  '바게트', '도넛', '꽈배기', '프레첼', '베이글',
  '머핀', '마카롱', '쿠키', '딸기케이크', '롤케이크',
  '에그타르트', '붕어빵', '와플', '부추빵', '푸딩',
] as const

export const MODES: Record<Mode, { name: string; text: string }> = {
  party: { name: '대소동', text: '신고, 아이템, 깜짝 사건까지 모두 나와요.' },
  classic: { name: '클래식', text: '뽑기와 표정 싸움에만 집중해요.' },
}

/** AI로 나올 때의 이름과 성격까지 정해져 있다. 여러 판을 하다 보면 누가 어떤 성격인지 외우게 된다. */
export const ANIMALS: Record<Animal, { name: string; bot: string; temper: Temper }> = {
  rabbit: { name: '토끼', bot: '모찌', temper: 'honest' },
  fox: { name: '여우', bot: '시나몬', temper: 'bluffer' },
  bear: { name: '곰', bot: '앙꼬', temper: 'nervous' },
  cat: { name: '고양이', bot: '흑임자', temper: 'sly' },
  dog: { name: '강아지', bot: '보리', temper: 'honest' },
  panda: { name: '판다', bot: '인절미', temper: 'sly' },
  penguin: { name: '펭귄', bot: '소금', temper: 'poker' },
  frog: { name: '개구리', bot: '말차', temper: 'prankster' },
  pig: { name: '돼지', bot: '딸기', temper: 'nervous' },
  koala: { name: '코알라', bot: '호두', temper: 'poker' },
  hamster: { name: '햄스터', bot: '땅콩', temper: 'bluffer' },
  duck: { name: '오리', bot: '유자', temper: 'prankster' },
}
export const ANIMAL_IDS = Object.keys(ANIMALS) as Animal[]

export const TEMPERS: Record<Temper, { name: string; tell: string; fool: string }> = {
  honest: {
    name: '순둥이',
    tell: '얼굴에 다 쓰여 있어요. 빵도둑을 짚으면 활짝 웃어요.',
    fool: '남의 표정도 그대로 믿어요.',
  },
  bluffer: {
    name: '허풍쟁이',
    tell: '표정을 거꾸로 지어요. 웃으면 안전한 카드예요.',
    fool: '남의 표정도 거꾸로 읽어요.',
  },
  poker: {
    name: '포커페이스',
    tell: '무슨 일이 있어도 표정이 없어요.',
    fool: '남의 표정에 흔들리지 않아요.',
  },
  prankster: {
    name: '장난꾸러기',
    tell: '아무 표정이나 지어요. 믿을 게 못 돼요.',
    fool: '그때그때 기분대로 골라요.',
  },
  nervous: {
    name: '겁쟁이',
    tell: '빵도둑을 쥐고 있으면 어느 카드를 짚든 떨어요.',
    fool: '남의 표정도 그대로 믿어요.',
  },
  sly: {
    name: '능구렁이',
    tell: '한 턴에 처음 한 번만 진심이고, 그다음부터는 거꾸로예요.',
    fool: '남의 표정도 거꾸로 읽어요.',
  },
}

export const ITEMS: Record<Item, { name: string; text: string }> = {
  peek: { name: '돋보기', text: '상대 카드 한 장을 몰래 들여다봐요.' },
  tongs: { name: '빵집게', text: '이번 턴에 뽑을 상대를 내가 골라요.' },
  tray: { name: '시식 쟁반', text: '카드 두 장만 내놓아요. 다음 사람은 그 둘 중에서 뽑아야 해요.' },
  closed: { name: '휴무 팻말', text: '이번 턴에는 뽑지 않고 넘어가요.' },
  backdoor: { name: '뒷문', text: '도는 방향을 거꾸로 바꿔요. 뽑을 상대도 바뀌어요.' },
  gift: { name: '선물 상자', text: '내 카드 한 장을 골라 상대의 아무 카드와 맞바꿔요.' },
  cctv: { name: 'CCTV', text: '한 사람을 골라 빵도둑을 쥐고 있는지 나만 확인해요.' },
}
export const ITEM_IDS = Object.keys(ITEMS) as Item[]

export const HAPPENINGS: Record<Happening, { name: string; text: string }> = {
  tip: { name: '제보 전화', text: '빵도둑은 이 중에 있어요!' },
  pass: { name: '빵 돌리기', text: '모두 카드 한 장을 다음 사람에게 넘겨요!' },
  sale: { name: '마감 세일', text: '빵 한 쌍이 다 팔려 나갔어요.' },
  treat: { name: '시식회', text: '모두 아이템을 하나씩 받아요!' },
  reverse: { name: '회전문', text: '도는 방향이 거꾸로 바뀌었어요.' },
}

export const FACES: Record<Face, string> = {
  calm: '무표정',
  smile: '방긋',
  smirk: '씨익',
  nervous: '초조',
  shock: '깜짝',
  cry: '울상',
  angry: '버럭',
}
/** 고를 수 있는 표정. 무표정은 가만히 있으면 저절로 돌아온다. */
export const FACE_BUTTONS: Face[] = ['smile', 'smirk', 'nervous', 'shock', 'cry', 'angry']

/** 사람이 고르는 한마디. 자유 입력을 받지 않으므로 거친 말이 오갈 일이 없다. */
export const LINES = [
  '이거 어때요?', '그건 안 돼요!', '수상한데요…', '저 아니에요!',
  '빨리 골라요~', 'ㅋㅋㅋㅋㅋ', '으악!', '빵 맛있겠다…',
] as const

export type Moment =
  | 'think' | 'doubt' | 'take' | 'pair' | 'keep' | 'gotThief' | 'lostThief' | 'escape' | 'accused' | 'watched'

/** AI의 대사. 빵도둑을 쥐었을 때의 말투가 성격마다 달라서, 잘 들으면 단서가 된다. */
export const BOT_LINES: Record<Temper, Record<Moment, readonly string[]>> = {
  honest: {
    think: ['음… 어느 걸로 하지?', '이쪽이 좋아 보여요'],
    doubt: ['어? 왜 웃으세요?', '그건 안 뽑을래요…'],
    take: ['좋아, 이걸로!', '이거 주세요!'],
    pair: ['짝 맞았다!', '와, 신난다!'],
    keep: ['아쉽다…', '짝이 없네요'],
    gotThief: ['앗…!', '어, 어떡하지…'],
    lostThief: ['휴, 살았다!', '헤헤, 고마워요!'],
    escape: ['먼저 갈게요!', '다들 힘내세요!'],
    accused: ['저, 저요?!'],
    watched: ['거기는…', '두근두근…'],
  },
  bluffer: {
    think: ['내 눈은 못 속이지', '훗, 다 보여'],
    doubt: ['안 속아!', '연기 티 난다~'],
    take: ['걸려들었어', '바로 이거지'],
    pair: ['봤지? 실력이야', '계획대로야'],
    keep: ['일부러 뽑은 거야', '흥, 필요했어'],
    gotThief: ['오예, 최고의 빵이다!', '이걸 기다렸어'],
    lostThief: ['아… 내 소중한 빵이…', '그거 아끼던 건데'],
    escape: ['난 이만 퇴근!', '너무 쉬웠어'],
    accused: ['하! 증거 있어?'],
    watched: ['그거 진짜 맛있는데~', '뽑아 봐, 뽑아 봐'],
  },
  poker: {
    think: ['…', '계산 중'],
    doubt: ['다시', '…'],
    take: ['이것', '결정'],
    pair: ['한 쌍', '…좋다'],
    keep: ['…', '그렇군'],
    gotThief: ['…', '그렇군'],
    lostThief: ['…', '그렇군'],
    escape: ['퇴근', '수고'],
    accused: ['…아니다'],
    watched: ['…', '골라라'],
  },
  prankster: {
    think: ['어느 것을 고를까요~', '알아맞혀 보세요~'],
    doubt: ['바꿀래!', '역시 이거 말고!'],
    take: ['에라 모르겠다!', '찍기의 신!'],
    pair: ['빵야!', '대박 ㅋㅋㅋ'],
    keep: ['꽝이네 ㅋㅋ', '다음 기회에~'],
    gotThief: ['꽝이네 ㅋㅋ', '빵야!'],
    lostThief: ['으앙 ㅋㅋ', '메롱~'],
    escape: ['바이바이~!', '나 간다 ㅋㅋㅋ'],
    accused: ['들켰나? 아닐걸? ㅋㅋ'],
    watched: ['그거 폭탄이야 ㅋㅋ', '간지러워!'],
  },
  nervous: {
    think: ['제발 제발…', '무서워…'],
    doubt: ['느낌이 안 좋아…', '다, 다른 걸로…'],
    take: ['눈 딱 감고…!', '에잇!'],
    pair: ['다행이다…', '살았다!'],
    keep: ['으…', '이게 아닌데…'],
    gotThief: ['히익!', '으아아…'],
    lostThief: ['하아… 살았다', '이제 발 뻗고 자겠다'],
    escape: ['드디어 탈출이다…!', '집에 갈래요!'],
    accused: ['히익! 저 아니에요!'],
    watched: ['빠, 빨리 골라…', '심장 떨려…'],
  },
  sly: {
    think: ['어디 보자…', '천천히 하자고'],
    doubt: ['호오, 그렇단 말이지', '수가 보이는군'],
    take: ['잘 먹겠습니다', '이게 정답이지'],
    pair: ['후후', '좋은 거래였어'],
    keep: ['뭐, 나쁘지 않아', '후후…'],
    gotThief: ['후후…', '뭐, 나쁘지 않아'],
    lostThief: ['잘 가렴~', '후후, 맛있게 먹어'],
    escape: ['그럼 이만', '재미있었어'],
    accused: ['나를 의심하다니, 귀여운걸'],
    watched: ['정말 그걸로 하게?', '후후, 글쎄…'],
  },
}
