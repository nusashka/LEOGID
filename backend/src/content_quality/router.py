from typing import Annotated

from fastapi import APIRouter, Depends, Query

from src.content_quality.logic import get_content_quality
from src.content_quality.schemas import ContentQualityResponse
from src.user.dependencies import get_current_admin


router = APIRouter(
    prefix="/admin/content-quality",
    tags=["Качество контента"],
    dependencies=[Depends(get_current_admin)],
)

ContentId = Annotated[int | None, Query(gt=0, le=2_147_483_647)]


@router.get("", summary="Получить покрытие контентом", response_model=ContentQualityResponse)
async def read_content_quality(
    zoo_id: ContentId = None,
    age_category_id: ContentId = None,
) -> ContentQualityResponse:
    return await get_content_quality(zoo_id, age_category_id)
