"""Gemini Flash Tier-2 감성/카테고리 분류기.

is_spam() 통과 후 LLM 분류가 필요한 게시글에 적용.
API 오류·파싱 실패 시 None 반환 — 파이프라인 전체를 멈추지 않음.
"""

from __future__ import annotations

import json
import logging
import time
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timezone

import httpx
from google import genai
from google.genai import types

from ..config import get_settings
from ..db import get_supabase
from ..retry import call_with_retry
from .labels import current_label, is_generic_topic, match_topic_to_title

logger = logging.getLogger(__name__)

VALID_SENTIMENTS: frozenset[str] = frozenset({"positive", "negative", "neutral"})
VALID_CATEGORIES: list[str] = [
    "클래스밸런스", "버그오류", "콘텐츠", "이벤트과금", "커뮤니티", "기타",
]
# 글의 대상. 게임과 그 운영에 대한 평가만 여론으로 센다 — 나머지는 감정이 아무리 세도 중립이다.
COUNTED_TARGETS: tuple[str, ...] = ("게임", "운영")
VALID_TARGETS: list[str] = [*COUNTED_TARGETS, "유저", "기타", "불명"]


class LLMUnavailable(Exception):
    """이번 실행에서는 LLM을 더 쓸 수 없음 (인증 실패·모든 모델 쿼터 소진 등)."""


class QuotaExhausted(LLMUnavailable):
    """Gemini API 일일/분당 쿼터 소진 — 해당 배치 분류를 즉시 중단해야 함."""


# ── 호출 지표 (실행 요약·pipeline_runs·평가 리포트용) ─────────────────────────

@dataclass
class LLMStats:
    """실행 1회의 Gemini 호출 지표. 분류 동작에는 영향을 주지 않는 관측 전용."""

    requests: int = 0            # 실제 HTTP 요청 수 (재시도·폴백 모델 포함)
    retries: int = 0             # 일시적 오류로 같은 모델 재시도한 횟수
    ok: int = 0                  # 응답 JSON 파싱까지 성공
    latency_ms_total: float = 0  # 성공 요청의 지연 합계
    errors: Counter = field(default_factory=Counter)     # auth / quota / not_found / transient / parse / other
    fallbacks: Counter = field(default_factory=Counter)  # invalid_sentiment / category_filtered

    @property
    def error_total(self) -> int:
        return sum(self.errors.values())

    @property
    def avg_latency_ms(self) -> float | None:
        return self.latency_ms_total / self.ok if self.ok else None


llm_stats = LLMStats()


def reset_llm_stats() -> None:
    """실행 시작 시 호출 — 다른 모듈이 가진 참조가 유지되도록 제자리 초기화."""
    llm_stats.__init__()


_TRANSIENT_CODES = {408, 500, 502, 503, 504}


def _error_kind(exc: BaseException) -> str:
    """Gemini 호출 예외 분류. 404·429 판정은 기존 문자열 기준을 그대로 유지한다."""
    text = str(exc)
    code = getattr(exc, "code", None)
    if "404" in text or "NOT_FOUND" in text:
        return "not_found"
    if "429" in text or "RESOURCE_EXHAUSTED" in text:
        return "quota"
    if code in (401, 403) or "PERMISSION_DENIED" in text or "UNAUTHENTICATED" in text:
        return "auth"  # 예: 'Your API key was reported as leaked' (2026-07~)
    if (code in _TRANSIENT_CODES or isinstance(exc, (httpx.TimeoutException, httpx.TransportError))
            or "UNAVAILABLE" in text or "DEADLINE_EXCEEDED" in text):
        return "transient"
    return "other"


# 분류 모델 폴백 체인 — 앞에서부터 시도, 404(퇴역)·429(쿼터소진)면 다음 모델로.
# 무료 한도가 큰 모델을 앞에 배치. 한도는 모델별·프로젝트별로 따로 잡힌다.
# 2026-11 AI Studio 표기 (무료 등급): 3.5·3.1 flash-lite 15 RPM·500 RPD, 2.5 flash-lite 10 RPM·20 RPD.
_FALLBACK_MODELS: list[str] = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-2.5-flash-lite",
]

# 이번 실행에서 404/쿼터소진으로 사용 불가 판정된 모델 (호출 낭비 방지)
_dead_models: set[str] = set()


def _model_chain() -> list[str]:
    """설정 모델을 맨 앞에 두고 폴백 모델을 이어붙인 시도 순서 (dead 제외)."""
    settings = get_settings()
    chain: list[str] = [settings.gemini_model]
    for m in _FALLBACK_MODELS:
        if m not in chain:
            chain.append(m)
    return [m for m in chain if m not in _dead_models]


