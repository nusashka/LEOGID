class RBDescription:
    def __init__(
        self,
        id: int | None = None,
        name: str | None = None,
        text: str | None = None,
        animal_id: int | None = None,
        kind_id: int | None = None,
        age_category_id: int | None = None
    ):
        self.id = id
        self.name = name
        self.text = text
        self.animal_id = animal_id
        self.kind_id = kind_id
        self.age_category_id = age_category_id

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "text": self.text,
            "animal_id": self.animal_id,
            "kind_id": self.kind_id,
            "age_category_id": self.age_category_id,
        }
        # Убираем поля со значением None
        return {k: v for k, v in data.items() if v is not None}