class RBQuiz:
    def __init__(
        self,
        id: int | None = None,
        title: str | None = None,
        age_category_id: int | None = None,
        animal_id: int | None = None, 
        is_active: bool | None = None
    ):
        self.id = id
        self.title = title
        self.age_category_id = age_category_id
        self.animal_id = animal_id 
        self.is_active = is_active


    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "title": self.title,
            "age_category_id": self.age_category_id,
            "animal_id": self.animal_id, 
            "is_active": self.is_active
        }
        return {k: v for k, v in data.items() if v is not None}


class RBQuestion:
    def __init__(
        self,
        id: int | None = None,
        quiz_id: int | None = None,
        question_type_id: int | None = None,
        is_active: bool | None = None
    ):
        self.id = id
        self.quiz_id = quiz_id
        self.question_type_id = question_type_id
        self.is_active = is_active

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "quiz_id": self.quiz_id,
            "question_type_id": self.question_type_id,
            "is_active": self.is_active
        }
        return {k: v for k, v in data.items() if v is not None}


class RBQuizAttempt:
    def __init__(
        self,
        user_id: int | None = None,
        quiz_id: int | None = None,
        is_completed: bool | None = None
    ):
        self.user_id = user_id
        self.quiz_id = quiz_id
        self.is_completed = is_completed

    def to_dict(self) -> dict:
        data = {
            "user_id": self.user_id,
            "quiz_id": self.quiz_id
        }
        if self.is_completed is not None:
            data["completed_at"] = None if not self.is_completed else ...
        return {k: v for k, v in data.items() if v is not None and v != ...}