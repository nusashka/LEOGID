class RBAnimal:
    def __init__(
        self,
        id: int | None = None,
        kind: str | None = None,
        name: str | None = None,
        description: dict | None = None,
        description_short: str | None = None,
        zoo_id: int | None = None,
        icon_filepath: str | None = None,
    ):
        self.id = id
        self.kind = kind
        self.name = name
        self.description = description
        self.description_short = description_short
        self.zoo_id = zoo_id
        self.icon_filepath = icon_filepath

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "kind": self.kind,
            "name": self.name,
            "description": self.description,
            "description_short": self.description_short,
            "zoo_id": self.zoo_id,
            "icon_filepath": self.icon_filepath,
        }
        # Убираем поля со значением None
        return {k: v for k, v in data.items() if v is not None}