class RBPhoto:
    def __init__(
        self,
        id: int | None = None,
        filename: str | None = None,
        file_path: str | None = None,
        description: str | None = None,
        content_type: str | None = None,
        object_id: int | None = None,
    ):
        self.id = id
        self.filename = filename
        self.file_path = file_path
        self.description = description
        self.content_type = content_type
        self.object_id = object_id

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "filename": self.filename,
            "file_path": self.file_path,
            "description": self.description,
            "content_type": self.content_type,
            "object_id": self.object_id
        }
        return {k: v for k, v in data.items() if v is not None}