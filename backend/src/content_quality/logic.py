from pathlib import Path
from stat import S_ISREG

from sqlalchemy import and_, func, select, true
from sqlalchemy.orm import aliased
from starlette.concurrency import run_in_threadpool

from src.animal.model import Animal
from src.audio.model import Audio
from src.classifiers.models import AgeCategory
from src.config import settings
from src.content_quality.schemas import AgeOption, ContentQualityResponse, ContentQualityRow, ZooOption
from src.database import async_session_maker
from src.description.model import Description
from src.quiz.models import Question, Quiz
from src.zoo.model import Zoo


def _coverage_query(zoo_id: int | None, age_category_id: int | None):
    question_counts = (
        select(Question.quiz_id, func.count().label("question_count"))
        .join(Quiz, Quiz.id == Question.quiz_id)
        .where(Quiz.is_active.is_(True), Question.is_active.is_(True))
        .group_by(Question.quiz_id)
    )
    if zoo_id is not None:
        question_counts = question_counts.join(Animal, Animal.id == Quiz.animal_id).where(
            Animal.zoo_id == zoo_id
        )
    if age_category_id is not None:
        question_counts = question_counts.where(Quiz.age_category_id == age_category_id)
    counts = question_counts.subquery()

    animal_description = aliased(Description)
    kind_description = aliased(Description)
    query = (
        select(
            Animal.id.label("animal_id"),
            Animal.name.label("animal_name"),
            Animal.kind_id,
            Animal.zoo_id,
            AgeCategory.id.label("age_category_id"),
            Quiz.id.label("quiz_id"),
            Quiz.is_active.label("quiz_is_active"),
            func.coalesce(counts.c.question_count, 0).label("active_questions"),
            animal_description.id.label("animal_description_id"),
            animal_description.text.op("~")("[^[:space:]\u00a0]").label("animal_has_text"),
            kind_description.id.label("kind_description_id"),
            kind_description.text.op("~")("[^[:space:]\u00a0]").label("kind_has_text"),
            Audio.id.label("audio_id"),
            Audio.audio_filepath,
        )
        .select_from(Animal)
        .join(Zoo, Zoo.id == Animal.zoo_id)
        .join(AgeCategory, true())
        .outerjoin(Quiz, and_(Quiz.animal_id == Animal.id, Quiz.age_category_id == AgeCategory.id))
        .outerjoin(counts, counts.c.quiz_id == Quiz.id)
        .outerjoin(
            animal_description,
            and_(
                animal_description.animal_id == Animal.id,
                animal_description.age_category_id == AgeCategory.id,
            ),
        )
        .outerjoin(
            kind_description,
            and_(
                kind_description.animal_id.is_(None),
                kind_description.kind_id == Animal.kind_id,
                kind_description.age_category_id == AgeCategory.id,
            ),
        )
        .outerjoin(Audio, and_(Audio.animal_id == Animal.id, Audio.age_category_id == AgeCategory.id))
        .order_by(Zoo.name, Zoo.id, Animal.name, Animal.id, func.length(AgeCategory.code), AgeCategory.code)
    )
    if zoo_id is not None:
        query = query.where(Animal.zoo_id == zoo_id)
    if age_category_id is not None:
        query = query.where(AgeCategory.id == age_category_id)
    return query


def _available_audio_files(filepaths: set[str]) -> set[str]:
    directory = settings.UPLOAD_DIR_PATH / settings.AUDIO_FILES_DIR
    public_prefix = f"uploads/{settings.AUDIO_FILES_DIR}/"
    filenames = {
        value: value.removeprefix(f"/{public_prefix}" if value.startswith("/") else public_prefix)
        for value in filepaths
    }
    available_names = set()
    for filename in set(filenames.values()):
        # Public paths and bare filenames must stay directly inside the audio directory.
        if not filename.strip() or Path(filename).name != filename or filename in {".", ".."}:
            continue
        try:
            file_info = (directory / filename).stat(follow_symlinks=False)
        except (OSError, ValueError):
            continue
        if S_ISREG(file_info.st_mode) and file_info.st_size > 0:
            available_names.add(filename)
    return {value for value, filename in filenames.items() if filename in available_names}


async def get_content_quality(
    zoo_id: int | None, age_category_id: int | None
) -> ContentQualityResponse:
    async with async_session_maker() as session:
        zoos = (await session.execute(select(Zoo.id, Zoo.name).order_by(Zoo.name, Zoo.id))).all()
        ages = (await session.execute(
            select(AgeCategory.id, AgeCategory.code, AgeCategory.name)
            .order_by(func.length(AgeCategory.code), AgeCategory.code)
        )).all()
        records = (await session.execute(_coverage_query(zoo_id, age_category_id))).all()

    filepaths = {record.audio_filepath for record in records if record.audio_filepath}
    audio_files = await run_in_threadpool(_available_audio_files, filepaths) if filepaths else set()
    rows = []
    for record in records:
        has_description = bool(record.animal_has_text or record.kind_has_text)
        if record.animal_has_text or (record.animal_description_id is not None and not record.kind_has_text):
            description_id, description_source = record.animal_description_id, "animal"
        elif record.kind_description_id is not None:
            description_id, description_source = record.kind_description_id, "kind"
        else:
            description_id, description_source = None, None

        count = record.active_questions
        rows.append(ContentQualityRow(
            animal_id=record.animal_id,
            animal_name=record.animal_name,
            kind_id=record.kind_id,
            zoo_id=record.zoo_id,
            age_category_id=record.age_category_id,
            quiz_id=record.quiz_id,
            quiz_is_active=record.quiz_is_active,
            active_questions=count,
            question_status="ready" if count >= 5 else "insufficient" if count else "none",
            description_id=description_id,
            description_source=description_source,
            has_description=has_description,
            audio_id=record.audio_id,
            has_playable_audio=record.audio_filepath in audio_files,
        ))

    return ContentQualityResponse(
        zoos=[ZooOption(id=zoo.id, name=zoo.name) for zoo in zoos],
        age_categories=[AgeOption(id=age.id, code=age.code, name=age.name) for age in ages],
        rows=rows,
    )