# ── 분류 기준 (단건·묶음 프롬프트 공통) ───────────────────────────────────────
# 예전 기준은 "글쓴이가 드러낸 감정"이었다. 그러면 먹튀 신고·유저 뒷담·퇴근 인사가 부정·긍정에 섞이고,
# 게임 문제를 담담하게 정리한 글은 중립으로 빠진다. 지금은 "게임 자체에 대한 평가"만 센다.
# 모델은 게임 용어가 보이면 사람을 욕하는 글도 게임 비판으로 읽는다. 그래서 누구·무엇을 두고 하는 말인지(about)를
# 먼저 적게 하고, 예시도 비슷한 말이 대상에 따라 갈리는 쌍으로 넣었다.
# 이 문구를 바꾸면 labels.CRITERIA_VERSION을 올리고 eval/LABELING_GUIDE.md도 같이 고칠 것.
_CRITERIA = """\
글마다 about → target → sentiment 순서로 정하세요.

## about: 글쓴이가 누구·무엇을 두고 하는 말인가 (2~10자)
- 사람이면 사람인 것이 드러나게 적으세요. 예: "공팟 파티원", "검성 유저들", "개발진"
- 게임이면 화제가 된 것을 적으세요. 예: "궁성 딜", "성역 보상", "강화 확률"
- 제목만으로 알 수 없으면 "불명". board를 보고 짐작해서 채우지 마세요

## target: about이 어디에 속하는가
- 유저: 개발진이 아닌 사람에 대한 글. 파티원, 특정 유저·길드, 어느 직업을 하는 사람들, 게시판 사람들, 스트리머.
  실력 탓, 험담, 신고, 조롱, 다른 유저에게 "징징대지 마라"·"접어라" 하는 말이 모두 여기입니다
- 운영: 개발사·개발진(엔씨, 남준)과 그들이 하는 일. 패치·업데이트 방향, 소통·라방·간담회, 과금·이벤트, 작업장 단속.
  이유 없이 개발진을 욕하기만 해도 운영입니다
- 게임: 게임 그 자체. 직업 성능·스킬, 던전·보상·난이도, 장비·강화·재화·시세, 파티 구성·매칭, 버그·서버,
  스펙·세팅·공략, 득템·클리어, 게임을 접거나 계속하는 이야기
- 기타: 아이온2와 상관없는 글. 일상·음식·인사, 다른 게임, PC·휴대폰, 게시판 딱지·도배·정지 이야기
- 불명: 누구·무엇 때문인지 알 수 없는 욕설·감탄·푸념, 말이 끊겨 뜻을 알 수 없는 글

헷갈릴 때:
- 게임 용어가 있어도 화살이 사람을 향하면 유저. 직업·딜·던전이라는 말만 보고 게임으로 정하지 마세요
- 직업이 약해서 거절당한다, 작업장을 왜 안 잡느냐처럼 원인이 게임·운영에 있으면 게임·운영
- 다른 게임과 비교해 아이온2를 탓하거나 칭찬하면 게임·운영
- 주어가 없어도 "할 게 없다", "노잼", "접는다"처럼 게임 이야기가 분명하면 게임

## sentiment: 게임·운영에 대한 평가 (말투가 아니라 내용으로 판단하세요)
- target이 유저·기타·불명이면 감정이 아무리 강해도 neutral
- negative: 게임·운영의 문제를 말하는 글. 불만·비판·실망, 버그·오류, 밸런스 문제, 너프·상향·삭제·개선 요구,
  개발진 비난, 망했다·사람이 없다·접겠다는 말
  - 담담하거나 정중한 말투, 문제점 정리·건의 형식이어도 negative
  - "~하면 안 되나", "~하는 게 맞다"처럼 게임을 바꿔 달라는 말도 negative
  - "예전이 나았다", "그때가 그립다"처럼 지금이 못하다는 말도 negative
  - 답을 몰라서가 아니라 따지려고 묻는 글도 negative (예: "이걸 패치라고 한 거임?")
  - 반어적 칭찬도 negative (예: "레전드 갓패치", "역시 게임 잘 만드네 ㅋㅋ")
- positive: 게임·운영에 대한 칭찬·재미·만족·기대, 득템·클리어·강화 성공의 기쁨, 패치 환영, 남에게 알려 주는 공략·팁
  - 공략·팁이라도 게임을 깎아내리는 말이 붙어 있으면 negative
- neutral: 문제 제기도 칭찬도 아닌 글
  - 몰라서 묻는 글. 스펙·세팅·스킬 질문, "이거 버그인가요", "이 정도면 쓸 만한가요", "더 돌릴까요", "몇 단까지 가나요"
  - 시세·일정·수치·다른 서버 소식, 단순 관찰·근황, "후기"·"결과"라고만 적어 좋았는지 알 수 없는 글
  - 다른 유저에게 한마디 던지는 조언·추측
  - 자기 실수나 사정 (바빠서·입대해서 접거나 쉰다는 글 포함)

## 판단 예시 (title → about / target / sentiment)
- "공팟 사람들 딜 수준 왜 이러냐" → 공팟 파티원 / 유저 / neutral
- "살성 딜 수준이 왜 이러냐" → 살성 딜 / 게임 / negative
- "궁성 유저들 또 징징대기 시작했네" → 궁성 유저들 / 유저 / neutral
- "궁성만 또 상향에서 빠졌네" → 궁성 상향 / 게임 / negative
- "스펙도 안 되면서 파티 신청하는 사람들" → 파티 신청자 / 유저 / neutral
- "치유성이라고 또 파티에서 거절당함" → 치유성 성능 / 게임 / negative
- "불평할 거면 그냥 접어라 좀" → 불평하는 유저 / 유저 / neutral
- "이번 달까지만 하고 접는다" → 게임 이탈 / 게임 / negative
- "하 진짜 답이 없다" → 불명 / 불명 / neutral
- "아니 이건 좀 아니지 않냐" → 불명 / 불명 / neutral
- "남준아 진짜 답이 없다" → 개발진 / 운영 / negative
- "이거 혹시 버그인가요" → 버그 여부 / 게임 / neutral
- "이 버그는 언제 고칠 건데" → 버그 방치 / 게임 / negative
- "실수로 보상 안 받고 나왔다" → 내 실수 / 게임 / neutral
- "이걸 보상이라고 주는 거임?" → 보상 / 게임 / negative
- "이 옵션이면 쓸 만한가요" → 장비 옵션 / 게임 / neutral
- "드디어 원하던 옵션 떴다" → 장비 옵션 / 게임 / positive
- "옆집 신작 영상 재밌어 보이네" → 다른 게임 / 기타 / neutral
- "옆집은 소통이라도 하는데 우린 뭐냐" → 운영 소통 / 운영 / negative
- "거래 먹튀 유저 신고합니다" → 먹튀 유저 / 유저 / neutral
- "내 게시판 딱지 언제 바뀌었지" → 게시판 딱지 / 기타 / neutral
- "퇴근하고 치킨 먹는다 ㅋㅋ" → 일상 / 기타 / neutral
- "남툴 문제점 한번 정리해 봤습니다" → 남툴 / 게임 / negative
- "살성 은신 판정 개선 건의" → 살성 은신 / 게임 / negative
- "던전 입장 횟수 하루 한 번 더 주면 안 되나" → 입장 횟수 / 게임 / negative
- "시즌 초반 파밍할 때가 그립네" → 예전 시즌 / 게임 / negative
- "작업장은 대체 언제 잡냐" → 작업장 단속 / 운영 / negative
- "접속해도 할 게 없네" → 할 거리 / 게임 / negative
- "이번 던전 재밌게 잘 만들었네" → 신규 던전 / 게임 / positive
- "초보용 스킬 순서 정리해 드려요" → 스킬 공략 / 게임 / positive
- "노잼 던전 그나마 빨리 끝내는 팁" → 던전 재미 / 게임 / negative
- "그 투력이면 원정부터 도는 게 나아요" → 원정 추천 / 게임 / neutral
- "마도성 초반 스킬 뭐 찍나요" → 마도성 스킬 / 게임 / neutral

## 자주 나오는 은어
남툴=게임이 보여 주는 전투력(예상 딜) 수치, 남준·인섭=개발진, 직변권·클체=직업 변경권, 폿·서폿=치유성·호법성,
수검호치=수호성·검성·호법성·치유성, 거절성·추방성=파티에서 잘 안 받아 주는 직업, 깔개=성능이 가장 낮은 직업,
검퇘지·궁저씨=그 직업을 하는 유저를 낮춰 부르는 말, 눕다·드러눕다=자기 직업을 올려 달라고 떼쓰다,
숙코=실력이 낮은 사람, ㅁㅌㅊ=이 정도면 어떠냐고 묻는 말, 벌서다=파티를 구하느라 오래 기다리다, 배럭=부캐 여러 개 돌리기,
작업장·응우옌=재화를 파는 봇 집단, 쌀먹·쌀숭이=게임 재화를 팔아 돈 버는 사람, 엄거래=현금 거래, 스머=스트리머,
전후피·후피=전방·후방에서 때릴 때 오르는 피해, 마매·마메=마우스 매크로, 찬오·상돌=장비 제작·강화 재료,
용암·백야·창룡·진멸=장비 이름, 폿지원금=치유성·호법성을 데려오려고 파티원이 주는 돈, 방독면=아웃랜드 콘텐츠의 아이템,
옆집·로벤=다른 게임(주로 로스트아크)과 그 게시판, 아벤=이 게시판"""


