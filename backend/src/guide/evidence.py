import re
from dataclasses import dataclass

from src.guide.schemas import GuideSource, GuideSuggestion


MAX_EXCERPT_LENGTH = 420
MAX_DESCRIPTION_LENGTH = 5000
MAX_CANDIDATES = 4
MAX_SUGGESTIONS = 5

_WORDS = re.compile(r"[^\W_]+")
_BREAK = re.compile(r"(?:\r?\n[ \t]*){2,}|(?<=[.!?…])\s+(?=[А-ЯЁA-Z«])")
_EMPTY = {"н д", "нет данных", "не указано", "неизвестно"}


def normalize(text: str) -> str:
    return " ".join(_WORDS.findall(text.casefold().replace("ё", "е")))


def usable_excerpt(text: str) -> bool:
    words = normalize(text)
    return len(text) <= MAX_EXCERPT_LENGTH and bool(words) and words not in _EMPTY


def description_excerpts(text: str) -> list[str]:
    truncated = len(text) > MAX_DESCRIPTION_LENGTH
    passages = _BREAK.split(text[:MAX_DESCRIPTION_LENGTH])
    if truncated:
        passages.pop()
    return [quote for passage in passages if usable_excerpt(quote := passage.strip())]


@dataclass(frozen=True)
class Material:
    names: tuple[str, ...]
    descriptions: tuple[GuideSource, ...]
    characteristics: tuple[GuideSource, ...]


@dataclass(frozen=True)
class Candidate:
    source: GuideSource
    tags: tuple[str, ...] = ()


@dataclass(frozen=True)
class Topic:
    question: str
    aliases: tuple[str, ...]
    fields: tuple[str, ...]
    evidence: re.Pattern[str]


OVERVIEW = "Что известно об этом животном?"
TOPICS = {
    "diet": Topic(
        "Чем питается?",
        ("что ест", "что едят", "чем питаются", "что кушает", "чем кормится", "какой рацион", "рацион", "питание"),
        ("питание", "тип питания", "рацион", "рацион питания", "корм", "основной корм", "пища"),
        re.compile(r"(?P<feeding>\b(?:питается|питаются|ест|едят|поедает|поедают)\s+\w+)|"
                   r"(?P<diet>\b(?:рацион состоит|в рацион входит|в рацион входят|основу рациона)\b)"),
    ),
    "habitat": Topic(
        "Где обитает?",
        ("где живет", "где живут", "где обитают", "где встречается", "какой ареал", "ареал", "где обитает в природе", "место обитания", "среда обитания"),
        ("ареал", "ареал обитания", "место обитания", "среда обитания", "места обитания", "распространение"),
        re.compile(r"(?P<habitat>\b(?:обитает|обитают|встречается|встречаются|живет|живут)\s+(?:в|на|по|среди)\s+\w+)|"
                   r"(?P<range>\b(?:ареал охватывает|ареал включает|населяет|населяют)\s+\w+)"),
    ),
    "lifespan": Topic(
        "Сколько живёт?",
        ("сколько живут", "сколько лет живет", "сколько лет живут", "какая продолжительность жизни", "продолжительность жизни", "сколько лет может прожить"),
        ("продолжительность жизни", "срок жизни", "средняя продолжительность жизни"),
        re.compile(r"(?P<lifespan>\b(?:продолжительность жизни|живет|живут|доживает|доживают)\b[^.!?\n]{0,65}\b\d+\s*(?:лет|год(?:а|ов)?|месяц(?:а|ев)?)\b)"),
    ),
    "weight": Topic(
        "Сколько весит?",
        ("сколько весят", "какой вес", "какая масса", "какая масса тела", "вес", "масса"),
        ("вес", "масса", "масса тела", "средний вес", "вес взрослого животного"),
        re.compile(r"(?P<weight>\b(?:весит|весят|вес|масса(?: тела)?)\b[^!?\n]{0,50}\b\d+(?:[.,]\d+)?\s*(?:кг|г|тонн(?:а|ы)?|килограмм(?:а|ов)?)(?!\w))"),
    ),
    "tail": Topic(
        "Зачем нужен хвост?",
        ("зачем хвост", "для чего нужен хвост", "как помогает хвост", "почему хвост длинный",
         "зачем длинный хвост", "зачем нужен длинный хвост", "почему длинный хвост",
         "почему такой длинный хвост", "зачем ему длинный хвост", "зачем ей длинный хвост"),
        ("назначение хвоста", "роль хвоста", "функция хвоста"),
        re.compile(r"(?P<tail_balance>\bхвост\b[^.!?\n]{0,80}\b(?:равновесие|баланс)\b)|"
                   r"(?P<tail_function>\bхвост\b[^.!?\n]{0,40}\b(?:помогает|служит|нужен)\b\s+\w+)"),
    ),
}


def question_topic(question: str, material: Material) -> str | None:
    normalized = normalize(question)
    if normalized in {normalize(OVERVIEW), "расскажи о животном", "что известно"}:
        return "overview"

    # Remove only a known subject, without forwarding or loosely matching remaining words.
    subjects = {normalize(name) for name in material.names} | {
        "это животное", "этот вид", "этого животного", "у него", "у нее", "у этого животного",
    }
    forms = {normalized}
    for subject in subjects - {""}:
        forms.add(" ".join(re.sub(rf"(?<!\S){re.escape(subject)}(?!\S)", "", normalized, count=1).split()))

    for topic_id, topic in TOPICS.items():
        if forms.intersection((normalize(topic.question), *topic.aliases)):
            return topic_id

    fields = forms | {re.sub(r"^как(?:ой|ая|ое|ие) ", "", form) for form in forms}
    facts = [source.id for source in material.characteristics if normalize(source.title) in fields]
    return f"fact:{facts[0]}" if len(facts) == 1 else None


def candidates_for(topic_id: str | None, material: Material) -> list[Candidate]:
    if topic_id == "overview":
        return [Candidate(source) for source in material.descriptions[:1]]
    if topic_id and topic_id.startswith("fact:"):
        return [Candidate(source) for source in material.characteristics if topic_id == f"fact:{source.id}"]

    topic = TOPICS.get(topic_id)
    if topic is None:
        return []

    candidates = [
        Candidate(source, ("named_field",))
        for source in material.characteristics
        if normalize(source.title) in topic.fields
    ]
    for source in material.descriptions:
        tags = tuple(sorted({
            match.lastgroup
            for match in topic.evidence.finditer(source.excerpt.casefold().replace("ё", "е"))
            if match.lastgroup
        }))
        if tags:
            candidates.append(Candidate(source, tags))
    return candidates[:MAX_CANDIDATES]


def suggestions_for(material: Material) -> list[GuideSuggestion]:
    suggestions = [GuideSuggestion(id=item, question=topic.question) for item, topic in TOPICS.items() if candidates_for(item, material)]
    if material.descriptions:
        suggestions.append(GuideSuggestion(id="overview", question=OVERVIEW))
    covered_fields = {field for topic in TOPICS.values() for field in topic.fields}
    for source in material.characteristics:
        if normalize(source.title) not in covered_fields:
            suggestions.append(GuideSuggestion(id=f"fact:{source.id}", question=source.title))
    return suggestions[:MAX_SUGGESTIONS]
