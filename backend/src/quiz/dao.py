from sqlalchemy import func, select, update
from sqlalchemy.orm import selectinload
from src.database import with_session
from src.dao.base import BaseDAO
from src.quiz.models import Quiz, Question, QuizAttempt, UserAnswer


class QuizDAO(BaseDAO):
    model = Quiz
    
    @classmethod
    @with_session
    async def get_one_with_relations(cls, session, id: int):
        """Получить викторину со всеми связями"""
        return await cls.get_one_by_id(id, "age_category", "questions")
    
    @classmethod
    @with_session
    async def get_all_with_relations(cls, session, **filter_by):
        """Получить все викторины с возрастной категорией"""
        return await cls.get_all("age_category", **filter_by)
    
    @classmethod
    @with_session
    async def update_total_questions(cls, session, quiz_id: int):
        """Обновить счетчик вопросов в викторине"""
        stmt = (
            select(func.count(Question.id))
            .where(Question.quiz_id == quiz_id, Question.is_active == True)
        )
        count = await session.scalar(stmt)
        
        await session.execute(
            update(cls.model)
            .where(cls.model.id == quiz_id)
            .values(total_questions=count)
        )
        await session.commit()


class QuestionDAO(BaseDAO):
    model = Question
    
    @classmethod
    @with_session
    async def get_one_with_relations(cls, session, id: int):
        """Получить вопрос со всеми связями"""
        return await cls.get_one_by_id(id, "question_type")
    
    @classmethod
    @with_session
    async def get_quiz_questions(cls, session, quiz_id: int, only_active: bool = True):
        """Получить все вопросы викторины"""
        filter_by = {"quiz_id": quiz_id}
        if only_active:
            filter_by["is_active"] = True
        
        return await cls.get_all("question_type", **filter_by)
    
    @classmethod
    @with_session
    async def get_next_question(cls, session, attempt_id: int, current_question_order: int):
        """Получить следующий вопрос"""
        attempt = await QuizAttemptDAO.get_one_by_id(id=attempt_id)
        if not attempt:
            return None
        
        query = (
            select(cls.model)
            .where(
                cls.model.quiz_id == attempt.quiz_id,
                cls.model.is_active == True,
                cls.model.order > current_question_order
            )
            .order_by(cls.model.order)
            .limit(1)
        )
        query = cls._with_related(query, "question_type")
        result = await session.execute(query)
        return result.scalar_one_or_none()


class QuizAttemptDAO(BaseDAO):
    model = QuizAttempt
    
    @classmethod
    @with_session
    async def get_active_attempt(cls, session, user_id: int, quiz_id: int):
        """Получить активную (незавершенную) попытку прохождения"""
        return await cls.get_one(
            user_id=user_id,
            quiz_id=quiz_id,
            completed_at=None
        )
    
    @classmethod
    @with_session
    async def get_with_details(cls, session, attempt_id: int):
        """Получить попытку с деталями"""
        return await cls.get_one_by_id(attempt_id, "quiz", "user_answers")
    
    @classmethod
    @with_session
    async def get_user_attempts(cls, session, user_id: int, **filter_by):
        """Получить все попытки пользователя"""
        query = select(cls.model).where(cls.model.user_id == user_id)
        
        if filter_by.get("quiz_id"):
            query = query.where(cls.model.quiz_id == filter_by["quiz_id"])
        if filter_by.get("is_completed") is True:
            query = query.where(cls.model.completed_at.is_not(None))
        elif filter_by.get("is_completed") is False:
            query = query.where(cls.model.completed_at.is_(None))
        
        query = cls._with_related(query, "quiz")
        query = query.order_by(cls.model.started_at.desc())
        result = await session.execute(query)
        return result.scalars().all()


class UserAnswerDAO(BaseDAO):
    model = UserAnswer
    
    @classmethod
    @with_session
    async def get_attempt_answers(cls, session, attempt_id: int):
        """Получить все ответы пользователя для попытки"""
        return await cls.get_all("question", attempt_id=attempt_id)