import asyncio
from collections.abc import Sequence

from sqlalchemy import and_, or_, select
from sqlalchemy.orm import configure_mappers

from src.animal.model import Animal
from src.audio.model import Audio
from src.characteristic.model import AnimalCharacteristic, Characteristic
from src.classifiers.models import AgeCategory, City, House, Kind, QuestionType, Street
from src.config import settings
from src.database import async_session_maker
from src.description.model import Description
from src.quiz.models import Question, Quiz, QuizAttempt, UserAnswer
from src.user.models import User, UserDevice
from src.userSessions.model import UserSession
from src.verification.model import Verification
from src.zoo.model import Zoo

from scrypts.seed_media import ensure_seed_media


AGE_COPY = {
    0: {
        "label": "младших гостей",
        "tone": "коротко и простыми словами",
    },
    1: {
        "label": "любознательных школьников",
        "tone": "с понятными фактами и наблюдениями",
    },
    2: {
        "label": "исследователей природы",
        "tone": "с деталями о поведении и среде обитания",
    },
    3: {
        "label": "подростков",
        "tone": "с акцентом на биологию и охрану вида",
    },
}

ZOO_SPECS = [
    {
        "name": 'Зоопарк "Томский"',
        "city": "Томск",
        "phone": "73822901234",
        "site": "https://tomsk-zoo.example.org",
        "email": "info@tomsk-zoo.example.org",
        "description": "Городской зоопарк с сибирскими и экзотическими животными, учебными маршрутами и семейными экскурсиями.",
        "lat": 56.4846,
        "lon": 84.9482,
        "slug": "tomsk",
    },
    {
        "name": 'Зоопарк "Сибирский простор"',
        "city": "Новосибирск",
        "phone": "73832904567",
        "site": "https://siberian-prostor.example.org",
        "email": "hello@siberian-prostor.example.org",
        "description": "Большой зоопарк с просторными вольерами, программами сохранения редких кошек и северных птиц.",
        "lat": 55.0596,
        "lon": 82.9360,
        "slug": "siberian-prostor",
    },
    {
        "name": 'Парк животных "Енисей"',
        "city": "Красноярск",
        "phone": "73912907654",
        "site": "https://enisey-zoo.example.org",
        "email": "visit@enisey-zoo.example.org",
        "description": "Парк у лесной зоны, где гости знакомятся с животными тайги, саванны и влажных тропиков.",
        "lat": 56.0106,
        "lon": 92.8526,
        "slug": "enisey",
    },
    {
        "name": 'Зоопарк "Уральский"',
        "city": "Екатеринбург",
        "phone": "73432901122",
        "site": "https://ural-zoo.example.org",
        "email": "office@ural-zoo.example.org",
        "description": "Компактный городской зоопарк с образовательными квестами и коллекцией животных разных климатических зон.",
        "lat": 56.8389,
        "lon": 60.6057,
        "slug": "ural",
    },
    {
        "name": 'Зооботанический сад "Казанский"',
        "city": "Казань",
        "phone": "78432903456",
        "site": "https://kazan-zoo.example.org",
        "email": "contact@kazan-zoo.example.org",
        "description": "Сад с историческими павильонами, ботаническими коллекциями и маршрутами по животным Евразии и Африки.",
        "lat": 55.7961,
        "lon": 49.1064,
        "slug": "kazan",
    },
    {
        "name": 'Зоопарк "Столичный"',
        "city": "Москва",
        "phone": "74959001234",
        "site": "https://capital-zoo.example.org",
        "email": "info@capital-zoo.example.org",
        "description": "Крупный просветительский центр с редкими видами, детскими лекциями и современными экспозициями.",
        "lat": 55.7616,
        "lon": 37.5770,
        "slug": "capital",
    },
    {
        "name": 'Зоопарк "Северная гавань"',
        "city": "Санкт-Петербург",
        "phone": "78129007654",
        "site": "https://northern-harbor.example.org",
        "email": "hello@northern-harbor.example.org",
        "description": "Зоопарк с северным характером, птичьими экспозициями и программами о приспособлениях к холоду.",
        "lat": 59.9516,
        "lon": 30.3083,
        "slug": "northern-harbor",
    },
    {
        "name": 'Зоопарк "Иртыш"',
        "city": "Омск",
        "phone": "73812904567",
        "site": "https://irtysh-zoo.example.org",
        "email": "visit@irtysh-zoo.example.org",
        "description": "Семейный зоопарк с маршрутами о степных и лесных животных, их следах, питании и повадках.",
        "lat": 54.9914,
        "lon": 73.3645,
        "slug": "irtysh",
    },
    {
        "name": 'Зоопарк "Волжская дуга"',
        "city": "Самара",
        "phone": "78462908877",
        "site": "https://volga-arc.example.org",
        "email": "info@volga-arc.example.org",
        "description": "Зоопарк на волжском маршруте с яркими птицами, копытными и интерактивными занятиями для детей.",
        "lat": 53.1959,
        "lon": 50.1002,
        "slug": "volga-arc",
    },
    {
        "name": 'Зоопарк "Приморский берег"',
        "city": "Владивосток",
        "phone": "74232902211",
        "site": "https://primorye-zoo.example.org",
        "email": "contact@primorye-zoo.example.org",
        "description": "Приморский парк животных с дальневосточными видами, морскими птицами и природоохранными занятиями.",
        "lat": 43.1155,
        "lon": 131.8855,
        "slug": "primorye",
    },
]