# {{ }} 로 중괄호 이스케이프 — .format()이 criteria/title/body만 치환
_PROMPT_TEMPLATE = """\
당신은 아이온2(AION 2) 유저 커뮤니티 글에서 "게임에 대한 여론"을 집계하는 분석가입니다.
본문이 "(없음)"이면 제목만으로 판단하세요.

{criteria}

## 출력 형식 (JSON만, 다른 텍스트 없이)
{{
  "about": "누구·무엇을 두고 하는 말인지 2~10자",
  "target": "게임" | "운영" | "유저" | "기타" | "불명",
  "sentiment": "positive" | "negative" | "neutral",
  "categories": ["카테고리1"],
  "issue_summary": "한국어 1~2문장 요약",
  "keywords": ["키워드1", "키워드2"]
}}

카테고리 목록 (최대 3개): 클래스밸런스, 버그오류, 콘텐츠, 이벤트과금, 커뮤니티, 기타

--- 예시 1 (negative - 게임사 비판) ---
제목: 이게다 운영진때문임 진짜
본문: (없음)
결과: {{"about": "운영진", "target": "운영", "sentiment": "negative", "categories": ["커뮤니티"], "issue_summary": "운영진 탓으로 게임 문제를 돌리는 불만 글.", "keywords": ["운영진", "비난"]}}

--- 예시 2 (negative - 게임 이탈) ---
제목: 싀벌꺼 접을란다
본문: (없음)
결과: {{"about": "게임 이탈", "target": "게임", "sentiment": "negative", "categories": ["기타"], "issue_summary": "게임에 대한 극도의 불만으로 게임 포기 선언.", "keywords": ["포기", "불만"]}}

--- 예시 3 (negative - 버그 비판) ---
제목: 마도성 스킬 쿨다운 버그 아직도 안 고쳐짐 언제 고쳐요
본문: 어제 패치 이후로 쿨다운이 표시랑 달라요
결과: {{"about": "마도성 쿨다운 버그", "target": "게임", "sentiment": "negative", "categories": ["버그오류", "클래스밸런스"], "issue_summary": "마도성 스킬 쿨다운 버그가 패치 후에도 지속되어 불만 제기.", "keywords": ["마도성", "쿨다운", "버그", "패치"]}}

--- 예시 4 (positive - 성공) ---
제목: 아르카나 완료 ㅠㅠ 드디어 졸업합니다
본문: (없음)
결과: {{"about": "아르카나 완료", "target": "게임", "sentiment": "positive", "categories": ["콘텐츠"], "issue_summary": "아르카나 콘텐츠 완료에 대한 성취감 표현.", "keywords": ["아르카나", "졸업", "완료"]}}

--- 예시 5 (positive - 공략 공유) ---
제목: 호법성 초보용 스킬 트리 추천해드립니다
본문: 저도 처음엔 어려웠는데 이렇게 찍으니 훨씬 편해요
결과: {{"about": "호법성 스킬 트리", "target": "게임", "sentiment": "positive", "categories": ["콘텐츠", "커뮤니티"], "issue_summary": "호법성 스킬 트리 공략 정보 공유.", "keywords": ["호법성", "스킬트리", "초보"]}}

--- 예시 6 (neutral - 질문) ---
제목: pvp 명중셋 회피셋 치명타 몇 나오시나요?
본문: (없음)
결과: {{"about": "PVP 세팅", "target": "게임", "sentiment": "neutral", "categories": ["콘텐츠"], "issue_summary": "PVP 장비 세팅 치명타 수치 문의.", "keywords": ["pvp", "명중", "회피", "치명타"]}}

--- 예시 7 (neutral - 게임이 아니라 사람 이야기) ---
제목: 어제 공팟에서 이상한 사람 만났네
본문: (없음)
결과: {{"about": "공팟 파티원", "target": "유저", "sentiment": "neutral", "categories": ["커뮤니티"], "issue_summary": "파티에서 만난 유저에 대한 이야기.", "keywords": ["파티"]}}

--- 분석 대상 ---
제목: {title}
본문: {body}
"""


