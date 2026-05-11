from fastapi import Form
from pydantic import BaseModel, ConfigDict, Field, field_validator
from datetime import datetime
from typing import Optional
from src.classifiers.schemas import ClassifierRead


# ==================== Базовые схемы ====================

class QuizBase(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: Optional[str] = Field(None, max_length=1000)
    age_category_id: Optional[int] = Field(None, gt=0)
    animal_id: int = Field(..., gt=0, description="ID животного") 
    is_active: bool = True



class QuizCreate(QuizBase):
    @classmethod
    def as_form(
        cls,
        title: str = Form(...),
        description: str = Form(None),
        age_category_id: int = Form(None),
        animal_id: int = Form(...), 
        is_active: bool = Form(True)
    ):
        return cls(
            title=title,
            description=description,
            age_category_id=age_category_id,
            animal_id=animal_id, 
            is_active=is_active
        )



class QuizUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=200)
    description: Optional[str] = Field(None, max_length=1000)
    age_category_id: Optional[int] = Field(None, gt=0)
    animal_id: Optional[int] = Field(None, gt=0) 
    is_active: Optional[bool] = None
    
    @classmethod
    def as_form(
        cls,
        title: str = Form(None),
        description: str = Form(None),
        age_category_id: int = Form(None),
        animal_id: int = Form(None), 
        is_active: bool = Form(None)
    ):
        data = {}
        if title is not None and title.strip():
            data['title'] = title
        if description is not None and description.strip():
            data['description'] = description
        if age_category_id is not None:
            data['age_category_id'] = age_category_id
        if animal_id is not None: 
            data['animal_id'] = animal_id
        if is_active is not None:
            data['is_active'] = is_active
        
        if not data:
            return cls()
        return cls(**data)



class QuizResponse(BaseModel):
    id: int
    title: str
    description: Optional[str]
    age_category: Optional[ClassifierRead]
    animal_id: int  
    icon_filepath: Optional[str]
    icon_url: Optional[str]
    total_questions: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)



class QuizList(BaseModel):
    """Для списка викторин (без вложенных объектов)"""
    id: int
    title: str
    description: Optional[str]
    age_category_id: Optional[int]
    animal_id: int  
    icon_filepath: Optional[str]
    icon_url: Optional[str]
    total_questions: int
    is_active: bool
    
    model_config = ConfigDict(from_attributes=True)


# ==================== Схемы для вопросов ====================

class AnswerBase(BaseModel):
    """Базовая схема ответа (используется внутри Question)"""
    text: str = Field(..., min_length=1, max_length=500)
    is_correct: bool = False


class AnswerCreate(AnswerBase):
    """Схема для создания ответа"""
    pass


class AnswerResponse(BaseModel):
    """Схема для ответа в ответе API"""
    id: int
    text: str
    is_correct: bool
    order: int
    
    model_config = ConfigDict(from_attributes=True)


class QuestionBase(BaseModel):
    """Базовая схема вопроса"""
    text: str = Field(..., min_length=3, max_length=1000, description="Текст вопроса")
    question_type_id: int = Field(..., gt=0, description="ID типа вопроса")
    answers: list[str] = Field(..., min_length=2, max_length=10, description="Варианты ответов")
    correct_answers: list[str] = Field(..., min_length=1, description="Правильный ответ")
    explanation: Optional[str] = Field(None, max_length=2000, description="Пояснение")
    hint: Optional[str] = Field(None, max_length=500, description="Подсказка")
    points: int = Field(10, ge=1, le=100, description="Баллы")
    order: int = Field(0, description="Порядок")
    is_active: bool = Field(True, description="Активен")


class QuestionCreate(QuestionBase):
    @field_validator('correct_answers')
    @classmethod
    def validate_correct_answers(cls, v, info):
        answers = info.data.get('answers', [])
        if answers:
            invalid = [answer for answer in v if answer not in answers]
            if invalid:
                raise ValueError('Все правильные ответы должны быть в списке вариантов')
        return v


class QuestionUpdate(BaseModel):
    """Схема для обновления вопроса"""
    text: Optional[str] = Field(None, min_length=3, max_length=1000)
    question_type_id: Optional[int] = Field(None, gt=0)
    answers: Optional[list[str]] = Field(None, min_length=2, max_length=10)
    correct_answers: Optional[list[str]] = Field(None, min_length=1)
    explanation: Optional[str] = Field(None, max_length=2000)
    hint: Optional[str] = Field(None, max_length=500)
    points: Optional[int] = Field(None, ge=1, le=100)
    order: Optional[int] = None
    is_active: Optional[bool] = None
    
    @field_validator('correct_answers')
    @classmethod
    def validate_correct_answers(cls, v, info):
        if v is not None:
            answers = info.data.get('answers', [])
            if answers:
                invalid = [answer for answer in v if answer not in answers]
                if invalid:
                    raise ValueError('Все правильные ответы должны быть в списке вариантов')
        return v


class QuestionResponse(BaseModel):
    """Схема для ответа с вопросом"""
    id: int
    quiz_id: int
    text: str
    question_type: Optional[ClassifierRead]
    answers: list[str]  # Варианты ответов
    correct_answers: list[str]  # Правильный ответ
    explanation: Optional[str]
    hint: Optional[str]
    points: int
    order: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)


class QuestionForUser(BaseModel):
    """Схема вопроса для пользователя (без правильного ответа)"""
    id: int
    text: str
    question_type: ClassifierRead
    answers: list[str]  # Только варианты, без правильного
    points: int
    order: int
    
    model_config = ConfigDict(from_attributes=True)
        

# ==================== Схемы для прохождения викторины ====================

class StartQuizRequest(BaseModel):
    quiz_id: int = Field(..., gt=0)


class StartQuizResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    quiz_title: str
    total_questions: int
    started_at: datetime


class SubmitAnswerRequest(BaseModel):
    """Схема для отправки ответа пользователем"""
    attempt_id: int = Field(..., gt=0)
    question_id: int = Field(..., gt=0)
    user_answers: list[str] = Field(..., min_length=1, description="Ответ пользователя")


class SubmitAnswerResponse(BaseModel):
    """Схема ответа после отправки"""
    is_correct: bool
    points_earned: int
    explanation: Optional[str]
    hint: Optional[str]
    correct_answers_text: Optional[list[str]]
    next_question: Optional[QuestionForUser]
    is_completed: bool
    progress: float
    total_score: int
    correct_answers_count: int


class QuizAttemptResponse(BaseModel):
    id: int
    quiz_id: int
    # quiz_title: str
    started_at: datetime
    completed_at: Optional[datetime]
    total_score: int
    correct_answers_count: int
    total_questions_answered: int
    is_completed: bool
    progress_percentage: float
    
    model_config = ConfigDict(from_attributes=True)


class QuizResultResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    quiz_title: str
    total_questions: int
    correct_answers_count: int
    total_score: int
    max_possible_score: int
    completed_at: datetime
    answers: list['UserAnswerDetail']
    
    model_config = ConfigDict(from_attributes=True)


class UserAnswerDetail(BaseModel):
    question_id: int
    question_text: str
    user_answers: Optional[list[str]]
    correct_answers: list[str]
    is_correct: bool
    points_earned: int
    explanation: Optional[str]


class UploadQuizIconResponse(BaseModel):
    icon_filepath: str
    message: str = "Иконка викторины успешно загружена"


# Для решения циклических импортов
SubmitAnswerResponse.model_rebuild()
QuizResultResponse.model_rebuild()
