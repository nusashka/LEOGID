class RBAudio:
    def __init__(
        self,
        animal_id: int | None = None,
        age_category_id: int | None = None,
        skip: int = 0,
        limit: int = 100
    ):
        self.animal_id = animal_id
        self.age_category_id = age_category_id
        self.skip = skip
        self.limit = limit

    def to_dict(self) -> dict:
        data = {
            "animal_id": self.animal_id,
            "age_category_id": self.age_category_id,
        }
        # Убираем поля со значением None
        return {k: v for k, v in data.items() if v is not None}