KIND_SPECS = {
    "Амурский тигр": {
        "slug": "amur-tiger",
        "short": "редкий дальневосточный хищник с мощными лапами и густой зимней шерстью",
        "habitat": "кедрово-широколиственные леса Дальнего Востока",
        "diet": "кабанами, оленями и другой крупной добычей",
        "feature": "полосы у каждого тигра расположены по-своему, как отпечатки пальцев",
        "conservation": "вид охраняют от браконьерства и потери лесов",
        "wrong": ["Лев", "Панда"],
        "traits": ["полосатая шерсть", "мощные лапы"],
        "wrong_traits": ["длинная шея", "розовые перья"],
        "stats": (220, 105, 60, 18),
    },
    "Бурый медведь": {
        "slug": "brown-bear",
        "short": "крупный всеядный зверь, который хорошо чувствует запахи и быстро набирает жир к зиме",
        "habitat": "лесные районы Европы, Азии и Северной Америки",
        "diet": "ягодами, рыбой, насекомыми, корнями и иногда мясом",
        "feature": "перед зимой медведь уходит в берлогу и расходует накопленный жир",
        "conservation": "для медведей важны большие спокойные лесные территории",
        "wrong": ["Фламинго", "Кенгуру"],
        "traits": ["сильное обоняние", "зимняя спячка"],
        "wrong_traits": ["копыта", "сумка на животе"],
        "stats": (320, 135, 50, 28),
    },
    "Волк": {
        "slug": "wolf",
        "short": "социальный хищник семейства псовых, который живет стаей и много общается голосом",
        "habitat": "леса, степи, тундра и горные районы Северного полушария",
        "diet": "копытными, зайцами, грызунами и падалью",
        "feature": "вой помогает стае держать связь на большом расстоянии",
        "conservation": "волки поддерживают равновесие в природных сообществах",
        "wrong": ["Капибара", "Жираф"],
        "traits": ["жизнь в стае", "развитое обоняние"],
        "wrong_traits": ["розовое оперение", "хобот"],
        "stats": (55, 85, 60, 14),
    },
    "Рысь": {
        "slug": "lynx",
        "short": "лесная кошка с кисточками на ушах, широкими лапами и очень тихой походкой",
        "habitat": "северные и горные леса Евразии",
        "diet": "зайцами, птицами и мелкими копытными",
        "feature": "широкие лапы помогают рыси идти по рыхлому снегу",
        "conservation": "рыси нужны непрерывные леса и достаточно добычи",
        "wrong": ["Слон", "Пингвин"],
        "traits": ["кисточки на ушах", "широкие лапы"],
        "wrong_traits": ["полосатые копыта", "длинный хобот"],
        "stats": (25, 65, 50, 17),
    },
    "Полярная сова": {
        "slug": "snowy-owl",
        "short": "северная птица с белым оперением, острым зрением и почти бесшумным полетом",
        "habitat": "арктическая тундра и открытые северные пространства",
        "diet": "леммингами, мышевидными грызунами и птицами",
        "feature": "светлое оперение помогает маскироваться на снегу",
        "conservation": "численность сов зависит от состояния тундры и количества леммингов",
        "wrong": ["Зебра", "Орангутан"],
        "traits": ["белое оперение", "острое зрение"],
        "wrong_traits": ["копыта", "длинная шея"],
        "stats": (2, 60, 80, 10),
    },
    "Лось": {
        "slug": "moose",
        "short": "самый крупный олень с длинными ногами, широкими копытами и большими рогами у самцов",
        "habitat": "северные леса, болота и поймы рек",
        "diet": "ветками, листьями, корой и водными растениями",
        "feature": "лось отлично плавает и может доставать растения под водой",
        "conservation": "лосю нужны леса с болотами и спокойными местами для кормежки",
        "wrong": ["Панда", "Фламинго"],
        "traits": ["широкие рога", "длинные ноги"],
        "wrong_traits": ["хищные когти", "сумка"],
        "stats": (500, 210, 55, 20),
    },
    "Лев": {
        "slug": "lion",
        "short": "крупная кошка саванны, у самцов которой часто бывает заметная грива",
        "habitat": "африканские саванны и открытые редколесья",
        "diet": "антилопами, зебрами, буйволами и другой крупной добычей",
        "feature": "львы живут прайдами, где несколько животных охотятся и защищают территорию вместе",
        "conservation": "львам угрожают потеря местообитаний и конфликты с человеком",
        "wrong": ["Полярная сова", "Капибара"],
        "traits": ["грива у самцов", "жизнь в прайде"],
        "wrong_traits": ["длинная шея", "перепонки на крыльях"],
        "stats": (190, 120, 80, 16),
    },
    "Жираф": {
        "slug": "giraffe",
        "short": "самое высокое наземное животное с длинной шеей и пятнистой окраской",
        "habitat": "африканские саванны и редколесья",
        "diet": "листьями акаций и других высоких деревьев",
        "feature": "длинная шея помогает жирафу доставать листья выше большинства травоядных",
        "conservation": "жирафам важны большие участки саванны с деревьями",
        "wrong": ["Волк", "Пингвин"],
        "traits": ["длинная шея", "пятнистая окраска"],
        "wrong_traits": ["хобот", "густая белая шерсть"],
        "stats": (900, 520, 55, 25),
    },
    "Слон": {
        "slug": "elephant",
        "short": "крупнейшее наземное млекопитающее с хоботом, бивнями и очень хорошей памятью",
        "habitat": "саванны, леса и речные долины Африки и Азии",
        "diet": "травой, листьями, корой, плодами и ветками",
        "feature": "хобот помогает слону пить, дышать, брать предметы и общаться",
        "conservation": "слонов охраняют от браконьерства и сокращения миграционных путей",
        "wrong": ["Рысь", "Фламинго"],
        "traits": ["хобот", "большие уши"],
        "wrong_traits": ["полосатая шерсть", "сумка"],
        "stats": (4500, 320, 40, 60),
    },
    "Зебра": {
        "slug": "zebra",
        "short": "полосатое копытное саванны, которое держится группами и быстро бегает",
        "habitat": "африканские саванны, степи и открытые равнины",
        "diet": "травой и жесткими злаками",
        "feature": "рисунок полос у каждой зебры индивидуален",
        "conservation": "зебрам нужны открытые пастбища и безопасные маршруты к воде",
        "wrong": ["Орангутан", "Полярная сова"],
        "traits": ["черно-белые полосы", "копыта"],
        "wrong_traits": ["хобот", "кисточки на ушах"],
        "stats": (320, 140, 65, 25),
    },
    "Пингвин": {
        "slug": "penguin",
        "short": "морская птица, которая не летает, зато отлично плавает с помощью крыльев-ласт",
        "habitat": "морские побережья и острова Южного полушария",
        "diet": "рыбой, крилем и кальмарами",
        "feature": "пингвин использует крылья как ласты и быстро маневрирует под водой",
        "conservation": "пингвинам угрожают загрязнение моря и изменение рыбных запасов",
        "wrong": ["Лось", "Лев"],
        "traits": ["крылья-ласты", "плавание под водой"],
        "wrong_traits": ["длинная шея", "бивни"],
        "stats": (30, 90, 12, 20),
    },
    "Фламинго": {
        "slug": "flamingo",
        "short": "длинноногая птица с розовым оперением и клювом-фильтром",
        "habitat": "соленые озера, лагуны и мелководья",
        "diet": "мелкими рачками, водорослями и планктоном",
        "feature": "розовый цвет появляется из-за пигментов в пище",
        "conservation": "фламинго важны чистые мелководья и спокойные места гнездования",
        "wrong": ["Бурый медведь", "Слон"],
        "traits": ["розовое оперение", "длинные ноги"],
        "wrong_traits": ["грива", "полосатая шерсть"],
        "stats": (3, 125, 60, 30),
    },
    "Капибара": {
        "slug": "capybara",
        "short": "самый крупный грызун в мире, спокойный полуводный житель Южной Америки",
        "habitat": "берега рек, болот и озер Южной Америки",
        "diet": "травой, водными растениями и корой",
        "feature": "капибара хорошо плавает и может прятаться в воде",
        "conservation": "ей нужны чистые водоемы и заросшие берега",
        "wrong": ["Амурский тигр", "Полярная сова"],
        "traits": ["полуводный образ жизни", "крупные резцы"],
        "wrong_traits": ["хобот", "розовые перья"],
        "stats": (55, 60, 35, 12),
    },
    "Орангутан": {
        "slug": "orangutan",
        "short": "крупная человекообразная обезьяна, большую часть жизни проводящая на деревьях",
        "habitat": "тропические леса Борнео и Суматры",
        "diet": "фруктами, листьями, корой, насекомыми и яйцами птиц",
        "feature": "длинные руки помогают орангутану передвигаться по кронам деревьев",
        "conservation": "главная угроза виду - исчезновение тропических лесов",
        "wrong": ["Зебра", "Пингвин"],
        "traits": ["длинные руки", "жизнь на деревьях"],
        "wrong_traits": ["копыта", "хобот"],
        "stats": (75, 135, 6, 45),
    },
    "Кенгуру": {
        "slug": "kangaroo",
        "short": "австралийское сумчатое животное с сильными задними ногами и длинным хвостом",
        "habitat": "австралийские равнины, кустарники и редколесья",
        "diet": "травой, листьями и молодыми побегами",
        "feature": "детеныш кенгуру развивается в сумке матери",
        "conservation": "кенгуру важны открытые пространства и устойчивые водные ресурсы",
        "wrong": ["Лев", "Рысь"],
        "traits": ["сильные задние ноги", "сумка у самок"],
        "wrong_traits": ["бивни", "крылья-ласты"],
        "stats": (70, 160, 70, 18),
    },
    "Панда": {
        "slug": "panda",
        "short": "черно-белый медведь, почти весь день питающийся бамбуком",
        "habitat": "горные бамбуковые леса Китая",
        "diet": "преимущественно бамбуком",
        "feature": "ложный большой палец помогает панде удерживать стебли бамбука",
        "conservation": "панд охраняют через заповедники и восстановление бамбуковых лесов",
        "wrong": ["Волк", "Фламинго"],
        "traits": ["черно-белая окраска", "питание бамбуком"],
        "wrong_traits": ["полосы", "длинная шея"],
        "stats": (110, 90, 32, 20),
    },
}

