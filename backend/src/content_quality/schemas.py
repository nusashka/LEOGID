from typing import Literal

from pydantic import BaseModel


class ZooOption(BaseModel):
    id: int
    name: str


class AgeOption(BaseModel):
    id: int
    code: str
    name: str | None


class ContentQualityRow(BaseModel):
    animal_id: int
    animal_name: str
    kind_id: int
    zoo_id: int
    age_category_id: int
    quiz_id: int | None
    quiz_is_active: bool | None
    active_questions: int
    question_status: Literal["none", "insufficient", "ready"]
    description_id: int | None
    description_source: Literal["animal", "kind"] | None
    has_description: bool
    audio_id: int | None
    has_playable_audio: bool


class ContentQualityResponse(BaseModel):
    zoos: list[ZooOption]
    age_categories: list[AgeOption]
    rows: list[ContentQualityRow]
