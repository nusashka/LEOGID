from fastapi import APIRouter, Depends, File, Path, UploadFile, Body
from src.user.dependencies import get_current_admin, get_current_user
from src.quiz.logic import QuizLogic, QuestionLogic
from src.quiz.dao import QuizAttemptDAO
from src.quiz.schemas import *
from src.quiz.rb import RBQuiz, RBQuestion, RBQuizAttempt
from src.animal.logic import AnimalLogic
from src.quiz.ai_drafts import DraftSource, QuestionDraft, draft_question
from src.quiz.personal import (
    PersonalAnswerRequest,
    PersonalQuizRequest,
    compose_personal_quiz,
    grade_personal_answer,
)

router = APIRouter(prefix="/quiz", tags=["Викторины"])


# ==================== Викторины ====================

@router.get("/", summary="Получить список викторин", response_model=list[QuizList])
async def get_quizzes(filters: RBQuiz = Depends(), user: str = Depends(get_current_user)):
    return await QuizLogic.get_all_quizzes(**filters.to_dict())


@router.get("/questions", summary="Получить список вопросов", response_model=list[QuestionResponse])
async def get_questions(filters: RBQuestion = Depends(), user: str = Depends(get_current_admin)):
    if filters.quiz_id:
        return await QuizLogic.get_quiz_questions(quiz_id=filters.quiz_id)
    return await QuestionLogic.get_all_questions(**filters.to_dict())


@router.get("/attempts", summary="Получить историю прохождения", response_model=list[QuizAttemptResponse])
async def get_user_attempts(
    filters: RBQuizAttempt = Depends(),
    user: str = Depends(get_current_user)
):
    return await QuizAttemptDAO.get_user_attempts(user_id=user.id, **filters.to_dict())


@router.post("/personal", summary="Составить персональную викторину")
async def create_personal_quiz(request: PersonalQuizRequest, user=Depends(get_current_user)):
    return await compose_personal_quiz(request, user.age_category_id)


@router.post("/personal/answer", summary="Проверить ответ в персональной викторине")
async def check_personal_answer(request: PersonalAnswerRequest, user=Depends(get_current_user)):
    return await grade_personal_answer(request, user.age_category_id)


@router.get("/{id}", summary="Получить викторину по id", response_model=QuizResponse)
async def get_quiz_by_id(id: int = Path(..., gt=0), user: str = Depends(get_current_user)):
    return await QuizLogic.get_quiz_by_id(id=id)


@router.post("/{id}/question-draft", summary="Составить черновик вопроса", response_model=QuestionDraft)
async def create_question_draft(source: DraftSource, id: int = Path(..., gt=0),
                                user=Depends(get_current_admin)):
    quiz = await QuizLogic.get_quiz_by_id(id=id)
    animal = await AnimalLogic.get_animal_by_id(id=quiz.animal_id)
    age = quiz.age_category.name if quiz.age_category else "Дети школьного возраста"
    return await draft_question(source.source, animal.name, age)


@router.post("/", summary="Добавить викторину", response_model=QuizResponse)
async def add_quiz(
    form_data: QuizCreate = Depends(QuizCreate.as_form),
    icon: UploadFile = File(None),
    user: str = Depends(get_current_admin)
):
    return await QuizLogic.create_quiz(quiz_data=form_data, icon=icon)


@router.put("/{id}", summary="Обновить викторину", response_model=QuizResponse)
async def update_quiz(
    id: int = Path(..., gt=0),
    form_data: QuizUpdate = Depends(QuizUpdate.as_form),
    icon: UploadFile = File(None),
    user: str = Depends(get_current_admin)
):
    return await QuizLogic.update_quiz(id=id, update_data=form_data, icon=icon)


@router.delete("/list", summary="Удалить список викторин")
async def delete_quizzes(ids: list[int] = Body(...), user: str = Depends(get_current_admin)):
    return await QuizLogic.delete_quizzes(ids=ids)


@router.delete("/all", summary="Удалить все викторины")
async def delete_all_quizzes(user: str = Depends(get_current_admin)):
    return await QuizLogic.delete_all_quizzes()