ANIMAL_NAMES = {
    "Амурский тигр": ["Амур", "Тайга", "Бархат", "Саян", "Уссури", "Ирбис", "Вихрь"],
    "Бурый медведь": ["Потап", "Урман", "Байкал", "Топтыгин", "Кедр", "Шатун", "Бруно"],
    "Волк": ["Буран", "Акела", "Грэй", "Таймыр", "Ветер", "Сумрак", "Яр"],
    "Рысь": ["Искра", "Луна", "Снежка", "Тропа", "Лапа", "Таежка"],
    "Полярная сова": ["Арктика", "Метель", "Белка", "Ночь", "Иней", "Северянка"],
    "Лось": ["Сохатый", "Бор", "Валдай", "Ермак", "Рогач", "Дубок"],
    "Лев": ["Рык", "Симба", "Леон", "Солнце", "Прайд", "Аслан"],
    "Жираф": ["Карамель", "Саванна", "Пятнышко", "Баобаб", "Мира", "Высота"],
    "Слон": ["Гром", "Марта", "Бимбо", "Сима", "Титан", "Лотос"],
    "Зебра": ["Полоска", "Зара", "Искатель", "Спринт", "Контраст", "Радуга"],
    "Пингвин": ["Флип", "Айс", "Торос", "Нырок", "Пак", "Южик"],
    "Фламинго": ["Роза", "Лагуна", "Коралла", "Заря", "Флора", "Румянец"],
    "Капибара": ["Капа", "Брук", "Речка", "Плюх", "Мате", "Лотти"],
    "Орангутан": ["Борнео", "Рама", "Манго", "Рыжик", "Лиана", "Суматра"],
    "Кенгуру": ["Джамп", "Кимба", "Бумер", "Скип", "Молли", "Реджи"],
    "Панда": ["Бамбук", "Мэй", "Юань", "Плюша", "Шань", "Облако"],
}