# 응답이 오지 않을 때 무한 대기하지 않도록 요청 타임아웃 (google-genai 기본값은 제한 없음)
_HTTP_TIMEOUT_MS = 30_000


def _get_client() -> genai.Client:
    settings = get_settings()
    return genai.Client(
        api_key=settings.gemini_api_key,
        http_options=types.HttpOptions(timeout=_HTTP_TIMEOUT_MS),
    )


def _generate(client: genai.Client, model: str, prompt: str) -> str:
    """generate_content 1건 — 일시적 오류(5xx·타임아웃·연결)만 백오프 재시도.

    인증 실패·쿼터 소진·404는 재시도해도 같으므로 즉시 올려 보내 기존 폴백 로직이 처리한다.
    """

    def _once() -> str:
        llm_stats.requests += 1
        started = time.perf_counter()
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.3,
            ),
        )
        llm_stats.latency_ms_total += (time.perf_counter() - started) * 1000
        return response.text

    def _count_retry(*_args) -> None:
        llm_stats.retries += 1

    return call_with_retry(
        _once, is_retryable=lambda e: _error_kind(e) == "transient",
        attempts=3, base=2.0, cap=20.0, on_retry=_count_retry,
    )


def _log_fallback(post: dict, fallback_type: str, raw_value: str, model: str) -> None:
    """폴백 발생을 classification_fallback_log 테이블에 기록.

    측정 목적의 부가 로깅이므로 실패해도 분류 파이프라인은 계속 진행한다
    (update_classification과 동일한 방어적 패턴).
    """
    try:
        db = get_supabase(use_service_role=True)
        db.table("classification_fallback_log").insert({
            "post_id": post.get("id"),
            "title_prefix": ((post.get("title") or "").strip())[:60],
            "fallback_type": fallback_type,
            "raw_value": raw_value,
            "model": model,
        }).execute()
    except Exception as exc:
        logger.warning("폴백 로그 저장 실패 (type=%s): %s", fallback_type, exc)


