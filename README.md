# WEB RELAY BOT

Внутренняя CRM креативного агентства в Telegram: бот + Telegram Mini App + REST API.
Тёмный премиальный интерфейс, роли выдаёт администратор, ручная реферальная система, публикация работ в
приватный канал, полный журнал действий.

Проект готов к запуску на **полностью бесплатном стеке**:

| Часть | Сервис | Бесплатный тариф |
| --- | --- | --- |
| Бэкенд (API + бот по вебхуку) | [Render](https://render.com) → Web Service | Free: 512 MB RAM, засыпает через 15 мин |
| Фронтенд (Mini App) | [Render](https://render.com) → Static Site | Free, CDN, без засыпания |
| База данных | [Supabase](https://supabase.com) → PostgreSQL | Free: 500 MB |
| Деплой | [GitHub](https://github.com) | бесплатно |
| «Не засыпать» | [UptimeRobot](https://uptimerobot.com) | Free: пинг каждые 5 мин |

---

## Содержание

- [Что понадобится](#что-понадобится)
- [Как это устроено](#как-это-устроено)
- [Деплой за 30–40 минут](#деплой-за-3040-минут)
  - [Шаг 1. Бот и канал в Telegram](#шаг-1-бот-и-канал-в-telegram)
  - [Шаг 2. База данных в Supabase](#шаг-2-база-данных-в-supabase)
  - [Шаг 3. Код на GitHub](#шаг-3-код-на-github)
  - [Шаг 4. Render: создание сервисов](#шаг-4-render-создание-сервисов)
  - [Шаг 5. Проверка API и вебхука](#шаг-5-проверка-api-и-вебхука)
  - [Шаг 6. UptimeRobot: сервис не засыпает](#шаг-6-uptimerobot-сервис-не-засыпает)
  - [Шаг 7. Первый вход](#шаг-7-первый-вход)
- [Переменные окружения](#переменные-окружения)
- [Ограничения бесплатного стека](#ограничения-бесплатного-стека)
- [Локальный запуск](#локальный-запуск)
- [Docker](#docker)
- [Роли и сценарии](#роли-и-сценарии)
- [Реферальная система](#реферальная-система)
- [API](#api)
- [Безопасность](#безопасность)
- [Дизайн](#дизайн)
- [Обслуживание](#обслуживание)
- [Диагностика](#диагностика)

---

## Что понадобится

1. Аккаунт **GitHub** — <https://github.com/signup>
2. Аккаунт **Render** — <https://dashboard.render.com/register> (вход через GitHub)
3. Аккаунт **Supabase** — <https://supabase.com/dashboard/sign-up> (вход через GitHub)
4. Аккаунт **UptimeRobot** — <https://uptimerobot.com/signUp>
5. Бот от **@BotFather** — <https://t.me/BotFather>
6. Приватный Telegram-канал для публикаций работ
7. Установленный **Git** на компьютере — <https://git-scm.com/downloads>

Секреты (токен бота, пароль базы) никому не пересылайте и не коммитьте в GitHub.

---

## Как это устроено

```
Telegram (пользователи)
   │  Mini App (HTTPS)
   ▼
Render Static Site  ──VITE_API_HOST──►  Render Web Service (FastAPI + Aiogram webhook)
   frontend/dist                          /api/v1/*  ──►  Supabase PostgreSQL (Pooler :6543)
                                          /api/v1/telegram/webhook  ◄── Telegram
                                          /health  ◄── UptimeRobot (каждые 5 мин)
```

- **Один Render Web Service** обслуживает и API, и бота: Telegram присылает апдейты
  POST-запросом на `/api/v1/telegram/webhook`. Отдельный polling-процесс на Render не нужен
  и не используется (`BOT_MODE=webhook`).
- **Supabase Pooler (порт 6543)** обязателен: у Supabase прямое подключение идёт по IPv6,
  а Render работает только по IPv4. Приложение само определяет pooler, отключает
  подготовленные запросы psycopg и не держит локальный пул.
- **Миграции** применяются автоматически при старте: `alembic upgrade head && uvicorn ...`.
- **Render Free засыпает** после 15 минут без запросов. UptimeRobot пингует `/health`
  каждые 5 минут, поэтому сервис остаётся активным (в пределах 750 бесплатных часов/мес).
- **Статика** живёт на CDN Render и не засыпает.

---

## Деплой за 30–40 минут

Ниже — что именно нажимать. Идите по шагам сверху вниз.

### Шаг 1. Бот и канал в Telegram

1. Откройте <https://t.me/BotFather> → отправьте `/newbot`.
2. Введите имя бота (например, `WEB RELAY`) и username (например, `webrelay_agency_bot`).
3. BotFather пришлёт **токен** вида `123456789:AAH...` — сохраните его, это `BOT_TOKEN`.
4. **Username бота** без `@` — это `BOT_USERNAME`.
5. Свой Telegram ID узнайте у <https://t.me/userinfobot> (или `@getmyid_bot`).
   Это значение для `ADMIN_IDS` (можно два ID через запятую).
6. Создайте **приватный канал** для работ.
7. Добавьте бота в канал **администратором** с правом «Публикация сообщений».
8. Узнайте ID канала: перешлите любой пост из канала боту <https://t.me/userinfobot>
   (или `@getmyid_bot`). ID выглядит как `-1001234567890` — это `CHANNEL_ID`.

> Без прав администратора публикация работ вернёт ошибку `502 Telegram отклонил публикацию`,
> а новые подписчики не будут попадать в список «Новые».

### Шаг 2. База данных в Supabase

1. Войдите в <https://supabase.com/dashboard> → **New project**.
2. Название — любое, пароль базы придумайте и **сохраните**, регион — ближайший
   (например, `Central EU (Frankfurt)`).
3. Дождитесь статуса `Active` (1–2 минуты).
4. Откройте **Project Settings** (шестерёнка) → **Database** → прокрутите до
   **Connection string** → вкладка **Connection pooling** → скопируйте **URI**.
5. Строка выглядит так:

   ```
   postgresql://postgres.abcdefghij:ВАШ_ПАРОЛЬ@aws-0-eu-central-1.pooler.supabase.com:6543/postgres
   ```

6. Замените `ВАШ_ПАРОЛЬ` на пароль из шага 2. Если в пароле есть символы `@ : / ? #`,
   закодируйте их (например, `@` → `%40`).
7. Добавьте в конец `?sslmode=require`. Итоговая строка — это `DATABASE_URL`:

   ```
   postgresql://postgres.abcdefghij:MyPass%40123@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=require
   ```

   > Порт **6543** обязателен. Схему `postgres://` менять не нужно — приложение само
   > переключит её на драйвер `psycopg` 3.

8. Таблицы создавать вручную не нужно: миграции применит Render при первом запуске.

### Шаг 3. Код на GitHub

В папке проекта (`Web relay`) откройте терминал и выполните:

```bash
git init
git add .
git commit -m "WEB RELAY BOT"
git branch -M main
```

Создайте пустой репозиторий: <https://github.com/new> → имя, например `web-relay` →
**Private** → **Create repository** (README/gitignore/license не добавляйте).

Скопируйте ссылку вида `https://github.com/ВАШ_ЛОГИН/web-relay.git` и выполните:

```bash
git remote add origin https://github.com/ВАШ_ЛОГИН/web-relay.git
git push -u origin main
```

> Файлы `.env`, базы `*.db`, `node_modules`, `media` уже в `.gitignore` и в GitHub не попадут.
> Секреты вводятся только в Render Dashboard.

### Шаг 4. Render: создание сервисов

Файл `render.yaml` в корне репозитория создаёт сразу оба сервиса (Blueprint).

1. Откройте <https://dashboard.render.com> → кнопка **New +** → **Blueprint**.
2. **Connect a repository** → выберите GitHub → авторизуйте Render, если попросит.
3. Выберите репозиторий `web-relay` → **Connect**.
4. Render найдёт `render.yaml` и покажет два сервиса:
   `web-relay-api` (Web Service, Free) и `web-relay-web` (Static Site).
5. Нажмите **Apply** / **Create Resources**.
6. Render попросит заполнить переменные (`sync: false`). Введите:
   - `DATABASE_URL` — строка из шага 2 (с `?sslmode=require`);
   - `BOT_TOKEN` — токен BotFather;
   - `BOT_USERNAME` — username без `@`;
   - `ADMIN_IDS` — ваш Telegram ID (два через запятую, если нужно);
   - `CHANNEL_ID` — ID канала (`-100...`).
   `SECRET_KEY` Render сгенерирует сам. `WEBAPP_URL` и `VITE_API_HOST` подставятся
   автоматически из имён сервисов.
7. Нажмите **Deploy Blueprint**. Первая сборка бэкенда — 5–10 минут.
8. Дождитесь зелёного статуса **Live** у обоих сервисов.
9. Запишите адреса:
   - API: `https://web-relay-api.onrender.com`
   - Mini App: `https://web-relay-web.onrender.com`

> Если имена заняты, Render добавит суффикс (например, `web-relay-api-a1b2`).
> Тогда откройте сервис `web-relay-web` → **Environment** и проверьте
> `VITE_API_HOST` — он должен совпадать с хостом API; при необходимости исправьте и
> нажмите **Manual Deploy → Deploy latest commit**. Аналогично проверьте `WEBAPP_URL`
> у `web-relay-api` (должен быть `web-relay-web....onrender.com`).

### Шаг 5. Проверка API и вебхука

1. Откройте в браузере `https://web-relay-api.onrender.com/health` — должно быть
   `{"status":"ok"}`.
   Первый запрос после сна может занять ~30–60 секунд.
2. Откройте `https://web-relay-api.onrender.com/api/docs` — Swagger API.
3. Вебхук ставится **автоматически** при старте бэкенда. Проверьте:

   ```
   https://api.telegram.org/bot<BOT_TOKEN>/getWebhookInfo
   ```

   В ответе должно быть `"url": "https://web-relay-api.onrender.com/api/v1/telegram/webhook"`
   и `"pending_update_count": 0`.

4. В логах Render (`web-relay-api` → **Logs**) ищите строки:
   `Вебхук бота установлен: ...` и `Меню WebApp настроено: https://...`.

#### Если нужно поставить вебхук вручную (браузер)

Секрет вебхука выводится из `SECRET_KEY`. Возьмите `SECRET_KEY` в
Render → `web-relay-api` → **Environment** и выполните локально:

```bash
python -c "import hashlib;print(hashlib.sha256(b'ВАШ_SECRET_KEY:telegram').hexdigest()[:48])"
```

Затем откройте в браузере одну строку (подставив токен и секрет):

```
https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://web-relay-api.onrender.com/api/v1/telegram/webhook&secret_token=<СЕКРЕТ>&drop_pending_updates=true
```

Удалить вебхук (например, вернуться к polling локально):

```
https://api.telegram.org/bot<BOT_TOKEN>/deleteWebhook?drop_pending_updates=false
```

`BOT_MODE=webhook` и `WEBHOOK_SECRET` можно задать и явно в Environment — тогда
используйте это значение как `secret_token`.

### Шаг 6. UptimeRobot: сервис не засыпает

1. Войдите в <https://uptimerobot.com/dashboard>.
2. **Add New Monitor**:
   - Monitor Type: **HTTP(s)**;
   - Friendly Name: `WEB RELAY API`;
   - URL: `https://web-relay-api.onrender.com/health`;
   - Monitoring Interval: **5 minutes** (минимум бесплатного тарифа);
   - Alert Contacts: включите e-mail.
3. **Create Monitor**.
4. Дополнительно создайте второй монитор на `https://web-relay-web.onrender.com`
   (статика не засыпает, но монитор покажет падения деплоя).

Через 5–10 минут в списке появится статус **Up**. Render больше не будет уходить в сон,
и бот будет отвечать без задержки.

> Бесплатный Render даёт 750 часов в месяц на все web-сервисы. Один сервис, работающий
> круглосуточно, — это ~744 часа: укладываемся. Если поднимете второй платный/бесплатный
> web-сервис, лимит может закончиться.

### Шаг 7. Первый вход

1. Откройте `https://t.me/ВАШ_БОТ` → **Start** (или `/start`).
2. Под сообщением появится кнопка **Открыть WEB RELAY** (Mini App).
3. Нажмите её — откроется дашборд. Ваш Telegram ID из `ADMIN_IDS` автоматически
   получит роль **ADMIN** (в журнале будет `ADMIN_GRANTED`).
4. Все остальные попадают в категорию **«Новые»**: новые подписчики канала (бот должен быть
   админом канала), те, кто нажал **Start**, и добавленные вручную по `@username`.
   Пока роль не выдана, человек видит в Mini App экран «Доступ ещё не выдан».
5. В разделе **Юзеры** вкладка **«Новые»** открыта по умолчанию: нажмите на человека →
   кнопка **«Поменять роль»** (внизу карточки) → **Менеджер**, **Исполнитель** или **Админ**.
6. Проверьте публикацию: войдите исполнителем → **Отправить** → описание + файл/ссылка.

Готово — система работает на бесплатном стеке.

### Если что-то пошло не так

| Где | Симптом | Что сделать |
| --- | --- | --- |
| Render Build | `pip install` падает | Откройте лог, проверьте, что `rootDir` = `backend`, Python 3.12 |
| Render Deploy | `alembic upgrade head` падает | Неверный `DATABASE_URL`: нужен порт **6543**, `?sslmode=require`, верный пароль |
| Render Logs | `Не удалось установить вебхук` | Проверьте `BOT_TOKEN`, что сервис Live, и `WEBAPP_URL`/`RENDER_EXTERNAL_URL` |
| Бот молчит | `getWebhookInfo` показывает `last_error_message` | Пересоздайте вебхук по Шагу 5, проверьте `secret_token` |
| Mini App | «Сервер недоступен» | `VITE_API_HOST` у статик-сайта не совпадает с хостом API → исправьте и передеплойте |
| Mini App | «Приложение доступно только внутри Telegram» | Открывайте через кнопку бота, а не ссылкой в браузере |
| Публикация | `502 Telegram отклонил публикацию` | Бот не админ канала или неверный `CHANNEL_ID` |
| Все запросы | 401 после долгого простоя | JWT живёт 7 дней, переоткройте Mini App |

---

## Переменные окружения

Шаблон — `.env.example`. На Render значения задаются в **Environment** каждого сервиса.

### Бэкенд `web-relay-api`

| Переменная | Обязательно | По умолчанию | Описание |
| --- | --- | --- | --- |
| `APP_ENV` | да | `production` | `production` / `development` / `test` |
| `SECRET_KEY` | **да** | — | Подпись JWT; в Blueprint генерируется автоматически |
| `DATABASE_URL` | **да** | sqlite | Supabase Pooler, порт **6543**, `?sslmode=require` |
| `BOT_TOKEN` | **да** | — | Токен BotFather |
| `BOT_USERNAME` | **да** | — | Username бота без `@` |
| `ADMIN_IDS` | **да** | — | Telegram ID админов через запятую |
| `CHANNEL_ID` | **да** | — | ID приватного канала `-100...` |
| `WEBAPP_URL` | **да** | — | HTTPS-адрес статик-сайта (в Blueprint — автоматически) |
| `BOT_MODE` | нет | `polling` | На Render — **`webhook`** |
| `WEBHOOK_BASE_URL` | нет | `RENDER_EXTERNAL_URL` | Публичный адрес API без слэша |
| `WEBHOOK_SECRET` | нет | из `SECRET_KEY` | Секрет заголовка `X-Telegram-Bot-Api-Secret-Token` |
| `CORS_ORIGINS` | нет | localhost | Доп. origins; origin из `WEBAPP_URL` добавляется сам |
| `REFERRAL_PERCENT` | нет | `10` | Ставка, максимум 10 % |
| `JWT_EXPIRE_MINUTES` | нет | `10080` | Время жизни токена (7 дней) |
| `TIMEZONE` | нет | `Europe/Moscow` | Пояс группировки графиков |
| `MEDIA_DIR` | нет | `./media` | Каталог файлов (на Render эфемерный) |
| `MAX_UPLOAD_MB` | нет | `20` | Лимит размера файла |
| `AI_API_KEY` | нет | — | Ключ Solar Mini/LLM, если включите ИИ-функции |

### Фронтенд `web-relay-web`

| Переменная | Обязательно | Описание |
| --- | --- | --- |
| `VITE_API_HOST` | да | Хост API, например `web-relay-api.onrender.com` (схема `https://` и `/api/v1` добавляются автоматически) |
| `VITE_API_BASE_URL` | нет | Полный URL API, если он на другом домене: `https://api.example.com/api/v1` |
| `VITE_BASE_PATH` | нет | Префикс пути сборки: по умолчанию `/web-relay-bot/` (GitHub Pages), Render и Docker задают `/` |

Переменные фронтенда встраиваются **на этапе сборки**: после изменения — **Manual Deploy**.

### GitHub Pages

Сборка по умолчанию рассчитана на репозиторий `web-relay-bot`: `base` равен
`/web-relay-bot/`, роутер использует тот же префикс. Публикацией занимается
`.github/workflows/deploy.yml` — при каждом push в `main` он собирает `frontend` и
выкладывает `dist` на GitHub Pages.

1. **Settings → Pages → Source: GitHub Actions**.
2. Адрес API хранится в `frontend/.env.production` (файл коммитится, Vite читает его
   при `npm run build`):
   ```env
   VITE_API_BASE_URL=https://web-relay-bot-1.onrender.com/api/v1
   ```
3. Push в `main` → через 2–3 минуты сайт откроется на
   `https://<логин>.github.io/web-relay-bot/`.
4. В `WEBAPP_URL` у бэкенда на Render укажите `https://<логин>.github.io/web-relay-bot` —
   origin для CORS добавится автоматически.

Если файла нет или адрес в нём неверный, страница откроется, но запросы уйдут на адрес
GitHub Pages и приложение покажет ошибку сети. Если репозиторий называется иначе,
задайте `VITE_BASE_PATH=/<имя-репозитория>/` (и в `vite.config.ts` по умолчанию, и в workflow).

---

## Ограничения бесплатного стека

- **Render Free**: сервис засыпает через 15 минут без HTTP-запросов; первый запрос после
  сна — 30–60 секунд. Решается монитором UptimeRobot на `/health`.
- **Render Free**: 750 часов/мес на все web-сервисы; 512 MB RAM, 0.1 CPU — хватает для
  агентства из десятков людей, но не для тяжёлой нагрузки.
- **Render**: диск эфемерный — загруженные в публикацию файлы удаляются при передеплое.
  Сами посты остаются в Telegram-канале, а в БД хранится `file_id` и `message_id`.
- **Supabase Free**: 500 MB базы; проект **приостанавливается после 7 дней без запросов**.
  Регулярная работа и пинг UptimeRobot этого не допускают.
- **Supabase Free**: до ~60 прямых подключений к пулеру; приложение использует `NullPool`,
  поэтому соединения не копятся.
- **Telegram**: в Mini App нельзя открыть `http://` — только HTTPS (Render даёт HTTPS).

---

## Локальный запуск

Нужны Python 3.11+ и Node.js 20+.

```bash
# Backend
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/macOS
source .venv/bin/activate
pip install -r requirements.txt
```

Создайте `backend/.env` (можно скопировать корневой `.env.example`):

```env
APP_ENV=development
DATABASE_URL=sqlite+aiosqlite:///./webrelay.db
SECRET_KEY=local-dev-secret-key
BOT_TOKEN=<ваш токен>
BOT_USERNAME=<ваш бот>
ADMIN_IDS=111111111,222222222
CHANNEL_ID=-1001234567890
BOT_MODE=polling
WEBAPP_URL=http://localhost:5173
DEV_AUTH_SECRET=local-dev-secret
```

```bash
alembic upgrade head
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Бот в режиме long polling — отдельный процесс (только при `BOT_MODE=polling`):

```bash
python -m app.bot.runner
```

Фронтенд:

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Vite проксирует `/api` и `/media` на `http://127.0.0.1:8000`, приложение откроется на
<http://localhost:5173>. Вход без Telegram — через `VITE_DEV_AUTH_TELEGRAM_ID` +
`VITE_DEV_AUTH_SECRET` (работает только при `APP_ENV=development` и заданном
`DEV_AUTH_SECRET`; в production эндпоинт `/auth/dev` отсутствует).

Сборка:

```bash
npm run build      # tsc --noEmit && vite build -> dist/
```

---

## Docker

Для локального/серверного запуска с собственным PostgreSQL:

```bash
cp .env.example .env
# в .env укажите SECRET_KEY, BOT_TOKEN, BOT_USERNAME, ADMIN_IDS, CHANNEL_ID, WEBAPP_URL
docker compose up -d --build
```

- `db` — PostgreSQL 16;
- `backend` — API на `http://localhost:8000` (миграции при старте);
- `bot` — long polling (`BOT_MODE=polling` задан в compose принудительно);
- `frontend` — nginx на `http://localhost:8080`.

Проверка: `curl http://localhost:8000/health` → `{"status":"ok"}`.

---

## Роли и сценарии

| Роль | Доступ |
| --- | --- |
| **NEW** | Без доступа: Mini App показывает экран «Доступ ещё не выдан» |
| **ADMIN** | Дашборд, пользователи (роли, блокировки, удаление), публикации, лиды менеджеров, журнал, настройки, выдача базы через `/send` |
| **EXECUTOR** | Главная, отправка работ в канал (файл или ссылка), свои работы, реферальная ссылка |
| **MANAGER** | Главная, база номеров на обзвон, лиды со статусом, реферальная ссылка и приглашённые |

- Ровно два администратора задаются в `ADMIN_IDS`; при первом входе ID повышается до `ADMIN`.
- Список «Новые» пополняется сам: бот слушает `chat_member` канала (нужны права
  администратора канала), ловит всех, кто запускает бота, и принимает ручное добавление
  по `@username` (плюс в разделе **Юзеры → Новые**). Когда человек откроет бота,
  профиль сам привяжется к его аккаунту, а роль останется той, что выдали.
- Список подписчиков целиком Bot API не отдаёт, поэтому авто-ловля работает с момента
  подключения: кто был в канале раньше, добавьте вручную по `@username`.
- Роль выдаётся и меняется в карточке пользователя: быстрые кнопки сверху и
  **«Поменять роль»** внизу карточки. Вернуть в «Новый» — значит закрыть доступ.
- Блокировка закрывает API (403) и отвечает ограничением в боте.

**Публикация:** исполнитель отправляет описание + файл до `MAX_UPLOAD_MB` или ссылку;
бот публикует в канал и сохраняет `message_id`/`file_id`. При ошибке Telegram публикация
не сохраняется, временный файл удаляется.

**База и лиды:** админ в личке с ботом отправляет `/send`, выбирает менеджера кнопкой и присылает
номера строками `+7XXXXXXXXXX | Название | Адрес` (до `BASE_MAX_LINES`, адрес необязателен).
Номера попадают в раздел **База** менеджера. После звонка менеджер обязательно указывает нишу
бизнеса и выбирает итог — «Не ответил», «Отказался», «Перезвонить» или «Согласился на демо»;
номер уходит из базы, а статус лида ставится сразу: «Не ответил» и «Отказался» попадают
в **Закрытые**, «Перезвонить» и «Демо» — в **Активные** (внутри них две подгруппы: «Демо» и
«Перезвонить»). Очереди «На проверке» больше нет. Админ в разделе **Лиды** по-прежнему может
поправить статус («Активный», «Закрытый», «Успешный») и перекинуть лид между подгруппами
«Демо» и «Перезвонить» независимо от статуса. На активном демо-лиде менеджер ставит галочку
**«Переговариваем»**, когда начинает переговоры с клиентом, — отметка видна и админу; смена
статуса или подгруппы её снимает. Для «Успешного» админ обязательно указывает сумму заказа
(и может добавить комментарий): менеджер видит, сколько заплатил бизнес и свою комиссию 25%
от суммы. О смене статуса бот уведомляет менеджера, кроме «Закрытого».
Повторный номер отклоняется с подсказкой, у какого менеджера он уже есть.

**Журнал:** вход, смена роли, блокировка, публикация, выдача базы, лид, смена статуса,
изменение настроек — с деталями; есть общий журнал и журнал пользователя.

---

## Реферальная система

- Ссылка: `https://t.me/<BOT_USERNAME>?start=ref_<user_id>`.
- Переход учитывается, реферер привязывается один раз при первом входе; самореферал запрещён.
- Ручное начисление (ADMIN) требует: реферер — `MANAGER`, менеджер сделки — `MANAGER`
  с `referrer_id == referrer.id`; сумма комиссии считается **на сервере** по ставке ≤ 10 %.
- Код сделки уникален (`409` при повторе), пустой генерируется автоматически.
- Статус `PENDING`/`PAID` переключается администратором; всё попадает в журнал.

---

## API

Базовый префикс `/api/v1`. Защищённые методы требуют `Authorization: Bearer <JWT>`,
неподходящая роль → `403`.

| Метод | Путь | Роль | Назначение |
| --- | --- | --- | --- |
| GET | `/health` (корень) | — | Пинг для Render/UptimeRobot |
| GET | `/api/v1/health` | — | Проверка API и БД |
| POST | `/api/v1/auth/telegram` | — | Вход по initData |
| POST | `/api/v1/auth/dev` | — | Dev-вход (только development) |
| GET | `/api/v1/me` | любая | Профиль и роль |
| GET | `/api/v1/me/referral` | любая | Реферальная программа |
| GET | `/api/v1/me/transactions` | любая | Мои начисления |
| GET | `/api/v1/me/publications` | любая | Мои работы |
| GET | `/api/v1/me/activity` | любая | Мои действия |
| GET | `/api/v1/stats/admin` | ADMIN | Дашборд администратора |
| GET | `/api/v1/stats/executor` | EXECUTOR | Дашборд исполнителя |
| GET | `/api/v1/stats/manager` | MANAGER | Дашборд менеджера |
| POST | `/api/v1/users` | ADMIN | Добавить в «Новые» по `@username` или Telegram ID |
| GET/PATCH/DELETE | `/api/v1/users…` | ADMIN | Пользователи, роли, блокировки |
| GET/POST | `/api/v1/publications` | ADMIN/EXECUTOR | Работы и отправка (multipart) |
| GET/POST/PATCH | `/api/v1/referrals…` | любая/ADMIN | Рефералы, начисления, статусы |
| GET | `/api/v1/base` | MANAGER | Номера в базе менеджера |
| POST | `/api/v1/base/{contact_id}/result` | MANAGER | Итог звонка → лид |
| GET | `/api/v1/leads` | MANAGER/ADMIN | Лиды (менеджер — только со статусом; админ — все) |
| GET | `/api/v1/leads/managers` | ADMIN | Менеджеры для фильтра |
| PATCH | `/api/v1/leads/{lead_id}/status` | ADMIN | Сменить статус лида |
| GET | `/api/v1/activity` | ADMIN | Журнал действий |
| GET/PUT | `/api/v1/settings` | ADMIN | Ставка и параметры |
| POST | `/api/v1/telegram/webhook` | Telegram | Приём апдейтов (секретный заголовок) |

Ошибки: `{"detail": "..."}`; валидация — `422`, нет прав — `403`, не найдено — `404`,
конфликт сделки — `409`, Telegram недоступен — `502`, файл большой — `413`.

---

## Безопасность

- `initData` проверяется HMAC-SHA256 (секрет = `HMAC("WebAppData", BOT_TOKEN)`),
  сверка через `compare_digest`, проверяется `auth_date`.
- JWT подписан `SECRET_KEY` (алгоритм из настроек, whitelist при декодировании).
- Роли проверяются на каждом эндпоинте сервера.
- Вебхук защищён `X-Telegram-Bot-Api-Secret-Token`; секрет выводится из `SECRET_KEY`
  (или задаётся `WEBHOOK_SECRET`), сравнение — `compare_digest`.
- Комиссии и проценты считаются только на сервере; ставка ≤ 10 %; код сделки уникален.
- Файлы: белый список расширений/MIME, лимит `MAX_UPLOAD_MB`, UUID-имена.
- `/auth/dev` существует только при `APP_ENV=development` + `DEV_AUTH_SECRET`.
- Секреты не попадают в репозиторий: `.env` в `.gitignore`, на Render — Environment.

---

## Дизайн

- Фоны `#000000`/`#111111`, серебристая шкала `chrome`, Inter/SF Pro.
- Liquid-metal карточки, хром-сферы, стекло, сетка и шум, thin hairlines.
- Framer Motion: springs, layout-анимации таб-бара, переходы экранов.
- Recharts: серебряные графики без ярких цветов.
- Mobile-first: bottom tab bar, bottom sheets, safe-area, хаптика Telegram.

---

## Обслуживание

### Миграции

```bash
cd backend
alembic upgrade head
alembic revision --autogenerate -m "change description"
alembic check
```

На Render миграции выполняются при каждом деплое (`startCommand`).

### Бэкап Supabase

**Database** → **Backups** (Free — ежедневные, 7 дней) или вручную:

```bash
pg_dump "postgresql://postgres.<ref>:<password>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=require" > backup.sql
```

### Обновление

```bash
git add .
git commit -m "update"
git push
```

Render задеплоит изменения автоматически (`autoDeployTrigger: commit`).

### Логи

Render Dashboard → сервис → **Logs**. Там же видны `alembic upgrade head`,
`Вебхук бота установлен` и ошибки Telegram.

---

## Диагностика

| Симптом | Причина и решение |
| --- | --- |
| `Приложение доступно только внутри Telegram` | Открыто вне Mini App — используйте кнопку бота |
| `401 Неверная подпись initData` | Разные `BOT_TOKEN` у бота и сервера |
| `401 Сессия Telegram истекла` | Переоткройте Mini App |
| `403 Аккаунт заблокирован` | Блокировка администратором |
| `502` при публикации | Бот не админ канала / неверный `CHANNEL_ID` |
| `409 По сделке уже начислено` | Код сделки должен быть уникальным |
| Mini App не открывается | `WEBAPP_URL` должен быть HTTPS и совпадать со статик-сайтом |
| Бот не отвечает после сна | Монитор UptimeRobot не настроен или URL не `/health` |
| `no such table` | Миграции не применились: проверьте лог `alembic upgrade head` |
| Задержка 30–60 с утром | Render Free просыпается — это нормально, UptimeRobot решает |
| Пустые графики | Нет событий за 7 дней или неверный `TIMEZONE` |
| Supabase: `password authentication failed` | Пароль с спецсимволами не URL-encoded |
| Supabase: timeout с Render | Используется порт 5432 вместо 6543 |

---

## Лицензия

Внутренний проект агентства WEB RELAY. Использование и распространение — по согласованию
с владельцем.