VISITOR_USERS = [
    ("alisa.ivanova@example.org", "Алиса Иванова"),
    ("timur.sokolov@example.org", "Тимур Соколов"),
    ("maria.kuznetsova@example.org", "Мария Кузнецова"),
    ("egor.petrov@example.org", "Егор Петров"),
    ("sofia.morozova@example.org", "София Морозова"),
    ("nikita.volkov@example.org", "Никита Волков"),
    ("daria.orlova@example.org", "Дарья Орлова"),
    ("arseniy.belov@example.org", "Арсений Белов"),
    ("polina.fedorova@example.org", "Полина Федорова"),
    ("ivan.romanov@example.org", "Иван Романов"),
]


async def _get_or_create(session, model, where_clause, values: dict, *, update_existing: bool = True):
    existing = (
        await session.execute(
            select(model).where(where_clause)
        )
    ).scalar_one_or_none()

    if existing:
        if update_existing:
            for key, value in values.items():
                if getattr(existing, key) != value:
                    setattr(existing, key, value)
        return existing, False

    obj = model(**values)
    session.add(obj)
    await session.flush()

    return obj, True


def _pick(items: Sequence, idx: int):
    return items[idx % len(items)]


def _first_existing_id(rows: dict[str, int], preferred: str | None, fallback: Sequence[int], idx: int) -> int:
    if preferred and preferred in rows:
        return rows[preferred]
    return _pick(fallback, idx)