def _apply_rules(target: object, sentiment: str, topic: str | None) -> tuple[str, str | None]:
    """프롬프트에 적은 규칙 두 개를 코드에서 한 번 더 지킨다 — 모델이 가끔 잊기 때문이다.

    1. 게임·운영에 대한 글이 아니면 중립이다. 욕설이 섞이면 모델은 대상과 상관없이 부정으로 답하곤 한다.
    2. 의견이 없는(중립) 글에는 이슈 이름을 붙이지 않는다. 스펙 질문에까지 비슷한 이름이 붙어
       '주요 이슈' 순위를 채웠다.

    target이 없거나 모르는 값이면 게임 글로 보고 모델의 답을 그대로 둔다.
    """
    if target in VALID_TARGETS and target not in COUNTED_TARGETS:
        sentiment = "neutral"
    return sentiment, None if sentiment == "neutral" else topic


def classify_post(post: dict) -> dict | None:
    """게시글 하나를 Gemini로 분류.

    Returns:
        {{"sentiment", "categories", "issue_summary", "keywords"}} 또는 None
    """
    title = (post.get("title") or "").strip()
    body = (post.get("body") or "").strip() or "(없음)"
    prompt = _PROMPT_TEMPLATE.format(criteria=_CRITERIA, title=title, body=body)

    chain = _model_chain()
    if not chain:
        raise QuotaExhausted("모든 후보 모델 사용 불가")

    client = _get_client()
    last_quota_exc: str | None = None

    for model in chain:
        try:
            result = json.loads(_generate(client, model, prompt))
        except Exception as exc:
            exc_str = str(exc)
            kind = "parse" if isinstance(exc, json.JSONDecodeError) else _error_kind(exc)
            llm_stats.errors[kind] += 1
            # 404=모델 퇴역/미지원, limit:0 또는 429=쿼터소진 → 이번 실행 동안 dead 처리 후 다음 모델
            if kind == "not_found":
                logger.warning("모델 %s 사용 불가(404) — 폴백", model)
                _dead_models.add(model)
                continue
            if kind == "quota":
                logger.warning("모델 %s 쿼터 소진 — 폴백", model)
                _dead_models.add(model)
                last_quota_exc = exc_str[:200]
                continue
            logger.warning("Gemini 분류 실패 (title=%r, model=%s, kind=%s): %s", title[:30], model, kind, exc)
            return None

        llm_stats.ok += 1
        # 분류 성공
        raw_sentiment = result.get("sentiment", "neutral")
        sentiment = raw_sentiment
        if sentiment not in VALID_SENTIMENTS:
            # neutral 폴백이 조용히 일어나면 원인 분석이 불가능 — 발동 빈도를 남긴다
            logger.warning(
                "유효하지 않은 sentiment %r → neutral 폴백 (title=%r, model=%s)",
                raw_sentiment, title[:30], model,
            )
            _log_fallback(post, "invalid_sentiment", str(raw_sentiment), model)
            llm_stats.fallbacks["invalid_sentiment"] += 1
            sentiment = "neutral"

        raw_cats = result.get("categories") or []
        categories = [c for c in raw_cats if c in VALID_CATEGORIES][:3] or ["기타"]
        dropped_cats = [c for c in raw_cats if c not in VALID_CATEGORIES]
        if dropped_cats:
            logger.warning(
                "유효하지 않은 카테고리 %d개 필터링 %r (title=%r, model=%s)",
                len(dropped_cats), dropped_cats, title[:30], model,
            )
            _log_fallback(
                post, "category_filtered",
                json.dumps(dropped_cats, ensure_ascii=False), model,
            )
            llm_stats.fallbacks["category_filtered"] += 1

        issue_summary = (result.get("issue_summary") or "").strip() or None
        sentiment, issue_summary = _apply_rules(result.get("target"), sentiment, issue_summary)
        keywords = [str(k) for k in (result.get("keywords") or [])][:5]

        return {
            "sentiment": sentiment,
            "categories": categories,
            "issue_summary": issue_summary,
            "keywords": keywords,
            "model": model,
        }

    # 체인의 모든 모델이 404/쿼터소진 → 배치 중단 신호
    raise QuotaExhausted(last_quota_exc or "모든 후보 모델 사용 불가")


