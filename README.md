# Правила проекта (Bulletproof React + Zustand + Zod + TanStack Router)

## Стек и команды проверки
- **Стек**: React, TypeScript, TanStack Router, Zustand, Zod.
- **Проверка**: Перед завершением любой задачи **обязательно** запусти `npm run typecheck` и `npm run lint`.

## Базовые стандарты
1. **Архитектура**: Проект следует Bulletproof React. Перед созданием файлов или рефакторингом загрузи навык `bulletproof-react`.
2. **Типизация и валидация**: Запрещены `any` и `@ts-ignore`. Все внешние данные и search-параметры роутера валидируются через **Zod** (`z.infer<typeof Schema>` вместо ручного дублирования типов).
3. **Документация**: При работе с TanStack Router, Zustand или Zod проверяй актуальные API через инструмент `context7`.

## Приложение

- **PWA**: установка на телефон/десктоп, офлайн-режим, обновление через service worker.
- **Локальная БД**: IndexedDB (Dexie), данные доступны без сети.
- **Синхронизация**: Google Apps Script Web App → Google Sheets.

### Команды

Требуется Node.js 26 (`.nvmrc`): `nvm use`.

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm typecheck
pnpm lint
pnpm build        # генерация роутов + tsc + vite + 404.html
pnpm preview      # локальный предпросмотр production-сборки
```

### Подключение Google Таблицы

1. Создай пустую Google Таблицу.
2. Создай отдельный проект на `script.google.com` и перенеси файлы из `apps-script/`.
3. Добавь Script Property `SPREADSHEET_ID` с ID или ссылкой на таблицу.
4. Запусти `setup()` — в журнале появятся URL веб-приложения и токен.
5. Задеплой как **Web App** (Execute as: Me, Access: Anyone).
6. При первом запуске PWA вставь URL и токен в онбординге.

Если таблица уже использовалась со старой версией — выполни в Apps Script функцию `reset()` перед деплоем новой версии. Она удалит старые листы GYM и создаст структуру заново.

Подробная инструкция: [`apps-script/README.md`](apps-script/README.md).

### Деплой

GitHub Actions собирает приложение и публикует его на GitHub Pages. В настройках репозитория нужно выбрать **Settings → Pages → Source: GitHub Actions**. Базовый путь задан в `vite.config.ts` как `/gym-sport/`.
