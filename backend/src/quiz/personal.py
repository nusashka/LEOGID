from itertools import zip_longest
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from src.animal.model import Animal
from src.database import with_session
from src.quiz.models import Question, Quiz


class PersonalQuizRequest(BaseModel):
    zoo_id: int = Field(gt=0)
    animal_ids: list[int] = Field(min_length=1, max_length=10)
    length: Literal[5, 10]


class PersonalAnswerRequest(BaseModel):
    zoo_id: int = Field(gt=0)
    question_id: int = Field(gt=0)
    answers: list[str] = Field(min_length=1, max_length=32)


def available_questions(zoo_id, age_category_id):
    return (
        select(Question, Animal.id, Animal.name)
        .join(Quiz, Quiz.id == Question.quiz_id)
        .join(Animal, Animal.id == Quiz.animal_id)
        .where(
            Animal.zoo_id == zoo_id,
            Quiz.age_category_id == age_category_id,
            Quiz.is_active.is_(True),
            Question.is_active.is_(True),
        )
    )


def interleave_questions(groups, length):
    return [question for row in zip_longest(*groups) for question in row if question is not None][:length]


@with_session
async def compose_personal_quiz(request, age_category_id, session):
    ids = list(dict.fromkeys(request.animal_ids))
    if len(ids) > request.length:
        raise HTTPException(422, "Число животных превышает число вопросов")
    stmt = (
        available_questions(request.zoo_id, age_category_id)
        .where(Animal.id.in_(ids))
        .order_by(Question.order, Question.id)
    )
    pools = {animal_id: [] for animal_id in ids}
    for question, animal_id, animal_name in (await session.execute(stmt)).all():
        pools[animal_id].append({
            "id": question.id,
            "animal_id": animal_id,
            "animal_name": animal_name,
            "text": question.text,
            "answers": question.answers,
        })
    if any(not group for group in pools.values()):
        raise HTTPException(422, "У одного из выбранных животных нет доступных вопросов")
    questions = interleave_questions(pools.values(), request.length)
    if len(questions) < request.length:
        raise HTTPException(422, f"Доступно вопросов: {len(questions)}")
    return questions


@with_session
async def grade_personal_answer(request, age_category_id, session):
    stmt = available_questions(request.zoo_id, age_category_id).where(
        Question.id == request.question_id
    )
    row = (await session.execute(stmt)).one_or_none()
    if row is None:
        raise HTTPException(404, "Вопрос недоступен")
    question = row[0]
    answers = set(request.answers)
    if not answers.issubset(question.answers):
        raise HTTPException(422, "Выберите ответ из списка")
    return {
        "is_correct": answers == set(question.correct_answers),
        "correct_answers": question.correct_answers,
        "explanation": question.explanation,
    }
