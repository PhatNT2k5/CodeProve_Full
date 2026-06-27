import pytest

pytestmark = pytest.mark.asyncio


async def _seed_one(db_session):
    from app.models import Exercise, TestCase
    ex = Exercise(code="CP-001", title="Two-Sum", difficulty="Easy", category="Algorithms",
                  level="fresher", language="python", acceptance=57.7, summary="...",
                  starter_code="def f(): pass", hint="think", domain_keywords=["algorithms"])
    db_session.add(ex)
    await db_session.flush()
    db_session.add(TestCase(exercise_id=ex.id, description="test_basic", is_hidden=False, order_index=1))
    await db_session.commit()


async def test_list_and_detail(client, db_session, auth_headers):
    await _seed_one(db_session)
    lst = await client.get("/api/exercises", headers=auth_headers)
    assert lst.status_code == 200
    groups = lst.json()
    assert any(g["level"] == "fresher" for g in groups)

    detail = await client.get("/api/exercises/CP-001", headers=auth_headers)
    assert detail.status_code == 200
    body = detail.json()
    assert body["code"] == "CP-001"
    assert body["num"] == 1
    assert body["rubric"][0] == ["Understanding", "25%"]
    assert "test_basic" in body["tests"]

    fresher = next(g for g in groups if g["level"] == "fresher")
    assert fresher["exercises"][0]["num"] == 1
    assert fresher["exercises"][0]["solved"] is False


async def test_list_and_detail_mark_scored_exercise_as_solved(client, db_session, auth_headers):
    await _seed_one(db_session)
    from app.models import Attempt, Exercise, FluencyReport, User
    from sqlalchemy import select

    user = (await db_session.execute(select(User))).scalars().first()
    ex = (await db_session.execute(select(Exercise).where(Exercise.code == "CP-001"))).scalar_one()
    attempt = Attempt(user_id=user.id, exercise_id=ex.id, score=72.0, status="scored", integrity_status="green")
    db_session.add(attempt)
    await db_session.flush()
    db_session.add(
        FluencyReport(
            attempt_id=attempt.id,
            understanding_score=14,
            hypothesis_score=14,
            prompt_score=14,
            verification_score=14,
            testing_score=14,
            debugging_score=14,
            explanation_score=14,
            overall_score=72.0,
            feedback={},
        )
    )
    await db_session.commit()

    lst = await client.get("/api/exercises?level=fresher", headers=auth_headers)
    exercise = lst.json()[0]["exercises"][0]
    assert exercise["code"] == "CP-001"
    assert exercise["solved"] is True

    detail = await client.get("/api/exercises/CP-001", headers=auth_headers)
    assert detail.json()["solved"] is True