# ── 묶음 분류 (batch 모드, 2026-11~ 기본) ───────────────────────────────────────────────
# 글 하나당 요청 1번이면 무료 한도(하루 수백 회)로 하루 수백~천 건을 다 못 본다. 제목만 보는 분류라
# 여러 글을 한 요청에 묶는다 (50건 기준 요청 1번 약 5초, 입력 2천·출력 3천 토큰).
# issue_summary에는 요약문 대신 여러 글이 공유하는 짧은 이슈 topic을 넣는다 — 대시보드
# '오늘의 주요 이슈 TOP 5'가 같은 문자열 빈도로 묶기 때문 (예전엔 제목이 그대로 들어가 전부 1회였다).

_BATCH_PROMPT = """\
당신은 아이온2(AION 2) 유저 커뮤니티(인벤 아이온2 게시판) 글에서 "게임에 대한 여론"을 집계하는 분석가입니다.
아래 JSON 배열의 각 게시글(제목만 있음)을 읽고, 모든 항목에 대해 결과를 하나씩 반환하세요.
입력 필드: id, board(게시판: 자유 또는 직업명), tag(인벤 말머리: 일반/잡담/질문 등, 없을 수 있음), title(제목)

{criteria}

## categories (최대 2개): 클래스밸런스, 버그오류, 콘텐츠, 이벤트과금, 커뮤니티, 기타

## topic: 게임 이슈 이름 (sentiment가 positive·negative인 글에만, neutral이면 언제나 "")
  - 제목이 실제로 말하는 문제나 칭찬거리에 이름을 붙이세요. 내용이 다른데 비슷해 보이는 이름을 억지로 고르지 마세요
  - 무엇 때문인지 제목에 없는 글(개발진을 부르거나 욕하기만 하는 글 등), 개인의 득템·클리어 자랑, 공략·팁은 ""
  - "대상 + 쟁점" 형식의 짧은 명사구 (2~3단어, 12자 이내). 구체적 수치·닉네임·욕설은 빼세요
  - 칭찬 글과 불만 글이 한 이슈로 묶이게 "불만", "성공", "호평" 같은 평가말은 넣지 마세요
  - 같은 이슈에는 반드시 똑같은 문자열을 쓰세요. 자주 나오는 이슈는 아래 이름으로 통일하고, 맞는 것이 없으면
    무엇에 대한 글인지 드러나게 새로 지으세요 (예: "콜라보 이벤트", "장비 외형", "내수 차별")
    - "<직업명> 밸런스": 한 직업의 딜·스킬·생존력, 상향·너프, 패치에서 빠졌다는 글 (예: "궁성 밸런스")
      직업명은 검성·수호성·살성·궁성·마도성·정령성·치유성·호법성·권성
    - "<직업명> 버그": 한 직업 스킬의 오류 (예: "정령성 버그")
    - "직업 간 밸런스": 여러 직업 비교, 밸런스 패치 전반 / "PVP 밸런스": 유저끼리 싸울 때의 유불리
    - "<콘텐츠명> 난이도": 어렵다·쉽다 / "<콘텐츠명> 보상": 주는 것이 적다·많다
      "<콘텐츠명> 완성도": 재미·패턴·만듦새 / "<콘텐츠명> 개편": 없애거나 방식·횟수를 바꿔 달라는 글
      콘텐츠명은 원정·초월·성역·시련·악몽·아웃랜드·어비스·시공·전장 (예: "초월 난이도", "원정 완성도", "전장 개편")
      던전 이름은 종류로 바꾸세요. 루드라·무스펠·비탄은 성역, 에라쿠스는 초월, 아르카니스는 원정, 불신은 시련입니다
    - "전후방 피해": 전방·후방 피해증폭과 그 통합 / "수동 조작": 손으로 스킬 쓰기와 매크로
    - "편의성 개선": 화면 표시·자동 등록·슬롯 수처럼 쓰기 불편한 점을 고쳐 달라는 글
    - "재화 수급": 키나·재료가 모자란다 / "제작 장비": 제작 장비의 성능·구조
    - "강화 확률", "아이템 드롭률", "과금 유도", "직업 변경권", "파티 구인난", "작업장 방치", "남툴 기준"
    - "서버 문제": 렉·튕김·점검 / "콘텐츠 부족": 할 것이 없다 / "숙제 부담": 매일 할 것이 많아 지친다
    - "운영 소통": 라방·간담회·공지·답변에 대한 평가 / "게임 이탈": 접겠다, 사람이 줄었다, 망했다
    - "패치 방향": 패치·업데이트 전체를 평가하는 글에만 쓰세요. 무엇을 바꾸라는지 적혀 있으면 그것의 이름을 쓰고,
      무엇인지 알 수 없으면 비워 두세요
  - "커뮤니티", "유저 성향", "콘텐츠", "기타 질문"처럼 무슨 일인지 알 수 없는 이름은 쓰지 마세요
{known_topics}
## keywords: 핵심 명사 최대 4개 (직업명, 콘텐츠명, 스킬·시스템명)

## 출력: JSON 배열만. 입력 순서대로, 모든 id 포함.

## 입력
{items}
"""