def _animal_roster() -> list[dict[str, str]]:
    kind_names = list(KIND_SPECS)
    name_positions = {kind_name: 0 for kind_name in kind_names}
    roster = []

    for idx in range(100):
        kind_name = kind_names[idx % len(kind_names)]
        names = ANIMAL_NAMES[kind_name]
        name = names[name_positions[kind_name] % len(names)]
        name_positions[kind_name] += 1
        roster.append({"kind": kind_name, "name": name})

    return roster


def _description_text(animal: Animal, kind_name: str, age_idx: int) -> str:
    spec = KIND_SPECS[kind_name]
    age = AGE_COPY.get(age_idx, AGE_COPY[3])
    return (
        f"{animal.name} - {kind_name.lower()}, {spec['short']}. "
        f"Этот материал подготовлен для {age['label']}: {age['tone']}. "
        f"В природе вид связан с местами вроде: {spec['habitat']}. "
        f"Питается {spec['diet']}. Важный факт: {spec['feature']}. "
        f"Почему это важно: {spec['conservation']}."
    )


def _quiz_questions(animal: Animal, kind_name: str, age_idx: int, question_type_ids_by_name: dict[str, int], fallback_ids: Sequence[int]):
    spec = KIND_SPECS[kind_name]
    single_id = question_type_ids_by_name.get("Один вариант", _pick(fallback_ids, 0))
    multi_id = question_type_ids_by_name.get("Несколько вариантов", _pick(fallback_ids, 1))
    bool_id = question_type_ids_by_name.get("Верно / неверно", _pick(fallback_ids, 2))
    wrong_a, wrong_b = spec["wrong"]

    questions = [
        {
            "order": 1,
            "question_type_id": single_id,
            "text": f"К какому виду относится {animal.name}?",
            "answers": [kind_name, wrong_a, wrong_b],
            "correct_answers": [kind_name],
            "hint": f"Вспомни внешний вид: {spec['traits'][0]}.",
            "explanation": f"{animal.name} относится к виду {kind_name.lower()}: {spec['short']}.",
        },
        {
            "order": 2,
            "question_type_id": single_id if age_idx < 2 else multi_id,
            "text": (
                f"Что помогает виду {kind_name.lower()} жить в своей среде?"
                if age_idx < 2
                else f"Какие два признака подходят виду {kind_name.lower()}?"
            ),
            "answers": (
                [spec["traits"][0], spec["wrong_traits"][0], spec["wrong_traits"][1]]
                if age_idx < 2
                else [spec["traits"][0], spec["traits"][1], spec["wrong_traits"][0], spec["wrong_traits"][1]]
            ),
            "correct_answers": [spec["traits"][0]] if age_idx < 2 else [spec["traits"][0], spec["traits"][1]],
            "hint": f"Подумай о месте обитания: {spec['habitat']}.",
            "explanation": f"Для этого вида характерно: {', '.join(spec['traits'])}.",
        },
        {
            "order": 3,
            "question_type_id": bool_id,
            "text": f"Верно ли, что {kind_name.lower()} питается {spec['diet']}?",
            "answers": ["Верно", "Неверно"],
            "correct_answers": ["Верно"],
            "hint": "Подсказка есть в описании питания животного.",
            "explanation": f"Да, обычный рацион: {spec['diet']}.",
        },
    ]
    return questions


