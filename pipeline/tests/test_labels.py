"""라벨 버전·이슈 이름 규칙과, 이를 쓰는 DB 조회 테스트."""

import re
from unittest.mock import MagicMock, patch

import pytest

from src import db
from src.processors import classifier, labels


def test_current_label_fits_the_column():
    """classified_by_model은 VARCHAR(50)이고, 분류 통계가 'gemini'로 시작하는 이름을 LLM으로 센다."""
    for model in labels.LLM_MODELS:
        label = labels.current_label(model)
        assert len(label) <= 50 and label.startswith("gemini")


def test_outdated_labels_cover_old_criteria_but_not_the_current_one():
    old = labels.outdated_labels()
    assert {"local-keyword", "gemini-3.5-flash-lite", "gemini-3.5-flash-lite@v2"} <= set(old)
    assert not any(labels.current_label(m) in old for m in labels.LLM_MODELS)


def test_next_criteria_change_requeues_todays_labels(monkeypatch):
    """기준을 또 바꾸면(버전 +1) 지금 붙이는 라벨도 자동으로 재분류 대상이 된다."""
    today = labels.current_label("gemini-3.5-flash-lite")
    monkeypatch.setattr(labels, "CRITERIA_VERSION", labels.CRITERIA_VERSION + 1)
    assert today in labels.outdated_labels()


def test_every_model_in_use_is_registered():
    """폴백 체인에 새 모델을 넣고 LLM_MODELS에 빠뜨리면 다음 기준 변경 때 재분류되지 않는다."""
    assert set(classifier._FALLBACK_MODELS) <= set(labels.LLM_MODELS)


@pytest.mark.parametrize(("name", "generic"), [
    ("커뮤니티", True), ("커뮤니티 유저 성향", True), ("콘텐츠", True), ("기타 질문", True),
    ("스펙 공유 질문", True), ("클래스밸런스", True), ("공략·팁 나눔", True), ("아이템 자랑", True),
    ("콘텐츠 개편", True),
    ("검성 밸런스", False), ("성역 난이도", False), ("운영 불만", False), ("신규 콘텐츠 부족", False), ("콘텐츠 부족", False),
])
def test_is_generic_topic(name, generic):
    assert labels.is_generic_topic(name) is generic


@pytest.mark.parametrize(("topic", "title", "expected"), [
    # 던전의 종류를 틀렸으면 제목에 맞춘다
    ("초월 난이도", "아르카니스 두 번째 보스 너무 어려운데", "원정 난이도"),
    ("루드라 보상", "루드라 보상 이게 최선이냐", "성역 보상"),
    ("콘텐츠 개편", "전장은 이제 없앨 때가 됐다", "전장 개편"),
    # 알 수 없거나 여러 종류면 모델의 답을 그대로 둔다
    ("원정 난이도", "두 번째 보스가 너무 어려운데", "원정 난이도"),
    ("초월 난이도", "원정도 초월도 너무 어려운데", "초월 난이도"),
    # "패치 방향"은 제목에 더 분명한 말이 없을 때만 남는다
    ("패치 방향", "콜라보 또 한다는 게 말이 되냐", "콜라보 이벤트"),
    ("패치 방향", "시공 규칙을 왜 이렇게 바꿨는지", "시공 개편"),
    ("패치 방향", "이번 패치 내용 전부 실망이다", "패치 방향"),
    # 콘텐츠 이슈가 아닌 이름은 건드리지 않는다
    ("궁성 밸런스", "궁성은 원정만 가면 왜 이러냐", "궁성 밸런스"),
    ("콘텐츠 부족", "원정 말고는 할 게 없다", "콘텐츠 부족"),
])
def test_topic_follows_the_words_in_the_title(topic, title, expected):
    assert labels.match_topic_to_title(topic, title) == expected


def test_corrected_names_survive_the_generic_filter():
    fixed = [name for _, name in labels._CLEARER_NAMES]
    fixed += [f"{kind} {issue}" for kind in labels._CONTENT_WORDS for issue in labels._CONTENT_ISSUES]
    assert [n for n in fixed if labels.is_generic_topic(n)] == []


def test_topics_suggested_in_the_prompt_survive_our_own_rules():
    """프롬프트가 권하는 이름을 코드가 걸러 내면 그 이슈는 순위에서 통째로 사라진다."""
    section = classifier._BATCH_PROMPT.split("자주 나오는 이슈는")[1].split('- "커뮤니티"')[0]
    suggested = [n for n in re.findall(r'"([^"]+)"', section) if "<" not in n]
    assert {"직업 간 밸런스", "초월 난이도", "전후방 피해", "패치 방향"} <= set(suggested)
    assert [n for n in suggested if labels.is_generic_topic(n) or len(n) > 12] == []  # 12자 이내도 프롬프트의 규칙


def _query_mock(rows: list[dict]) -> MagicMock:
    """어떤 조건을 이어 붙여도 같은 결과를 돌려주는 조회 대역."""
    q = MagicMock()
    q.not_ = q
    for name in ("select", "is_", "or_", "like", "gte", "order", "range", "limit"):
        getattr(q, name).return_value = q
    q.execute.return_value.data = rows
    return q


def test_upgrade_queue_asks_for_unlabelled_and_outdated_posts():
    q = _query_mock([{"id": 1}])
    with patch.object(db, "get_supabase") as get:
        get.return_value.table.return_value = q
        assert db.fetch_upgrade_candidates(limit=5) == [{"id": 1}]
        assert db.fetch_upgrade_candidates(limit=0) == []
    condition = q.or_.call_args.args[0]
    assert condition.startswith("classified_by_model.is.null,classified_by_model.in.(")
    assert '"gemini-3.5-flash-lite"' in condition and '"gemini-3.5-flash-lite@v2"' in condition
    assert labels.current_label("gemini-3.5-flash-lite") not in condition


def test_recent_topics_come_from_current_criteria_and_skip_generic_names():
    rows = [{"issue_summary": t} for t in
            ["커뮤니티"] * 5 + ["검성 밸런스"] * 3 + ["성역 난이도"] * 2 + ["한 번 나온 이슈"]]
    q = _query_mock(rows)
    with patch.object(db, "get_supabase") as get:
        get.return_value.table.return_value = q
        assert db.fetch_recent_topics() == ["검성 밸런스", "성역 난이도"]
    assert q.like.call_args.args == ("classified_by_model", labels.current_label("%"))
