from sqlalchemy import ForeignKey, func, Index, Integer, Boolean, Text
from sqlalchemy.orm import relationship, Mapped, mapped_column
from datetime import datetime
from src.database import Base, int_pk
from src.user.models import User
from src.config import settings
from src.classifiers.models import QuestionType, AgeCategory


class Quiz(Base):
    id: Mapped[int_pk]
    title: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    icon_filepath: Mapped[str | None]
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey('agecategories.id', ondelete='SET NULL'),
        nullable=True
    )
    total_questions: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())
    
    # Связи
    age_category: Mapped['AgeCategory'] = relationship('AgeCategory')
    questions: Mapped[list['Question']] = relationship(
        'Question', 
        back_populates='quiz',
        cascade='all, delete-orphan',
        order_by='Question.order'
    )
    attempts: Mapped[list['QuizAttempt']] = relationship(
        'QuizAttempt', 
        back_populates='quiz',
        cascade='all, delete-orphan'
    )
    
    @property
    def icon_url(self):
        """Полный URL до иконки викторины"""
        if self.icon_filepath:
            return f"{settings.QUIZ_ICONS_PATH}/{self.icon_filepath}"
        return None
    
    __table_args__ = (
        Index('ix_quiz_title_trgm', 'title', postgresql_using='gin', 
              postgresql_ops={'title': 'gin_trgm_ops'}),
        Index('ix_quiz_age_category', 'age_category_id'),
        Index('ix_quiz_active', 'is_active'),
    )


from sqlalchemy import JSON, ForeignKey, func, Index, Integer, Boolean, Text
from sqlalchemy.orm import relationship, Mapped, mapped_column
from datetime import datetime
from src.database import Base, int_pk


class Question(Base):
    __tablename__ = "questions"
    
    id: Mapped[int_pk]
    quiz_id: Mapped[int] = mapped_column(
        ForeignKey('quizzes.id', ondelete='CASCADE'),
        nullable=False
    )
    text: Mapped[str] = mapped_column(Text, nullable=False)
    question_type_id: Mapped[int] = mapped_column(
        ForeignKey('questiontypes.id', ondelete='SET NULL'),
        nullable=True
    )
    answers: Mapped[list] = mapped_column(JSON, nullable=False)
    correct_answer: Mapped[str] = mapped_column(Text, nullable=False)
    explanation: Mapped[str | None] = mapped_column(Text)
    hint: Mapped[str | None] = mapped_column(Text)
    points: Mapped[int] = mapped_column(Integer, default=10)
    order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())
    
    # Связи
    quiz: Mapped['Quiz'] = relationship('Quiz', back_populates='questions')
    question_type: Mapped['QuestionType'] = relationship('QuestionType')
    user_answers: Mapped[list['UserAnswer']] = relationship(
        'UserAnswer', 
        back_populates='question',
        cascade='all, delete-orphan'
    )
    
    __table_args__ = (
        Index('ix_question_quiz_order', 'quiz_id', 'order'),
        Index('ix_question_text_trgm', 'text', postgresql_using='gin',
              postgresql_ops={'text': 'gin_trgm_ops'}),
        Index('ix_question_type', 'question_type_id'),
        Index('ix_question_active', 'is_active'),
    )


class QuizAttempt(Base):
    id: Mapped[int_pk]
    user_id: Mapped[int] = mapped_column(
        ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False
    )
    quiz_id: Mapped[int] = mapped_column(
        ForeignKey('quizzes.id', ondelete='CASCADE'),
        nullable=False
    )
    started_at: Mapped[datetime] = mapped_column(
        server_default=func.now(),
        nullable=False
    )
    completed_at: Mapped[datetime | None]
    total_score: Mapped[int] = mapped_column(Integer, default=0)
    correct_answers_count: Mapped[int] = mapped_column(Integer, default=0)
    total_questions_answered: Mapped[int] = mapped_column(Integer, default=0)
    
    # Связи
    user: Mapped['User'] = relationship('User', back_populates='quiz_attempts')
    quiz: Mapped['Quiz'] = relationship('Quiz', back_populates='attempts')
    user_answers: Mapped[list['UserAnswer']] = relationship(
        'UserAnswer', 
        back_populates='attempt',
        cascade='all, delete-orphan',
        order_by='UserAnswer.question_order'
    )
    
    @property
    def is_completed(self) -> bool:
        """Завершена ли викторина"""
        return self.completed_at is not None
    
    @property
    def progress_percentage(self) -> float:
        """Процент прохождения викторины"""
        if self.quiz.total_questions == 0:
            return 0.0
        return (self.total_questions_answered / self.quiz.total_questions) * 100
    
    __table_args__ = (
        Index('ix_quiz_attempt_user_quiz', 'user_id', 'quiz_id'),
        Index('ix_quiz_attempt_completed', 'completed_at'),
        Index('ix_quiz_attempt_user_completed', 'user_id', 'completed_at'),
    )


class UserAnswer(Base):
    __tablename__ = "useranswers"
    
    id: Mapped[int_pk]
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey('quizattempts.id', ondelete='CASCADE'),
        nullable=False
    )
    question_id: Mapped[int] = mapped_column(
        ForeignKey('questions.id', ondelete='CASCADE'),
        nullable=False
    )
    user_answer: Mapped[str] = mapped_column(Text, nullable=False)  # Ответ пользователя
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False)
    points_earned: Mapped[int] = mapped_column(Integer, default=0)
    answered_at: Mapped[datetime] = mapped_column(
        server_default=func.now(),
        nullable=False
    )
    question_order: Mapped[int] = mapped_column(Integer)
    
    # Связи
    attempt: Mapped['QuizAttempt'] = relationship('QuizAttempt', back_populates='user_answers')
    question: Mapped['Question'] = relationship('Question', back_populates='user_answers')
    
    __table_args__ = (
        Index('ix_user_answer_attempt_question', 'attempt_id', 'question_id', unique=True),
        Index('ix_user_answer_attempt_order', 'attempt_id', 'question_order'),
        Index('ix_user_answer_question', 'question_id'),
    )