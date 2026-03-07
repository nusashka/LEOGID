# LEOGID Backend

Backend на FastAPI с PostgreSQL и Alembic для миграций.

## Требования

- Python 3.13
- Docker и Docker Compose

## Быстрый старт

### 1. Запуск базы данных через Docker

```bash
docker compose up -d
```

Поднимает:
- **PostgreSQL** на порту `5433`
- **pgAdmin** на порту `5050`

### 2. Создание виртуального окружения

```bash
# Установка python3-venv (если не установлен)
sudo apt install python3.13-venv

# Создание и активация venv
python3 -m venv .venv
source .venv/bin/activate
```

### 3. Установка зависимостей

```bash
pip install -r requirements.txt
```

### 4. Настройка переменных окружения

Создайте файл `.env` в директории `backend/`:

```env
DB_USER=your_username
DB_PASSWORD=your_password
DB_NAME=leogid
DB_HOST=localhost
DB_PORT=5433
```

### 5. Применение миграций

```bash
alembic upgrade head
```

### 6. Запуск сервера


```bash
python -m scrypts.admin
python -m src.main
```

Сервер запустится на `http://0.0.0.0:9000`

## Создание новых миграций

При изменении моделей данных:

```bash
alembic revision --autogenerate -m "Описание изменений"
alembic upgrade head
```

## Структура проекта

```
backend/
├── src/
│   └── main.py          # Точка входа
├── alembic/             # Миграции базы данных
├── docker-compose.yml   # Docker конфигурация
├── requirements.txt     # Python зависимости
└── .env                 # Переменные окружения (не в git)
```

## Порты

| Сервис    | Порт  | Описание           |
|-----------|-------|--------------------|
| FastAPI   | 9000  | API сервер         |
| PostgreSQL| 5433  | База данных        |
| pgAdmin   | 5050  | Веб-интерфейс БД   |
