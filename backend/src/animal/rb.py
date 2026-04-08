class RBAnimal:
    def __init__(
        self,
        id: int | None = None,
        kind_id: str | None = None,
        name: str | None = None,
        zoo_id: int | None = None
    ):
        self.id = id
        self.kind = kind_id
        self.name = name
        self.zoo_id = zoo_id

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "kind_id": self.kind,
            "name": self.name,
            "zoo_id": self.zoo_id
        }
        # Убираем поля со значением None
        return {k: v for k, v in data.items() if v is not None}