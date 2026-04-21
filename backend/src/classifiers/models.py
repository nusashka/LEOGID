from src.database import Base, int_pk, str_uniq
from sqlalchemy.orm import Mapped, relationship
from sqlalchemy import CheckConstraint, Index
from src.quiz.models import Quiz, Question


class ClassifierBase(Base):
    __abstract__ = True
    
    id: Mapped[int_pk]
    code: Mapped[str_uniq]
    name: Mapped[str | None]
    description: Mapped[str | None]


class AgeCategory(ClassifierBase):
    __table_args__ = (
        CheckConstraint("code ~ '^[0-9]+$'", name="ck_age_category_code_numeric"),
    )
    users: Mapped[list["User"]] = relationship(back_populates="age_category")
    quizzes: Mapped[list["Quiz"]] = relationship(back_populates="age_category")


class City(ClassifierBase):
    ...


class Street(ClassifierBase):
    ...


class House(ClassifierBase):
    ...
    

class Kind(ClassifierBase):
    name: Mapped[str | None]
    
    __table_args__ = (
        Index(
            'ix_kind_name_trgm',
            'name',
            postgresql_using='gin',
            postgresql_ops={'name': 'gin_trgm_ops'}
        ),
        Index(
            'ix_kind_name_lower',
            'name',
            postgresql_ops={'name': 'text_pattern_ops'}
        )
    )


class QuestionType(ClassifierBase):
    questions: Mapped[list["Question"]] = relationship(back_populates="question_type")
    
    __table_args__ = (
        Index('ix_question_type_code', 'code'),
    )