def _audio_filepath(slug: str) -> str:
    mp3_name = f"{slug}_guide.mp3"
    if (settings.AUDIO_FILES_PATH / mp3_name).exists():
        filename = mp3_name
    else:
        filename = f"{slug}_guide.wav"
    return f"uploads/{settings.AUDIO_FILES_DIR}/{filename}"


async def seed_entities() -> None:
    configure_mappers()
    ensure_seed_media(KIND_SPECS, ZOO_SPECS)

    async with async_session_maker() as session:
        age_rows = (
            await session.execute(
                select(AgeCategory.id, AgeCategory.code, AgeCategory.name).order_by(AgeCategory.id)
            )
        ).all()
        city_rows = (
            await session.execute(
                select(City.id, City.name).order_by(City.id)
            )
        ).all()
        street_rows = (
            await session.execute(
                select(Street.id).order_by(Street.id)
            )
        ).scalars().all()
        house_rows = (
            await session.execute(
                select(House.id).order_by(House.id)
            )
        ).scalars().all()
        kind_rows = (
            await session.execute(
                select(Kind.id, Kind.name).order_by(Kind.id)
            )
        ).all()
        question_type_rows = (
            await session.execute(
                select(QuestionType.id, QuestionType.name).order_by(QuestionType.id)
            )
        ).all()

        age_ids = [row.id for row in age_rows]
        city_ids = [row.id for row in city_rows]
        kind_ids = [row.id for row in kind_rows]
        question_type_ids = [row.id for row in question_type_rows]

        if not all([age_ids, city_ids, street_rows, house_rows, kind_ids, question_type_ids]):
            raise RuntimeError(
                "Сначала заполните классификаторы: python -m scrypts.classifiers"
            )

        if len(age_ids) < 4:
            raise RuntimeError(
                "Нужно минимум 4 возрастные категории в классификаторе AgeCategory"
            )

        city_ids_by_name = {row.name: row.id for row in city_rows}
        kind_ids_by_name = {row.name: row.id for row in kind_rows}
        question_type_ids_by_name = {row.name: row.id for row in question_type_rows}

        counters = {
            "Zoo": [0, 0],
            "User": [0, 0],
            "UserDevice": [0, 0],
            "Animal": [0, 0],
            "Characteristic": [0, 0],
            "AnimalCharacteristic": [0, 0],
            "Description": [0, 0],
            "Audio": [0, 0],
            "Quiz": [0, 0],
            "Question": [0, 0],
        }

        zoos: list[Zoo] = []

        for i, spec in enumerate(ZOO_SPECS):
            sample = {
                "name": spec["name"],
                "phone_num": spec["phone"],
                "contact_info": {
                    "email": spec["email"],
                    "site": spec["site"],
                },
                "description": spec["description"],
                "city_id": _first_existing_id(city_ids_by_name, spec["city"], city_ids, i),
                "street_id": _pick(street_rows, i),
                "house_id": _pick(house_rows, i),
                "latitude": spec["lat"],
                "longitude": spec["lon"],
                "icon_filepath": f"uploads/{settings.ZOO_ICONS_DIR}/zoo_{spec['slug']}.png",
                "gallery": [
                    f"uploads/{settings.PHOTOS_STORAGE_DIR}/zoo_{spec['slug']}_gallery_1.png",
                    f"uploads/{settings.PHOTOS_STORAGE_DIR}/zoo_{spec['slug']}_gallery_2.png",
                ],
            }

            obj, created = await _get_or_create(
                session=session,
                model=Zoo,
                where_clause=or_(Zoo.name == sample["name"], Zoo.name == f"Demo Zoo {i + 1:02d}"),
                values=sample,
            )

            zoos.append(obj)
            counters["Zoo"][0 if created else 1] += 1

        users: list[User] = []

        for i, (email, username) in enumerate(VISITOR_USERS):
            old_email = f"user{i + 1:02d}@demo.local"
            sample = {
                "email": email,
                "password": "demo_password_hash",
                "username": username,
                "role": "user",
                "age_category_id": _pick(age_ids, i),
                "email_verified": True,
                "last_active_at": None,
                "current_zoo_id": zoos[i].id,
            }

            obj, created = await _get_or_create(
                session=session,
                model=User,
                where_clause=or_(User.email == sample["email"], User.email == old_email),
                values=sample,
            )

            users.append(obj)
            counters["User"][0 if created else 1] += 1

        device_names = [
            "Телефон Алисы",
            "Планшет Тимура",
            "Телефон Марии",
            "Семейный планшет Егора",
            "Телефон Софии",
            "Планшет Никиты",
            "Телефон Дарьи",
            "Телефон Арсения",
            "Планшет Полины",
            "Телефон Ивана",
        ]

        for i, user in enumerate(users):
            sample = {
                "user_id": user.id,
                "device_name": device_names[i],
                "platform": "android" if i % 2 == 0 else "ios",
                "app_version": "1.0.0",
                "last_sync_at": None,
            }

            where = and_(
                UserDevice.user_id == user.id,
                or_(
                    UserDevice.device_name == sample["device_name"],
                    UserDevice.device_name == f"Demo Device {i + 1}",
                ),
            )

            _, created = await _get_or_create(
                session=session,
                model=UserDevice,
                where_clause=where,
                values=sample,
            )

            counters["UserDevice"][0 if created else 1] += 1

        characteristic_specs = [
            ("Вес", "кг", "weight.png"),
            ("Рост", "см", "height.png"),
            ("Скорость", "км/ч", "speed.png"),
            ("Продолжительность жизни", "лет", "lifespan.png"),
        ]

        characteristics: list[Characteristic] = []

        for name, unit, icon in characteristic_specs:
            sample = {
                "name": name,
                "unit": unit,
                "icon_filepath": f"uploads/{settings.CHARACTERISTIC_ICONS_DIR}/{icon}",
                "zoo_id": None,
            }

            where = and_(
                Characteristic.name == name,
                Characteristic.zoo_id.is_(None),
            )

            obj, created = await _get_or_create(
                session=session,
                model=Characteristic,
                where_clause=where,
                values=sample,
            )

            characteristics.append(obj)
            counters["Characteristic"][0 if created else 1] += 1

        animals: list[tuple[Animal, str]] = []
        roster = _animal_roster()
        animals_per_zoo = 10

        for zoo_idx, zoo in enumerate(zoos):
            for local_idx in range(animals_per_zoo):
                global_idx = zoo_idx * animals_per_zoo + local_idx
                entry = roster[global_idx]
                kind_name = entry["kind"]
                spec = KIND_SPECS[kind_name]
                animal_name = entry["name"]

                sample = {
                    "name": animal_name,
                    "kind_id": kind_ids_by_name.get(kind_name, _pick(kind_ids, global_idx)),
                    "description_short": f"{animal_name} - {kind_name.lower()}: {spec['short']}.",
                    "zoo_id": zoo.id,
                    "icon_filepath": f"uploads/{settings.ANIMAL_ICONS_DIR}/animal_{spec['slug']}.png",
                }

                obj, created = await _get_or_create(
                    session=session,
                    model=Animal,
                    where_clause=or_(
                        and_(Animal.name == sample["name"], Animal.zoo_id == zoo.id),
                        Animal.name == f"Demo Animal {global_idx + 1:03d}",
                    ),
                    values=sample,
                )

                animals.append((obj, kind_name))
                counters["Animal"][0 if created else 1] += 1

        for idx, (animal, kind_name) in enumerate(animals):
            spec = KIND_SPECS[kind_name]
            stats = spec["stats"]

            for age_idx, age_id in enumerate(age_ids):
                for char_idx, characteristic in enumerate(characteristics):
                    value_num = stats[char_idx]

                    sample = {
                        "animal_id": animal.id,
                        "characteristic_id": characteristic.id,
                        "age_category_id": age_id,
                        "value": str(value_num),
                    }

                    where = and_(
                        AnimalCharacteristic.animal_id == animal.id,
                        AnimalCharacteristic.characteristic_id == characteristic.id,
                        AnimalCharacteristic.age_category_id == age_id,
                    )

                    _, created = await _get_or_create(
                        session=session,
                        model=AnimalCharacteristic,
                        where_clause=where,
                        values=sample,
                    )

                    counters["AnimalCharacteristic"][0 if created else 1] += 1

                age_copy = AGE_COPY.get(age_idx, AGE_COPY[3])
                description_sample = {
                    "animal_id": animal.id,
                    "name": f"{kind_name}: история {animal.name} для {age_copy['label']}",
                    "age_category_id": age_id,
                    "kind_id": animal.kind_id,
                    "text": _description_text(animal, kind_name, age_idx),
                }

                description_where = and_(
                    Description.animal_id == animal.id,
                    Description.age_category_id == age_id,
                )

                _, created = await _get_or_create(
                    session=session,
                    model=Description,
                    where_clause=description_where,
                    values=description_sample,
                )

                counters["Description"][0 if created else 1] += 1

                audio_sample = {
                    "animal_id": animal.id,
                    "name": f"20-секундный аудиогид: {animal.name}",
                    "age_category_id": age_id,
                    "description": (
                        f"Короткий аудиогид про {kind_name.lower()} "
                        f"для возрастной категории {age_idx + 1}."
                    ),
                    "audio_filepath": _audio_filepath(spec["slug"]),
                    "order": age_idx + 1,
                }

                audio_where = and_(
                    Audio.animal_id == animal.id,
                    Audio.age_category_id == age_id,
                )

                _, created = await _get_or_create(
                    session=session,
                    model=Audio,
                    where_clause=audio_where,
                    values=audio_sample,
                )

                counters["Audio"][0 if created else 1] += 1

            for age_idx, age_id in enumerate(age_ids):
                quiz_sample = {
                    "title": f"{kind_name}: знакомство с {animal.name}",
                    "description": (
                        f"Три вопроса про {animal.name}: внешний вид, среда обитания и питание. "
                        f"Уровень: {AGE_COPY.get(age_idx, AGE_COPY[3])['label']}."
                    ),
                    "icon_filepath": f"uploads/{settings.QUIZ_ICONS_DIR}/quiz_{spec['slug']}.png",
                    "age_category_id": age_id,
                    "animal_id": animal.id,
                    "total_questions": 3,
                    "is_active": True,
                }

                quiz_where = and_(
                    Quiz.animal_id == animal.id,
                    Quiz.age_category_id == age_id,
                )

                quiz, created = await _get_or_create(
                    session=session,
                    model=Quiz,
                    where_clause=quiz_where,
                    values=quiz_sample,
                )

                counters["Quiz"][0 if created else 1] += 1

                for question in _quiz_questions(animal, kind_name, age_idx, question_type_ids_by_name, question_type_ids):
                    question_sample = {
                        "quiz_id": quiz.id,
                        "text": question["text"],
                        "question_type_id": question["question_type_id"],
                        "answers": question["answers"],
                        "correct_answers": question["correct_answers"],
                        "explanation": question["explanation"],
                        "hint": question["hint"],
                        "points": 10,
                        "order": question["order"],
                        "is_active": True,
                    }

                    q_where = and_(
                        Question.quiz_id == quiz.id,
                        Question.order == question["order"],
                    )

                    _, q_created = await _get_or_create(
                        session=session,
                        model=Question,
                        where_clause=q_where,
                        values=question_sample,
                    )

                    counters["Question"][0 if q_created else 1] += 1

        await session.commit()

    print("Seed completed:")

    for model_name, (created, skipped) in counters.items():
        print(f"{model_name}: created={created}, updated/skipped={skipped}")


if __name__ == "__main__":
    asyncio.run(seed_entities())