# 모델은 필드를 순서대로 써 내려간다. 무엇을 두고 하는 말인지(about) 적고, 대상(target)을 정한 뒤에 평가를 고르게 한다.
_BATCH_SCHEMA = {
    "type": "ARRAY",
    "items": {
        "type": "OBJECT",
        "properties": {
            "id": {"type": "INTEGER"},
            "about": {"type": "STRING"},
            "target": {"type": "STRING", "enum": VALID_TARGETS},
            "sentiment": {"type": "STRING", "enum": sorted(VALID_SENTIMENTS)},
            "categories": {"type": "ARRAY", "items": {"type": "STRING", "enum": VALID_CATEGORIES}},
            "topic": {"type": "STRING"},
            "keywords": {"type": "ARRAY", "items": {"type": "STRING"}},
        },
        "required": ["id", "about", "target", "sentiment", "categories", "topic", "keywords"],
        "propertyOrdering": ["id", "about", "target", "sentiment", "categories", "topic", "keywords"],
    },
}

_TOPIC_MAX_LEN = 30


def build_batch_prompt(posts: list[dict], known_topics: list[str] | None = None) -> str:
    """묶음 분류 프롬프트. id는 DB id 대신 1부터의 순번(출력 토큰 절약·매핑 단순화)."""
    items = [
        {
            "id": i,
            "board": p.get("board_name") or "",
            "tag": p.get("category_tag") or "",
            "title": (p.get("title") or "").strip()[:200],
        }
        for i, p in enumerate(posts, start=1)
    ]
    hint = ""
    if known_topics:
        hint = "  - 최근에 쓴 이름 (정확히 같은 이슈일 때만 그대로 쓰세요): " + " / ".join(known_topics) + "\n"
    return _BATCH_PROMPT.format(
        criteria=_CRITERIA, known_topics=hint, items=json.dumps(items, ensure_ascii=False),
    )


def _generate_batch(client: genai.Client, model: str, prompt: str) -> str:
    """묶음 분류 요청 1건 — 구조화 출력(JSON 스키마)으로 항목 누락·형식 오류를 줄인다."""

    def _once() -> str:
        llm_stats.requests += 1
        started = time.perf_counter()
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=_BATCH_SCHEMA,
                temperature=0.2,
            ),
        )
        llm_stats.latency_ms_total += (time.perf_counter() - started) * 1000
        return response.text

    def _count_retry(*_args) -> None:
        llm_stats.retries += 1

    return call_with_retry(
        _once, is_retryable=lambda e: _error_kind(e) == "transient",
        attempts=3, base=2.0, cap=20.0, on_retry=_count_retry,
    )


def _clean_batch_item(item: dict, post: dict, model: str) -> dict:
    """LLM 출력 1건 검증·정리 (classify_post와 같은 폴백 기록 규칙)."""
    label = current_label(model)
    title = (post.get("title") or "").strip()
    sentiment = item.get("sentiment")
    if sentiment not in VALID_SENTIMENTS:
        logger.warning("유효하지 않은 sentiment %r → neutral 폴백 (title=%r, model=%s)",
                       sentiment, title[:30], model)
        _log_fallback(post, "invalid_sentiment", str(sentiment), label)
        llm_stats.fallbacks["invalid_sentiment"] += 1
        sentiment = "neutral"

    raw_cats = item.get("categories") or []
    categories = [c for c in raw_cats if c in VALID_CATEGORIES][:3] or ["기타"]
    dropped = [c for c in raw_cats if c not in VALID_CATEGORIES]
    if dropped:
        _log_fallback(post, "category_filtered", json.dumps(dropped, ensure_ascii=False), label)
        llm_stats.fallbacks["category_filtered"] += 1

    topic = " ".join(str(item.get("topic") or "").split())[:_TOPIC_MAX_LEN] or None
    if topic:
        topic = match_topic_to_title(topic, title)
        topic = None if is_generic_topic(topic) else topic
    target = item.get("target")
    sentiment, topic = _apply_rules(target, sentiment, topic)
    keywords = [str(k).strip() for k in (item.get("keywords") or []) if str(k).strip()][:5]
    return {
        "target": target,  # DB에는 저장하지 않는다 — 실행 로그에서 비율을 보기 위한 값
        "sentiment": sentiment,
        "categories": categories,
        "issue_summary": topic,
        "keywords": keywords,
        "model": label,
    }


