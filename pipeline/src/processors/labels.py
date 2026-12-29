"""분류 라벨의 공통 규칙 — 기준 버전 표시와 이슈 이름(topic) 거르기.

분류기(라벨을 만든다), db(재분류 대상을 찾는다), 집계(이슈 순위를 센다)가 같이 쓴다.
"""

from __future__ import annotations

# 분류 기준(프롬프트의 판정 규칙)을 바꿀 때마다 1씩 올린다.
# 라벨에 "모델@v4"처럼 남아, 옛 기준으로 매긴 글이 재분류 대기열에 자동으로 들어간다.
#   v1 글쓴이가 드러낸 감정이면 무엇이든 긍정·부정 (버전 표시 없음)
#   v2 게임 자체에 대한 평가만 긍정·부정, 게임과 무관한 글은 중립 (2026-12)
#   v3 게임 용어가 섞인 유저 험담과 대상을 알 수 없는 글도 중립, 이슈 이름은 의견이 있는 글에만 (2026-12)
#   v4 바꿔 달라는 요구와 "예전이 나았다"도 부정, "패치 방향"에 몰리던 이슈 이름을 나눔 (2026-12)
CRITERIA_VERSION = 4

# 키워드·물음표 규칙으로 매긴 임시 라벨 — 언제나 LLM 재분류 대상
RULE_BASED_MODELS = ("local-keyword", "question-filter", "question-filter-v2")

# 지금까지 분류에 쓴 LLM 이름. 새 모델을 쓰면 여기에도 추가해야 다음 기준 변경 때 재분류된다.
LLM_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash",
)


def current_label(model: str) -> str:
    """지금 기준으로 분류했다는 표시를 붙인 이름 (classified_by_model에 저장)."""
    return f"{model}@v{CRITERIA_VERSION}"


def outdated_labels() -> list[str]:
    """지금 기준이 아닌 라벨 이름 전부.

    LIKE 패턴 대신 이름을 다 적어 주는 이유: 재분류가 끝난 뒤에는 남은 글이 0건인데,
    패턴 검색은 그때마다 표 전체를 읽고 이름 목록은 인덱스로 바로 끝난다.
    """
    old = [f"{m}@v{v}" for v in range(2, CRITERIA_VERSION) for m in LLM_MODELS]
    return [*RULE_BASED_MODELS, *LLM_MODELS, *old]


# 제목에 나온 이름 → 콘텐츠 종류. 새 던전이 나오면 여기에 더한다(빠뜨리면 모델이 고른 이름이 그대로 쓰인다).
_CONTENT_WORDS = {
    "원정": ("원정", "아르카니스", "우루구구", "1인던전", "1인 던전"),
    "초월": ("초월", "에라쿠스", "노이란"),
    "성역": ("성역", "루드라", "루챌", "루첼", "무스펠", "비탄"),
    "시련": ("시련", "불신"),
    "악몽": ("악몽",),
    "아웃랜드": ("아웃랜드",),
    "어비스": ("어비스", "아티쟁"),
    "시공": ("시공",),
    "전장": ("전장",),
}
_CONTENT_NAMES = frozenset({"콘텐츠", *(w for words in _CONTENT_WORDS.values() for w in words)})
_CONTENT_ISSUES = ("난이도", "보상", "완성도", "개편", "버그")

# 뜻이 넓은 "패치 방향"이 붙었어도 제목에 이 말이 있으면 더 분명한 이름을 쓴다.
_CLEARER_NAMES = (
    ("콜라보", "콜라보 이벤트"), ("밸패", "직업 간 밸런스"), ("외형", "장비 외형"),
    ("전후피", "전후방 피해"), ("전후방", "전후방 피해"),
)


def match_topic_to_title(topic: str, title: str) -> str:
    """모델이 고른 이슈 이름을 제목에 적힌 말에 맞춘다.

    모델은 던전의 종류를 자주 헷갈리고(아르카니스 이야기에 "초월 난이도"), 마땅한 이름이 안 떠오르면
    "패치 방향"이나 "콘텐츠 개편"으로 뭉뚱그린다. 제목에 콘텐츠가 여러 종류 나오면 모델의 답을 그대로 둔다.
    """
    kinds = [kind for kind, words in _CONTENT_WORDS.items() if any(w in title for w in words)]
    only = kinds[0] if len(kinds) == 1 else None
    if topic == "패치 방향":
        for word, name in _CLEARER_NAMES:
            if word in title:
                return name
        return f"{only} 개편" if only else topic
    name, _, issue = topic.partition(" ")
    if only and name in _CONTENT_NAMES and issue in _CONTENT_ISSUES:
        return f"{only} {issue}"
    return topic


# 무슨 일이 있는지 알려 주지 않는 이름. 여러 글이 한데 묶여 늘 '주요 이슈' 1위를 차지했다.
_GENERIC_WORDS = ("커뮤니티", "유저 성향", "유저성향", "기타", "잡담", "질문", "문의", "공략", "팁", "자랑")
_GENERIC_NAMES = frozenset({
    "클래스밸런스", "버그오류", "콘텐츠", "이벤트과금",  # 카테고리 이름 그대로
    "게임", "유저", "정보", "일상", "인벤", "던전 레이드 정보", "직업 선택",
    *(f"콘텐츠 {issue}" for issue in _CONTENT_ISSUES),  # 어느 콘텐츠인지 모르는 이름
})


def is_generic_topic(name: str) -> bool:
    """이슈 이름으로 쓸 수 없는 뭉뚱그린 이름인지."""
    return name in _GENERIC_NAMES or any(w in name for w in _GENERIC_WORDS)
