# LEOGID Admin

React Admin приложение для текущего FastAPI backend. Бекенд не меняется: в dev-режиме запросы идут через Vite proxy `/api -> http://127.0.0.1:9000`, поэтому CORS в backend трогать не нужно.

## Запуск

```bash
cd admin
npm install
npm run dev
```

По умолчанию админка откроется на `http://localhost:5174`, а OpenAPI схема будет читаться из `/api/openapi.json`.

Если backend запущен не на `http://127.0.0.1:9000`, создай `.env` по образцу `.env.example` и поменяй `VITE_BACKEND_URL`.

## Что подключено

- `react-admin` для CRUD-интерфейса.
- `@api-platform/admin` как OpenAPI/React Admin слой проекта.
- Собственный OpenAPI-aware data provider, потому что у текущего backend есть нестандартные места: form-data загрузки файлов, `POST` для удаления классификаторов и вложенный путь создания вопросов.
