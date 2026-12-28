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


# 무슨 일이 있는지 알려 주지 않는 이름. 여러 글이 한데 묶여 늘 '주요 이슈' 1위를 차지했다.
_GENERIC_WORDS = ("커뮤니티", "유저 성향", "유저성향", "기타", "잡담", "질문", "문의", "공략", "팁", "자랑")
_GENERIC_NAMES = frozenset({
    "클래스밸런스", "버그오류", "콘텐츠", "이벤트과금",  # 카테고리 이름 그대로
    "게임", "유저", "정보", "일상", "인벤", "던전 레이드 정보", "직업 선택",
})


def is_generic_topic(name: str) -> bool:
    """이슈 이름으로 쓸 수 없는 뭉뚱그린 이름인지."""
    return name in _GENERIC_NAMES or any(w in name for w in _GENERIC_WORDS)
