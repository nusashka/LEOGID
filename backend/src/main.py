from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.exceptions import HTTPException, RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
from src.exceptions import TokenExpiredException, TokenNoFoundException
from src.user.router import router as users_router
from src.classifiers.router import router as classifiers_router

app = FastAPI(title='LEOGID')
PORT = 9000
HOST = "0.0.0.0"

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8081", "http://127.0.0.1:8081"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users_router)
app.include_router(classifiers_router)

# Словарь для перевода ошибок валидации
VALIDATION_ERROR_TRANSLATIONS = {
    "field_required": "Поле обязательно для заполнения",
    "value_is_not_a_valid_email_address": "Некорректный email адрес",
    "ensure_this_value_has_at_least": "Значение должно быть не менее",
    "ensure_this_value_has_at_most": "Значение должно быть не более",
    "ensure_that_there_are_at_most": "Должно быть не более",
    "ensure_that_there_are_at_least": "Должно быть не менее",
    "string_type": "Должно быть строкой",
    "int_type": "Должно быть числом",
    "float_type": "Должно быть числом",
    "bool_type": "Должно быть булевым значением",
    "list_type": "Должно быть списком",
    "dict_type": "Должно быть объектом",
    "greater_than": "Должно быть больше",
    "greater_than_or_equal": "Должно быть больше или равно",
    "less_than": "Должно быть меньше",
    "less_than_or_equal": "Должно быть меньше или равно",
    "too_short": "Слишком короткое значение",
    "too_long": "Слишком длинное значение",
    "string_pattern_mismatch": "Не соответствует требуемому формату",
    "decimal_parsing": "Некорректное десятичное число",
    "date_parsing": "Некорректная дата",
    "date_from_datetime_parsing": "Некорректная дата",
    "datetime_parsing": "Некорректная дата и время",
    "time_parsing": "Некорректное время",
    "timedelta_parsing": "Некорректная продолжительность",
    "enum": "Недопустимое значение",
    "uuid_parsing": "Некорректный UUID",
    "url_parsing": "Некорректный URL",
    "multi_host_url_parsing": "Некорректный URL",
    "model_type": "Некорректный объект",
    "model_attributes_type": "Некорректные атрибуты модели",
    "extra_forbidden": "Указано недопустимое поле",
    "missing": "Обязательное поле отсутствует",
    "frozen": "Поле доступно только для чтения",
    "value_error": "Некорректное значение",
    "assertion_error": "Ошибка проверки",
    "literal_error": "Недопустимое значение",
    "finite_number": "Должно быть конечным числом",
    "is_subclass_of": "Должно быть подклассом",
    "is_instance_of": "Должно быть экземпляром",
    "callable_type": "Должно быть вызываемым объектом",
    "union_tag_invalid": "Недопустимый тип объединения",
    "arguments_type": "Некорректные аргументы",
    "url_scheme": "Недопустимая схема URL",
    "url_host": "Недопустимый хост URL",
    "url_port": "Недопустимый порт URL",
    "url_path": "Недопустимый путь URL",
}


def translate_error_message(msg: str) -> str:
    """Переводит сообщение об ошибке с английского на русский."""
    msg_lower = msg.lower()
    
    # Проверяем точные совпадения
    for key, translation in VALIDATION_ERROR_TRANSLATIONS.items():
        if key.replace("_", " ") in msg_lower or key in msg_lower:
            return translation
    
    # Особые случаи для сообщений с параметрами
    if "value is not a valid email address" in msg_lower:
        return "Некорректный email адрес"
    if "string should match pattern" in msg_lower:
        return "Строка должна соответствовать шаблону"
    if "field required" in msg_lower:
        return "Поле обязательно для заполнения"
    if "extra fields not permitted" in msg_lower:
        return "Дополнительные поля не разрешены"
    if "none is not an allowed value" in msg_lower:
        return "Значение не может быть пустым"
    if "unexpected value" in msg_lower:
        return "Неожиданное значение"
    if "unknown error" in msg_lower:
        return "Неизвестная ошибка"
    
    return msg


def format_validation_error(error: RequestValidationError) -> dict:
    """Форматирует ошибку валидации с переводом на русский."""
    errors = []
    
    for err in error.errors():
        error_type = err.get("type", "")
        msg = err.get("msg", "")
        loc = err.get("loc", [])
        
        # Переводим сообщение
        translated_msg = translate_error_message(msg)
        
        # Формируем путь к полю
        field_path = ".".join(str(l) for l in loc if l != "body")
        
        errors.append({
            "loc": loc,
            "field": field_path,
            "type": error_type,
            "msg": translated_msg,
        })
    
    return {"detail": errors}


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    result = format_validation_error(exc)
    return JSONResponse(
        status_code=422,
        content=result
    )


@app.exception_handler(TokenExpiredException)
async def token_expired_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )


@app.exception_handler(TokenNoFoundException)
async def token_no_found_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )

if __name__ == "__main__":
    uvicorn.run('src.main:app', host = HOST, port=PORT, reload = True)