## Требования
- Node.js (рекомендуется LTS)
- Для мобильной разработки:
  - Android Studio + Android SDK (для Android эмулятора)
  - Xcode (для iOS симулятора, работает только на macOS)
  - Expo Go (для запуска на реальных устройствах)

## Установка зависимостей
```bash
cd frontend
npm install
```

## Запуск приложения
Запуск dev-сервера Expo:

```bash
npm run start
```

Для запуска приложения в вебе либо эмуляторе можно выбрать платформу:
- a - Android
- i - iOS
- w - Web

Для запуска приложения на реальном устройстве:
- установить приложение Expo Go
- отсканировать QR-код, который появится после запуска dev-сервера

## Подключение к backend

Приложение читает адрес API из `EXPO_PUBLIC_API_URL`.

Для локальной разработки создай `frontend/.env` или `frontend/.env.local`:

```env
EXPO_PUBLIC_API_URL=...
```

Для EAS Build локальные `.env` не являются надежным источником конфигурации: если файл не отправляется в удаленную сборку, переменных там не будет. Production-профиль в `eas.json` привязан к EAS environment `production`, поэтому значение нужно добавить в EAS:

```bash
npx eas env:create --name EXPO_PUBLIC_API_URL --value http://api.example.com --environment production --visibility plaintext
```

`EXPO_PUBLIC_*` значения попадают в клиентский bundle, поэтому не клади туда секреты, приватные токены или пароли. Для backend нужен публично доступный адрес. HTTP разрешен в нативных билдах через `NSAppTransportSecurity` на iOS и `usesCleartextTraffic` на Android, локальный `192.168.*` подойдет только для запуска на устройствах в той же сети.

## Apple Vision Pro

Приложение настроено как iPhone-only: `ios.supportsTablet=false`, `ios.requireFullScreen=true`, а в `Info.plist` выставлен `UIDeviceFamily=[1]`.

Apple все равно может показывать iPhone/iPad-приложения на Apple Vision Pro по умолчанию на уровне App Store Connect. Чтобы полностью убрать поддержку Vision Pro, открой App Store Connect → приложение → Pricing and Availability → iPhone and iPad Apps on Apple Vision Pro и выключи `Make this app available on Apple Vision Pro`, затем сохрани изменения.

## Структура проекта
- `app/` — маршруты/экраны (Expo Router)
- `components/` — переиспользуемые компоненты UI
- `constants/` — константы (цвета/настройки и т.п.)
- `assets/` — изображения, шрифты
- `app.json` — конфигурация Expo
- `tsconfig.json` — настройки TypeScript
