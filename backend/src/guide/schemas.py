from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, TypeAdapter


MAX_QUESTION_LENGTH = 240


class ByTopic(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    topic_id: str = Field(pattern=r"^(overview|diet|habitat|lifespan|weight|tail|fact:[1-9][0-9]{0,9})$")


class ByQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=MAX_QUESTION_LENGTH)]


GuideRequest = ByTopic | ByQuestion
request_adapter = TypeAdapter(GuideRequest)


class GuideSuggestion(BaseModel):
    id: str
    question: str


class GuideSuggestions(BaseModel):
    status: Literal["ready", "insufficient_material", "age_required"]
    suggestions: list[GuideSuggestion] = Field(default_factory=list)


class GuideSource(BaseModel):
    kind: Literal["description", "characteristic"]
    id: int
    title: str
    excerpt: str
    unit: str | None = None


class GuideAnswer(BaseModel):
    status: Literal["answered"] = "answered"
    mode: Literal["extractive", "model_ranked"]
    answer: str
    source: GuideSource
    model_unavailable: bool = False


class GuideNoAnswer(BaseModel):
    status: Literal["insufficient_material", "age_required"]
