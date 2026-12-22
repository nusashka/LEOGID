from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Request
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError

from src.guide.evidence import candidates_for, question_topic, suggestions_for
from src.guide.limits import WindowLimit
from src.guide.provider import rank_candidates
from src.guide.repository import load_material
from src.guide.schemas import (
    ByQuestion,
    ByTopic,
    GuideAnswer,
    GuideNoAnswer,
    GuideRequest,
    GuideSuggestions,
    request_adapter,
)
from src.user.dependencies import get_current_user
from src.user.models import User


class PrivateGuideRoute(APIRoute):
    def get_route_handler(self):
        handle = super().get_route_handler()

        async def route(request: Request):
            try:
                response = await handle(request)
            except HTTPException as error:
                headers = {**(error.headers or {}), "Cache-Control": "no-store"}
                raise HTTPException(error.status_code, error.detail, headers) from None
            except RequestValidationError:
                raise HTTPException(422, "Некорректный запрос", headers={"Cache-Control": "no-store"}) from None
            except (SQLAlchemyError, OSError):
                raise HTTPException(503, "Гид временно недоступен", headers={"Cache-Control": "no-store"}) from None
            response.headers["Cache-Control"] = "no-store"
            return response

        return route


router = APIRouter(prefix="/guide/animals", tags=["Гид по животным"], route_class=PrivateGuideRoute)
_limit = WindowLimit(maximum=120, seconds=60)
_max_body_bytes = 4096

AnimalId = Annotated[int, Path(gt=0, le=2_147_483_647)]
Visitor = Annotated[User, Depends(get_current_user)]


def _limit_request() -> None:
    if retry_after := _limit.take():
        raise HTTPException(429, "Слишком много запросов к гиду", headers={"Retry-After": str(retry_after)})


async def _read_question(request: Request) -> GuideRequest:
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
        raise HTTPException(415, "Ожидается запрос в формате JSON")

    # FastAPI's default validation response can echo the original input.
    body = bytearray()
    async for chunk in request.stream():
        if len(chunk) + len(body) > _max_body_bytes:
            raise HTTPException(413, "Запрос слишком длинный")
        body.extend(chunk)
    try:
        return request_adapter.validate_json(body)
    except ValidationError:
        raise HTTPException(422, "Укажите один вопрос или выберите готовый") from None


@router.get("/{animal_id}/suggestions", response_model=GuideSuggestions)
async def get_suggestions(animal_id: AnimalId, visitor: Visitor) -> GuideSuggestions:
    _limit_request()
    if not visitor.age_category_id:
        return GuideSuggestions(status="age_required")
    material = await load_material(animal_id, visitor.age_category_id)
    if material is None:
        raise HTTPException(404, "Животное не найдено")
    suggestions = suggestions_for(material)
    return GuideSuggestions(status="ready" if suggestions else "insufficient_material", suggestions=suggestions)


@router.post(
    "/{animal_id}/ask",
    response_model=GuideAnswer | GuideNoAnswer,
    openapi_extra={"requestBody": {"required": True, "content": {"application/json": {
        "schema": {"oneOf": [ByTopic.model_json_schema(), ByQuestion.model_json_schema()]},
    }}}},
)
async def ask(animal_id: AnimalId, request: Request, visitor: Visitor) -> GuideAnswer | GuideNoAnswer:
    _limit_request()
    query = await _read_question(request)
    if not visitor.age_category_id:
        return GuideNoAnswer(status="age_required")
    material = await load_material(animal_id, visitor.age_category_id)
    if material is None:
        raise HTTPException(404, "Животное не найдено")
    topic = query.topic_id if isinstance(query, ByTopic) else question_topic(query.question, material)
    candidates = candidates_for(topic, material)
    if not candidates:
        return GuideNoAnswer(status="insufficient_material")

    index, unavailable = await rank_candidates(topic, candidates)
    model_ranked = index is not None and 0 <= index < len(candidates)
    source = candidates[index if index is not None and model_ranked else 0].source
    return GuideAnswer(
        mode="model_ranked" if model_ranked else "extractive",
        answer=source.excerpt,
        source=source,
        model_unavailable=unavailable or (index is not None and not model_ranked),
    )
