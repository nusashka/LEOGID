class RBCharacteristic:
    def __init__(
        self,
        id: int | None = None,
        name: str | None = None,
        zoo_id: int | None = None,
        include_global: bool = True,
    ):
        self.id = id
        self.name = name
        self.zoo_id = zoo_id
        self.include_global = include_global

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "zoo_id": self.zoo_id,
            "include_global": self.include_global,
        }
        return {k: v for k, v in data.items() if v is not None}
