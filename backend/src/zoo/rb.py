class RBZoo:
    def __init__(
        self,
        id: int | None = None,
        name: str | None = None,
        phone_num: str | None = None,
        contact_info: dict | None = None,
        description: str | None = None,
        city_id: int | None = None,
        street_id: int | None = None,
        house_id: int | None = None,
        icon_filename: str | None = None,
    ):
        self.id = id
        self.name = name
        self.phone_num = phone_num
        self.contact_info = contact_info
        self.description = description
        self.city_id = city_id
        self.street_id = street_id
        self.house_id = house_id
        self.icon_filename = icon_filename

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "phone_num": self.phone_num,
            "contact_info": self.contact_info,
            "description": self.description,
            "city_id": self.city_id,
            "street_id": self.street_id,
            "house_id": self.house_id,
            "icon_filename": self.icon_filename,
        }
        # Убираем поля со значением None
        return {k: v for k, v in data.items() if v is not None}