@router.delete("/{id}", summary="Удалить викторину")
async def delete_quiz(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    return await QuizLogic.delete_quiz(id=id)


@router.post("/{id}/icon", summary="Загрузить иконку викторины", response_model=UploadQuizIconResponse)
async def upload_quiz_icon(
    id: int = Path(..., gt=0),
    icon: UploadFile = File(..., description="Иконка викторины"),
    user: str = Depends(get_current_admin)
):
    # Получаем викторину
    quiz = await QuizLogic.get_one_by_id(id)
    if not quiz:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Викторина не найдена")
    
    # Сохраняем новую иконку
    new_icon_filepath = await QuizLogic._save_icon_file(icon, quiz_id=id)
    
    # Удаляем старую иконку
    if quiz.icon_filepath:
        await QuizLogic._delete_icon_file(quiz.icon_filepath)
    
    # Обновляем запись
    await QuizLogic.update(id=id, icon_filepath=new_icon_filepath)
    
    return UploadQuizIconResponse(icon_filepath=new_icon_filepath)


@router.delete("/{id}/icon", summary="Удалить иконку викторины")
async def delete_quiz_icon(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    quiz = await QuizLogic.get_one_by_id(id)
    if not quiz:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Викторина не найдена")
    
    if not quiz.icon_filepath:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="У викторины нет иконки")
    
    await QuizLogic._delete_icon_file(quiz.icon_filepath)
    await QuizLogic.update(id=id, icon_filepath=None)
    
    return {"message": f"Иконка викторины с id={id} удалена"}


# ==================== Вопросы ====================

@router.post("/{quiz_id}/questions", summary="Добавить вопрос в викторину", response_model=QuestionResponse)
async def add_question(
    quiz_id: int = Path(..., gt=0),
    question_data: QuestionCreate = Body(...),
    user: str = Depends(get_current_admin)
):
    return await QuizLogic.create_question(quiz_id=quiz_id, question_data=question_data)


@router.delete("/questions/list", summary="Удалить список вопросов")
async def delete_questions(ids: list[int] = Body(...), user: str = Depends(get_current_admin)):
    return await QuizLogic.delete_questions(ids=ids)


@router.delete("/questions/all", summary="Удалить все вопросы")
async def delete_all_questions(user: str = Depends(get_current_admin)):
    return await QuizLogic.delete_all_questions()


@router.get("/questions/{id}", summary="Получить вопрос по id", response_model=QuestionResponse)
async def get_question_by_id(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    return await QuizLogic.get_question_by_id(id=id)


@router.put("/questions/{id}", summary="Обновить вопрос", response_model=QuestionResponse)
async def update_question(
    id: int = Path(..., gt=0),
    update_data: QuestionUpdate = Body(...),
    user: str = Depends(get_current_admin)
):
    return await QuizLogic.update_question(id=id, update_data=update_data)


@router.delete("/questions/{id}", summary="Удалить вопрос")
async def delete_question(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    return await QuizLogic.delete_question(id=id)

# ==================== Прохождение викторины ====================

@router.post("/start", summary="Начать викторину", response_model=StartQuizResponse)
async def start_quiz(
    request: StartQuizRequest,
    user: str = Depends(get_current_user)
):
    return await QuizLogic.start_quiz(user_id=user.id, quiz_id=request.quiz_id)


@router.get("/attempt/{attempt_id}/current-question", summary="Получить текущий вопрос")
async def get_current_question(
    attempt_id: int = Path(..., gt=0),
    user: str = Depends(get_current_user)
):
    # Проверяем, что попытка принадлежит пользователю
    attempt = await QuizAttemptDAO.get_one_by_id(attempt_id)
    if not attempt or attempt.user_id != user.id:
        from fastapi import HTTPException
        raise HTTPException(status_code=403, detail="Доступ запрещен")
    
    return await QuizLogic.get_current_question(attempt_id=attempt_id)


@router.post("/submit", summary="Отправить ответ", response_model=SubmitAnswerResponse)
async def submit_answer(
    request: SubmitAnswerRequest,
    user: str = Depends(get_current_user)
):
    return await QuizLogic.submit_answer(
        attempt_id=request.attempt_id,
        question_id=request.question_id,
        user_answers=request.user_answers
    )
    
    
@router.get("/attempt/{attempt_id}/results", summary="Получить результаты викторины", response_model=QuizResultResponse)
async def get_quiz_results(
    attempt_id: int = Path(..., gt=0),
    user: str = Depends(get_current_user)
):
    # Проверяем, что попытка принадлежит пользователю
    attempt = await QuizAttemptDAO.get_one_by_id(attempt_id)
    if not attempt or attempt.user_id != user.id:
        from fastapi import HTTPException
        raise HTTPException(status_code=403, detail="Доступ запрещен")
    
    return await QuizLogic.get_quiz_results(attempt_id=attempt_id)


@router.get("/attempts/results", summary="Получить результаты всех викторин", response_model=list[QuizResultResponse])
async def get_quizes_resultes(user: str = Depends(get_current_user)):
    return await QuizLogic.get_user_quiz_results(user_id=user.id)