def classify_batch(posts: list[dict], known_topics: list[str] | None = None) -> dict[int, dict]:
    """여러 글을 Gemini 요청 1번으로 분류.

    Returns:
        {post id: 분류 결과}. 응답에서 빠진 글은 들어 있지 않다(다음 실행에서 재시도).
        일시 오류가 재시도 끝에도 안 풀리면 빈 dict.

    Raises:
        LLMUnavailable: 인증 실패 — 이번 실행에서 LLM을 더 부르지 말 것
        QuotaExhausted: 후보 모델 전부 404·쿼터 소진
    """
    if not posts:
        return {}
    chain = _model_chain()
    if not chain:
        raise QuotaExhausted("모든 후보 모델 사용 불가")

    prompt = build_batch_prompt(posts, known_topics)
    client = _get_client()
    last_quota_exc: str | None = None

    for model in chain:
        try:
            data = json.loads(_generate_batch(client, model, prompt))
        except Exception as exc:
            kind = "parse" if isinstance(exc, json.JSONDecodeError) else _error_kind(exc)
            llm_stats.errors[kind] += 1
            if kind in ("not_found", "quota"):
                logger.warning("모델 %s 사용 불가(%s) — 다음 모델로", model, kind)
                _dead_models.add(model)
                if kind == "quota":
                    last_quota_exc = str(exc)[:200]
                continue
            if kind == "auth":
                raise LLMUnavailable(f"Gemini 인증 실패: {str(exc)[:200]}") from exc
            if kind == "parse":
                logger.warning("묶음 응답 JSON 파싱 실패 (model=%s) — 다음 모델로", model)
                continue
            logger.warning("Gemini 묶음 분류 실패 (model=%s, kind=%s): %s", model, kind, exc)
            return {}

        llm_stats.ok += 1
        items = data if isinstance(data, list) else (data.get("results") or [])
        results: dict[int, dict] = {}
        for item in items:
            if not isinstance(item, dict):
                continue
            try:
                idx = int(item.get("id"))
            except (TypeError, ValueError):
                continue
            if 1 <= idx <= len(posts):
                post = posts[idx - 1]
                results[post["id"]] = _clean_batch_item(item, post, model)
        missing = len(posts) - len(results)
        if missing:
            logger.warning("묶음 응답에서 %d건 누락 (model=%s) — 다음 실행에서 재시도", missing, model)
        return results

    raise QuotaExhausted(last_quota_exc or "모든 후보 모델 사용 불가")


def bulk_update_classifications(posts: list[dict], results: dict[int, dict]) -> int:
    """분류 결과를 요청 1번에 저장. 저장한 건수를 돌려준다 (실패 시 0).

    Actions 러너(미국)와 DB(서울) 사이 왕복이 길어 글마다 UPDATE하면 수천 건에 수 분이 걸린다.
    PostgREST upsert(ON CONFLICT (id) DO UPDATE)로 묶는데, INSERT 단계의 NOT NULL 검사를
    통과하도록 식별 컨럼(source, external_id, posted_at)을 같이 보낸다 (값은 그대로라 변경 없음).
    """
    now = datetime.now(tz=timezone.utc).isoformat()
    payload = []
    for post in posts:
        result = results.get(post["id"])
        if not result:
            continue
        payload.append({
            "id": post["id"],
            "source": post["source"],
            "external_id": post["external_id"],
            "posted_at": post["posted_at"],
            "sentiment": result["sentiment"],
            "categories": result["categories"],
            "issue_summary": result["issue_summary"],
            "keywords": result["keywords"],
            "classified_by_model": result.get("model"),
            "classified_at": now,
        })
    if not payload:
        return 0
    db = get_supabase(use_service_role=True)
    try:
        db.table("voice_raw_posts").upsert(payload, on_conflict="id").execute()
        return len(payload)
    except Exception as exc:
        logger.error("분류 결과 일괄 저장 실패 (%d건): %s", len(payload), exc)
        return 0


def update_classification(post_id: int, result: dict) -> bool:
    """voice_raw_posts에 분류 결과 업데이트."""
    db = get_supabase(use_service_role=True)
    try:
        db.table("voice_raw_posts").update({
            "sentiment": result["sentiment"],
            "categories": result["categories"],
            "issue_summary": result["issue_summary"],
            "keywords": result["keywords"],
            "classified_by_model": result.get("model"),
            "classified_at": datetime.now(tz=timezone.utc).isoformat(),
        }).eq("id", post_id).execute()
        return True
    except Exception as exc:
        logger.error("분류 결과 저장 실패 (id=%s): %s", post_id, exc)
        return False


def classify_unclassified(limit: int = 50) -> int:
    """미분류 게시글을 일괄 분류하고 DB 업데이트.

    Returns:
        성공적으로 분류된 게시글 수
    """
    db = get_supabase(use_service_role=True)
    try:
        rows = (
            db.table("voice_raw_posts")
            .select("id, title, body")
            .is_("classified_at", "null")
            .limit(limit)
            .execute()
        ).data
    except Exception as exc:
        logger.error("미분류 게시글 조회 실패: %s", exc)
        return 0

    success = 0
    for row in rows:
        result = classify_post(row)
        if result and update_classification(row["id"], result):
            success += 1

    logger.info("Gemini 분류 완료: %d/%d건", success, len(rows))
    return success
