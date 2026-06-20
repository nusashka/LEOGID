from datetime import datetime
import shutil
import uuid

from fastapi import HTTPException, status, UploadFile

from src.quiz.dao import QuizDAO, QuestionDAO, QuizAttemptDAO, UserAnswerDAO
from src.quiz.schemas import (
    QuizCreate,
    QuizUpdate,
    StartQuizResponse,
    QuestionCreate,
    QuestionUpdate,
    QuestionForUser,
    SubmitAnswerResponse,
)
from src.config import settings
from src.media_paths import media_disk_path, media_filename, stored_upload_path


class QuizLogic(QuizDAO):
    MEDIA_DIR = settings.QUIZ_ICONS_DIR

    @classmethod
    def _icon_disk_path(cls, filepath: str):
        return media_disk_path(settings.QUIZ_ICONS_PATH, cls.MEDIA_DIR, filepath)

    @classmethod
    async def _save_icon_file(cls, icon: UploadFile, quiz_id: int = None) -> str:
        if not icon.content_type or not icon.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл должен быть изображением"
            )

        ext = icon.filename.split(".")[-1] if icon.filename and "." in icon.filename else "png"
        icon_filepath = (
            f"quiz_{quiz_id}_{uuid.uuid4().hex}.{ext}"
            if quiz_id
            else f"temp_{uuid.uuid4().hex}.{ext}"
        )

        file_path = cls._icon_disk_path(icon_filepath)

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

        return stored_upload_path(cls.MEDIA_DIR, icon_filepath)

    @classmethod
    async def _delete_icon_file(cls, icon_filepath: str | None):
        if not icon_filepath:
            return

        file_path = cls._icon_disk_path(icon_filepath)
        if file_path.exists():
            try:
                file_path.unlink()
            except Exception:
                pass

    @classmethod
    def _normalize_answers(cls, answers: list[str]) -> list[str]:
        normalized = []
        for answer in answers:
            if answer is None:
                continue
            cleaned = answer.strip()
            if cleaned:
                normalized.append(cleaned)
        return list(dict.fromkeys(normalized))

    @classmethod
    def _validate_correct_answers(cls, answers: list[str], correct_answers: list[str]):
        normalized_answers = cls._normalize_answers(answers)
        normalized_correct_answers = cls._normalize_answers(correct_answers)

        if len(normalized_answers) < 2:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Должно быть минимум 2 варианта ответа"
            )

        if not normalized_correct_answers:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Должен быть хотя бы один правильный ответ"
            )

        invalid_answers = [
            answer for answer in normalized_correct_answers
            if answer not in normalized_answers
        ]
        if invalid_answers:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Все правильные ответы должны быть в списке вариантов"
            )

        return normalized_answers, normalized_correct_answers

    # ==================== CRUD для викторин ====================

    @classmethod
    async def create_quiz(cls, quiz_data: QuizCreate, icon: UploadFile = None):
        quiz_dict = quiz_data.model_dump()

        icon_filepath = None
        if icon:
            icon_filepath = await cls._save_icon_file(icon=icon)
            quiz_dict["icon_filepath"] = icon_filepath

        try:
            new_quiz = await cls.add(**quiz_dict)

            icon_filename = media_filename(icon_filepath, cls.MEDIA_DIR) if icon_filepath else None
            if icon_filename and icon_filename.startswith("temp_"):
                old_path = cls._icon_disk_path(icon_filepath)
                new_filename = f"quiz_{new_quiz.id}_{icon_filename[5:]}"
                new_filepath = stored_upload_path(cls.MEDIA_DIR, new_filename)
                new_path = cls._icon_disk_path(new_filepath)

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
        quiz = await cls.get_one_with_relations(id=id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        return quiz

    @classmethod
    async def get_all_quizzes(cls, **filter_by):
        return await cls.get_all_with_relations(**filter_by)

    @classmethod
    async def update_quiz(cls, id: int, update_data: QuizUpdate, icon: UploadFile = None):
        quiz = await cls.get_one_with_relations(id=id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )

        values = update_data.model_dump(exclude_unset=True)

        if icon:
            new_icon_filepath = await cls._save_icon_file(icon=icon, quiz_id=id)
            values["icon_filepath"] = new_icon_filepath
            if quiz.icon_filepath:
                await cls._delete_icon_file(icon_filepath=quiz.icon_filepath)

        if values:
            updated_quiz = await cls.update(id=id, **values)
            return await cls.get_one_with_relations(id=updated_quiz.id)

        return quiz

    @classmethod
    async def delete_quiz(cls, id: int):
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

    @classmethod
    async def delete_quizzes(cls, ids: list[int]):
        quizzes = await cls.get_many_by_ids(ids)
        for quiz in quizzes:
            if quiz.icon_filepath:
                await cls._delete_icon_file(icon_filepath=quiz.icon_filepath)

        deleted_count = await cls.delete_many(ids=ids)
        return {"message": f"Удалено викторин: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_quizzes(cls):
        quizzes = await cls.get_all()
        for quiz in quizzes:
            if quiz.icon_filepath:
                await cls._delete_icon_file(icon_filepath=quiz.icon_filepath)

        deleted_count = await cls.delete_all()
        return {"message": f"Удалено викторин: {deleted_count}", "deleted_count": deleted_count}

    # ==================== CRUD для вопросов ====================

    @classmethod
    async def create_question(cls, quiz_id: int, question_data: QuestionCreate):
        quiz = await cls.get_one_by_id(id=quiz_id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )

        question_dict = question_data.model_dump()

        answers, correct_answers = cls._validate_correct_answers(
            question_dict["answers"],
            question_dict["correct_answers"]
        )

        question_dict["answers"] = answers
        question_dict["correct_answers"] = correct_answers
        question_dict["quiz_id"] = quiz_id

        try:
            new_question = await QuestionDAO.add(**question_dict)
            await cls.update_total_questions(quiz_id=quiz_id)
            return await QuestionDAO.get_one_with_relations(id=new_question.id)

        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при создании вопроса: {str(e)}"
            )

    @classmethod
    async def get_question_by_id(cls, id: int):
        question = await QuestionDAO.get_one_with_relations(id=id)
        if not question:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Вопрос не найден"
            )
        return question

    @classmethod
    async def get_quiz_questions(cls, quiz_id: int):
        quiz = await cls.get_one_by_id(id=quiz_id)
        if not quiz:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Викторина не найдена"
            )
        return await QuestionDAO.get_quiz_questions(quiz_id=quiz_id)

    @classmethod
    async def update_question(cls, id: int, update_data: QuestionUpdate):
        question = await QuestionDAO.get_one_with_relations(id=id)
        if not question:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Вопрос не найден"
            )

        values = update_data.model_dump(exclude_unset=True)

        if "answers" in values or "correct_answers" in values:
            new_answers = values.get("answers", question.answers)
            new_correct_answers = values.get("correct_answers", question.correct_answers)

            normalized_answers, normalized_correct_answers = cls._validate_correct_answers(
                new_answers,
                new_correct_answers
            )

            values["answers"] = normalized_answers
            values["correct_answers"] = normalized_correct_answers

        if values:
            await QuestionDAO.update(id=id, **values)

        return await QuestionDAO.get_one_with_relations(id=id)

    @classmethod
    async def delete_question(cls, id: int):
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

    @classmethod
    async def delete_questions(cls, ids: list[int]):
        questions = await QuestionDAO.get_many_by_ids(ids)
        quiz_ids = {question.quiz_id for question in questions}

        deleted_count = await QuestionDAO.delete_many(ids=ids)
        for quiz_id in quiz_ids:
            await cls.update_total_questions(quiz_id=quiz_id)

        return {"message": f"Удалено вопросов: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_questions(cls):
        questions = await QuestionDAO.get_all()
        quiz_ids = {question.quiz_id for question in questions}

        deleted_count = await QuestionDAO.delete_all()
        for quiz_id in quiz_ids:
            await cls.update_total_questions(quiz_id=quiz_id)

        return {"message": f"Удалено вопросов: {deleted_count}", "deleted_count": deleted_count}

    # ==================== Логика прохождения викторины ====================

    @classmethod
    async def start_quiz(cls, user_id: int, quiz_id: int):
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

        new_attempt = await QuizAttemptDAO.add(user_id=user_id, quiz_id=quiz_id)

        return StartQuizResponse(
            attempt_id=new_attempt.id,
            quiz_id=quiz_id,
            quiz_title=quiz.title,
            total_questions=quiz.total_questions,
            started_at=new_attempt.started_at
        )

    @classmethod
    async def get_current_question(cls, attempt_id: int):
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
                    answers=question.answers,
                    points=question.points,
                    order=question.order
                )

        await cls.complete_quiz(attempt_id=attempt_id)
        return None

    @classmethod
    async def submit_answer(cls, attempt_id: int, question_id: int, user_answers: list[str]):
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

        existing_answer = await UserAnswerDAO.get_one(
            attempt_id=attempt_id,
            question_id=question_id
        )
        if existing_answer:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ответ на этот вопрос уже был дан"
            )

        normalized_user_answers = cls._normalize_answers(user_answers)
        if not normalized_user_answers:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Нужно передать хотя бы один ответ"
            )

        invalid_answers = [answer for answer in normalized_user_answers if answer not in question.answers]
        if invalid_answers:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Некорректный ответ"
            )

        correct_answers = cls._normalize_answers(question.correct_answers)

        is_correct = set(normalized_user_answers) == set(correct_answers)
        points_earned = question.points if is_correct else 0

        await UserAnswerDAO.add(
            attempt_id=attempt_id,
            question_id=question_id,
            user_answers=normalized_user_answers,
            is_correct=is_correct,
            points_earned=points_earned,
            question_order=question.order
        )

        new_total_score = attempt.total_score + points_earned
        new_correct_count = attempt.correct_answers_count + (1 if is_correct else 0)
        new_answered_count = attempt.total_questions_answered + 1

        await QuizAttemptDAO.update(
            id=attempt_id,
            total_score=new_total_score,
            correct_answers_count=new_correct_count,
            total_questions_answered=new_answered_count
        )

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
                answers=next_question.answers,
                points=next_question.points,
                order=next_question.order
            )

        return SubmitAnswerResponse(
            is_correct=is_correct,
            points_earned=points_earned,
            explanation=question.explanation,
            hint=question.hint if not is_correct else None,
            correct_answers_text=correct_answers if not is_correct else None,
            next_question=next_question_data,
            is_completed=is_completed,
            progress=(new_answered_count / attempt.quiz.total_questions) * 100,
            total_score=new_total_score,
            correct_answers_count=new_correct_count
        )

    @classmethod
    async def complete_quiz(cls, attempt_id: int):
        await QuizAttemptDAO.update(
            id=attempt_id,
            completed_at=datetime.now()
        )

    @classmethod
    async def get_quiz_results(cls, attempt_id: int):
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
                "user_answers": ua.user_answers,
                "correct_answers": ua.question.correct_answers,
                "is_correct": ua.is_correct,
                "points_earned": ua.points_earned,
                "explanation": ua.question.explanation
            })

        max_possible_score = sum(
            q.points for q in await QuestionDAO.get_quiz_questions(quiz_id=attempt.quiz_id)
        )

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

    @classmethod
    async def get_user_quiz_results(cls, user_id: int):
        attempts = await QuizAttemptDAO.get_user_attempts(
            user_id=user_id,
            is_completed=True,
        )
        return [
            await cls.get_quiz_results(attempt_id=attempt.id)
            for attempt in attempts
        ]


class QuestionLogic(QuestionDAO):
    @classmethod
    async def get_all_questions(cls, **filter_by):
        return await cls.get_all(relations=["question_type"], **filter_by)
