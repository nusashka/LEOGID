from pathlib import Path

from fastapi import HTTPException, status, UploadFile
import shutil
import uuid
from datetime import datetime
from src.quiz.dao import *
from src.quiz.schemas import *
from src.config import settings


class QuizLogic(QuizDAO):    
    @classmethod
    async def _save_icon_file(cls, icon: UploadFile, quiz_id: int = None) -> str:
        """Сохранить файл иконки"""
        if not icon.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл должен быть изображением"
            )
        
        ext = icon.filename.split(".")[-1] if "." in icon.filename else "png"
        if quiz_id:
            icon_filepath = f"quiz_{quiz_id}_{uuid.uuid4().hex}.{ext}"
        else:
            icon_filepath = f"temp_{uuid.uuid4().hex}.{ext}"
        
        file_path = settings.QUIZ_ICONS_PATH / icon_filepath
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(icon.file, buffer)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при сохранении файла: {str(e)}"
            )
        finally:
            await icon.close()
        
        return icon_filepath
    
    @classmethod
    async def _delete_icon_file(cls, icon_filepath: str | None):
        """Удалить файл иконки"""
        if not icon_filepath:
            return
        
        file_path = settings.QUIZ_ICONS_PATH / icon_filepath
        if file_path.exists():
            try:
                file_path.unlink()
            except Exception:
                pass
    
    # ==================== CRUD для викторин ====================
    
    @classmethod
    async def create_quiz(cls, quiz_data: QuizCreate, icon: UploadFile = None):
        """Создать викторину"""
        quiz_dict = quiz_data.model_dump()
        
        icon_filepath = None
        if icon:
            icon_filepath = await cls._save_icon_file(icon=icon)
            quiz_dict['icon_filepath'] = icon_filepath
        
        try:
            new_quiz = await cls.add(**quiz_dict)
            
            if icon_filepath and icon_filepath.startswith("temp_"):
                old_path = settings.QUIZ_ICONS_PATH / icon_filepath
                new_filepath = f"quiz_{new_quiz.id}_{icon_filepath[5:]}"
                new_path = settings.QUIZ_ICONS_PATH / new_filepath
                
                if old_path.exists():
                    old_path.rename(new_path)
                    await cls.update(id=new_quiz.id, icon_filepath=new_filepath)
            
            return await cls.get_one_with_relations(id=new_quiz.id)
            
        except Exception as e:
            if icon_filepath:
                await cls._delete_icon_file(icon_filepath=icon_filepath)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при создании викторины: {str(e)}"
            )
    
    @classmethod
    async def get_quiz_by_id(cls, id: int):
        """Получить викторину по ID"""
        quiz = await cls.get_one_with_relations(id=id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        return quiz
    
    @classmethod
    async def get_all_quizzes(cls, **filter_by):
        """Получить все викторины"""
        return await cls.get_all_with_relations(**filter_by)
    
    @classmethod
    async def update_quiz(cls, id: int, update_data: QuizUpdate, icon: UploadFile = None):
        """Обновить викторину"""
        quiz = await cls.get_one_with_relations(id=id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        
        values = update_data.model_dump(exclude_unset=True)
        
        if icon:
            new_icon_filepath = await cls._save_icon_file(icon=icon, quiz_id=id)
            values['icon_filepath'] = new_icon_filepath
            if quiz.icon_filepath:
                await cls._delete_icon_file(icon_filepath=quiz.icon_filepath)
        
        if values:
            updated_quiz = await cls.update(id=id, **values)
            return await cls.get_one_with_relations(id=updated_quiz.id)
        
        return quiz
    
    @classmethod
    async def delete_quiz(cls, id: int):
        """Удалить викторину"""
        quiz = await cls.get_one_with_relations(id=id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        
        if quiz.icon_filepath:
            await cls._delete_icon_file(icon_filepath=quiz.icon_filepath)
        
        deleted_count = await cls.delete(id=id)
        if not deleted_count:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        
        return {"message": "Викторина успешно удалена"}
    
    # ==================== CRUD для вопросов ====================
    
    @classmethod
    async def create_question(cls, quiz_id: int, question_data: QuestionCreate):
        """Создать вопрос"""
        quiz = await cls.get_one_by_id(id=quiz_id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        
        # Проверяем, что правильный ответ есть в списке вариантов
        if question_data.correct_answer not in question_data.answers:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Правильный ответ должен быть в списке вариантов"
            )
        
        question_dict = question_data.model_dump()
        question_dict['quiz_id'] = quiz_id
        
        try:
            new_question = await QuestionDAO.add(**question_dict)
            
            # Обновляем счетчик вопросов в викторине
            await cls.update_total_questions(quiz_id=quiz_id)
            
            return await QuestionDAO.get_one_with_relations(id=new_question.id)
            
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при создании вопроса: {str(e)}"
            )
    
    @classmethod
    async def get_question_by_id(cls, id: int):
        """Получить вопрос по ID"""
        question = await QuestionDAO.get_one_with_relations(id=id)
        if not question:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Вопрос не найден"
            )
        return question
    
    @classmethod
    async def get_quiz_questions(cls, quiz_id: int):
        """Получить все вопросы викторины"""
        quiz = await cls.get_one_by_id(id=quiz_id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        return await QuestionDAO.get_quiz_questions(quiz_id=quiz_id)
    
    @classmethod
    async def update_question(cls, id: int, update_data: QuestionUpdate):
        """Обновить вопрос"""
        question = await QuestionDAO.get_one_with_relations(id=id)
        if not question:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Вопрос не найден"
            )
        
        values = update_data.model_dump(exclude_unset=True)
        
        # Если обновляются ответы, проверяем правильность
        if 'answers' in values and 'correct_answer' in values:
            if values['correct_answer'] not in values['answers']:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Правильный ответ должен быть в списке вариантов"
                )
        
        if values:
            await QuestionDAO.update(id=id, **values)
        
        return await QuestionDAO.get_one_with_relations(id=id)
    
    @classmethod
    async def delete_question(cls, id: int):
        """Удалить вопрос"""
        question = await QuestionDAO.get_one_with_relations(id=id)
        if not question:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Вопрос не найден"
            )
        
        quiz_id = question.quiz_id
        deleted_count = await QuestionDAO.delete(id=id)
        
        if deleted_count:
            await cls.update_total_questions(quiz_id=quiz_id)
        
        return {"message": "Вопрос успешно удален"}
    
    # ==================== Логика прохождения викторины ====================
    
    @classmethod
    async def start_quiz(cls, user_id: int, quiz_id: int):
        """Начать прохождение викторины"""
        quiz = await cls.get_one_with_relations(id=quiz_id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        
        if not quiz.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Викторина не активна"
            )
        
        active_attempt = await QuizAttemptDAO.get_active_attempt(user_id=user_id, quiz_id=quiz_id)
        if active_attempt:
            return StartQuizResponse(
                attempt_id=active_attempt.id,
                quiz_id=quiz_id,
                quiz_title=quiz.title,
                total_questions=quiz.total_questions,
                started_at=active_attempt.started_at
            )
        
        new_attempt = await QuizAttemptDAO.add(
            user_id=user_id,
            quiz_id=quiz_id
        )
        
        return StartQuizResponse(
            attempt_id=new_attempt.id,
            quiz_id=quiz_id,
            quiz_title=quiz.title,
            total_questions=quiz.total_questions,
            started_at=new_attempt.started_at
        )
    
    @classmethod
    async def get_current_question(cls, attempt_id: int):
        """Получить текущий вопрос для пользователя"""
        attempt = await QuizAttemptDAO.get_with_details(attempt_id=attempt_id)
        if not attempt:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Попытка не найдена"
            )
        
        if attempt.completed_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Викторина уже завершена"
            )
        
        questions = await QuestionDAO.get_quiz_questions(quiz_id=attempt.quiz_id)
        
        answered_question_ids = [ua.question_id for ua in attempt.user_answers]
        
        for question in questions:
            if question.id not in answered_question_ids:
                return QuestionForUser(
                    id=question.id,
                    text=question.text,
                    question_type=question.question_type,
                    points=question.points,
                    order=question.order,
                    answers=question.answers  # JSON массив вариантов
                )
        
        await cls.complete_quiz(attempt_id=attempt_id)
        return None
    
    @classmethod
    async def submit_answer(cls, attempt_id: int, question_id: int, user_answer: str):
        """Отправить ответ на вопрос"""
        attempt = await QuizAttemptDAO.get_with_details(attempt_id=attempt_id)
        if not attempt:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Попытка не найдена"
            )
        
        if attempt.completed_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Викторина уже завершена"
            )
        
        question = await QuestionDAO.get_one_with_relations(id=question_id)
        if not question or question.quiz_id != attempt.quiz_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Вопрос не найден"
            )
        
        # Проверяем, не отвечал ли уже
        existing_answer = await UserAnswerDAO.get_one(
            attempt_id=attempt_id,
            question_id=question_id
        )
        if existing_answer:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ответ на этот вопрос уже был дан"
            )
        
        # Проверяем, что ответ пользователя есть в списке вариантов
        if user_answer not in question.answers:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Некорректный ответ"
            )
        
        # Определяем правильность
        is_correct = (user_answer == question.correct_answer)
        points_earned = question.points if is_correct else 0
        
        # Сохраняем ответ
        user_answer_obj = await UserAnswerDAO.add(
            attempt_id=attempt_id,
            question_id=question_id,
            user_answer=user_answer,
            is_correct=is_correct,
            points_earned=points_earned,
            question_order=question.order
        )
        
        # Обновляем статистику
        new_total_score = attempt.total_score + points_earned
        new_correct_count = attempt.correct_answers_count + (1 if is_correct else 0)
        new_answered_count = attempt.total_questions_answered + 1
        
        await QuizAttemptDAO.update(
            id=attempt_id,
            total_score=new_total_score,
            correct_answers_count=new_correct_count,
            total_questions_answered=new_answered_count
        )
        
        # Получаем следующий вопрос
        next_question = await QuestionDAO.get_next_question(
            attempt_id=attempt_id, 
            current_question_order=question.order
        )
        next_question_data = None
        
        is_completed = new_answered_count >= attempt.quiz.total_questions
        
        if is_completed:
            await cls.complete_quiz(attempt_id=attempt_id)
        elif next_question:
            next_question_data = QuestionForUser(
                id=next_question.id,
                text=next_question.text,
                question_type=next_question.question_type,
                points=next_question.points,
                order=next_question.order,
                answers=next_question.answers
            )
        
        return SubmitAnswerResponse(
            is_correct=is_correct,
            points_earned=points_earned,
            explanation=question.explanation,
            hint=question.hint if not is_correct else None,
            correct_answer_text=question.correct_answer if not is_correct else None,
            next_question=next_question_data,
            is_completed=is_completed,
            progress=(new_answered_count / attempt.quiz.total_questions) * 100,
            total_score=new_total_score,
            correct_answers_count=new_correct_count
        )
    
    @classmethod
    async def complete_quiz(cls, attempt_id: int):
        """Завершить викторину"""
        await QuizAttemptDAO.update(
            id=attempt_id,
            completed_at=datetime.now()
        )
    
    @classmethod
    async def get_quiz_results(cls, attempt_id: int):
        """Получить результаты викторины"""
        attempt = await QuizAttemptDAO.get_with_details(attempt_id=attempt_id)
        if not attempt:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Попытка не найдена"
            )
        
        if not attempt.completed_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Викторина еще не завершена"
            )
        
        user_answers = await UserAnswerDAO.get_attempt_answers(attempt_id=attempt_id)
        
        answers_detail = []
        for ua in user_answers:
            answers_detail.append({
                "question_id": ua.question.id,
                "question_text": ua.question.text,
                "user_answer": ua.user_answer,
                "correct_answer": ua.question.correct_answer,
                "is_correct": ua.is_correct,
                "points_earned": ua.points_earned,
                "explanation": ua.question.explanation
            })
        
        max_possible_score = sum(q.points for q in await QuestionDAO.get_quiz_questions(quiz_id=attempt.quiz_id))
        
        return {
            "attempt_id": attempt.id,
            "quiz_id": attempt.quiz_id,
            "quiz_title": attempt.quiz.title,
            "total_questions": attempt.quiz.total_questions,
            "correct_answers_count": attempt.correct_answers_count,
            "total_score": attempt.total_score,
            "max_possible_score": max_possible_score,
            "completed_at": attempt.completed_at,
            "answers": answers_detail
        }


class QuestionLogic(QuestionDAO):
    """Логика для работы с вопросами (для админских операций)"""
    
    @classmethod
    async def get_all_questions(cls, **filter_by):
        """Получить все вопросы"""
        return await cls.get_all(relations=["question_type"], **filter_by)