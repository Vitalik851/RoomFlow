# RoomFlow — Система бронювання коворкінгу

Веб-орієнтована система бронювання переговорних кімнат і робочих місць на базі **ASP.NET Core (.NET 10)** (Clean Architecture), **PostgreSQL 16** (Entity Framework Core + Npgsql), **SignalR** для синхронізації в реальному часі та багатосторінкового фронтенду на **React 19 + TypeScript + Tailwind CSS v4**.

Простір буває двох типів: **переговорна кімната** (`MeetingRoom`) і **індивідуальне робоче місце** (`Desk`). Обидва типи бронюються за одним правилом перетину слотів і відображаються на інтерактивній карті поверху.

---

## Зміст

- [Основні можливості](#основні-можливості)
- [Технологічний стек](#технологічний-стек)
- [Архітектура та структура проєкту](#архітектура-та-структура-проєкту)
- [Запобігання подвійним бронюванням](#запобігання-подвійним-бронюванням)
- [Швидкий старт через Docker Compose](#швидкий-старт-через-docker-compose)
- [Локальний запуск без Docker](#локальний-запуск-без-docker)
- [Конфігурація](#конфігурація)
- [Ролі та права доступу](#ролі-та-права-доступу)
- [Сторінки інтерфейсу](#сторінки-інтерфейсу)
- [API та SignalR](#api-та-signalr)
- [Тестування](#тестування)

---

## Основні можливості

- **Реєстрація та автентифікація:** JWT-токени поверх ASP.NET Core Identity з ролями `User` та `Admin`. Під час реєстрації зберігаються ім’я, прізвище та відображуване ім’я. Кожен обліковий запис отримує унікальний порядковий номер (`UserNumber`).
- **Переговорні та робочі місця:** один каталог просторів із зоною, описом розташування, місткістю (для місця завжди `1`) і координатами на карті поверху.
- **Карта коворкінгу:** план поверху з зонами «Переговорні», «Тиха зона» та «Open Space». Користувач обирає день, час і тривалість і бачить, які кімнати та місця вільні в цьому вікні.
- **Інтерактивний розклад у реальному часі:** оновлення слотів через SignalR (`/hubs/bookings`) без перезавантаження сторінки.
- **Захист від гонки запитів:** транзакційне блокування рядка простору (`SELECT ... FOR UPDATE`) у PostgreSQL не дає двом користувачам одночасно зайняти той самий слот.
- **Повний цикл бронювання:** створення, перегляд, перенесення часу, зміна назви та скасування. Тривалість одного бронювання — від 15 хвилин до 8 годин, не далі ніж на 365 днів уперед.
- **Приватність зустрічей:** назву чужої зустрічі бачить лише її власник та адміністратор; інші користувачі бачать слот як «Зайнято».
- **Адмін-панель:** кімнати та місця (створення, редагування, активація/деактивація, координати на карті), усі бронювання, а також користувачі — пошук за номером, ім’ям чи email, зміна профілю й ролі, видалення облікового запису. Адміністратор може створити бронювання від імені іншого користувача.
- **Сучасний UI:** світлий корпоративний SaaS-дизайн із перемикачем темної теми, адаптивною версткою та українською локалізацією.

---

## Технологічний стек

### Backend
- **.NET 10 / ASP.NET Core Web API**
- **Entity Framework Core 10** + **Npgsql.EntityFrameworkCore.PostgreSQL**
- **PostgreSQL 16**
- **ASP.NET Core Identity** + **JWT Bearer Authentication**
- **SignalR** (self-hosted або Azure SignalR Service за потреби)
- **FluentValidation** і **RFC 7807 ProblemDetails**
- **OpenAPI** (`/openapi/v1.json` у середовищі `Development`)

### Frontend (`src/client`)
- **React 19** + **TypeScript 5.8**
- **Vite 6**
- **Tailwind CSS v4**
- **React Router v7**
- **`@microsoft/signalr`**
- **`lucide-react`**

### Інфраструктура та тестування
- **Docker** (multi-stage збірка: Node 22 для фронтенду + .NET 10 SDK/ASP.NET Runtime)
- **Docker Compose** (`src/docker-compose.yml`)
- **xUnit** + **Xunit.SkippableFact**

---

## Архітектура та структура проєкту

Проєкт побудований за принципами **Clean Architecture** (залежності спрямовані всередину: `WebAPI` → `Application`, `Infrastructure` → `Domain`):

```text
MeetingRoomBooking.slnx
├── src/
│   ├── MeetingRoomBooking.Domain/           # Room (кімната або місце), Booking, TimeSlot, політика бронювання
│   ├── MeetingRoomBooking.Application/      # Порти, сервіси, команди, DTO, валідація
│   ├── MeetingRoomBooking.Infrastructure/   # EF Core (PostgreSQL), міграції, Identity, JWT, SignalR
│   ├── MeetingRoomBooking.WebAPI/           # Контролери, контракти запитів, обробка помилок, хостинг SPA
│   ├── client/                              # React + TypeScript + Vite + Tailwind CSS фронтенд
│   ├── Dockerfile                           # Multi-stage образ (Node + .NET 10)
│   ├── docker-compose.yml                   # Сервіси PostgreSQL 16 (db) та WebAPI+SPA (api)
│   └── .dockerignore
└── tests/
    └── MeetingRoomBooking.Tests/            # Модульні тести домену та тести конкурентності
```

Сутності простору (`Room`) мають тип `SpaceType` (`MeetingRoom = 1`, `Desk = 2`), зону (`Zone`) і координати карти (`MapX` 0–1000, `MapY` 0–600). Деактивований простір зберігає історію бронювань, але не приймає нових.

---

## Запобігання подвійним бронюванням

Конфлікт бронювань визначається як перетин напіввідкритих UTC-інтервалів `[StartUtc, EndUtc)`:

```sql
existing.StartUtc < requested.EndUtc AND existing.EndUtc > requested.StartUtc
```

Оскільки звичайне `UNIQUE`-обмеження не контролює перетин діапазонів, у `UnitOfWork.ExecuteInRoomScopeAsync` використовується **песимістичне блокування рядка простору** на рівні ізоляції `READ COMMITTED`:

1. Відкривається транзакція PostgreSQL (`READ COMMITTED`).
2. Виконується `SELECT 1 FROM "Rooms" WHERE "Id" = @roomId FOR UPDATE` — паралельні запити на той самий простір стають у чергу, тоді як запити на різні кімнати та місця виконуються паралельно.
3. Перевіряється наявність конфліктних підтверджених бронювань (`Status = Confirmed`).
4. Якщо конфлікту немає — додається нове бронювання й комітиться транзакція; інакше повертається `409 Conflict`.
5. Для захисту від одночасного редагування одного бронювання використовується оптимістичне блокування через системну колонку PostgreSQL `xmin` (`IsRowVersion()`).
6. Події в SignalR публікуються лише **після успішного коміту** транзакції.

Правила вікна (`BookingPolicy`): мінімум 15 хвилин, максимум 8 годин, горизонт бронювання — 365 днів, допуск на розсинхрон годинника — 1 хвилина.

---

## Швидкий старт через Docker Compose

### Вимоги
- **Docker Desktop** (запущений Linux-контейнерний рушій)

### Запуск
Перейдіть у папку `src/` та запустіть збірку й старт контейнерів:

```bash
cd src
docker compose up --build
```

Після запуску:
- **Веб-застосунок (UI + API):** <http://localhost:8080>
- **OpenAPI JSON (Development):** <http://localhost:8080/openapi/v1.json>
- **PostgreSQL 16:** `localhost:5433` (користувач `mrb`, пароль `mrb_password`, БД `meetingrooms`)

На першому старті система автоматично:
1. Застосує міграції EF Core до PostgreSQL.
2. Створить ролі `Admin` та `User`.
3. Створить тестового адміністратора:
   - **Email:** `admin@mrb.local`
   - **Пароль:** `AdminPassword123!`
4. Додасть початкові простори на карті поверху:
   - переговорні **Aurora** (12 місць), **Borealis** (6), **Cascade** (20) у зоні «Переговорні»;
   - 8 робочих місць **A-01…A-04** («Тиха зона») та **B-01…B-04** («Open Space»).

Для зупинки:
```bash
docker compose down
```
Дані бази зберігаються у Docker volume `pgdata`.

---

## Локальний запуск без Docker

### Вимоги
- [.NET SDK 10.0](https://dotnet.microsoft.com/download)
- [Node.js 22+](https://nodejs.org/) та `npm`
- Локальний **PostgreSQL 16+**

### Кроки запуску

1. **Запуск бекенду:**
   За замовчуванням у режимі `Development` використовується рядок підключення:
   `Host=localhost;Port=5432;Database=meetingrooms;Username=mrb;Password=mrb_password`
   (або задайте власний через `dotnet user-secrets set "ConnectionStrings:Default" "..."`).

   ```bash
   dotnet restore
   dotnet run --project src/MeetingRoomBooking.WebAPI
   ```
   API запуститься на <http://localhost:5159> (порт із `launchSettings.json`).

2. **Запуск фронтенду в режимі розробки (HMR):**
   ```bash
   cd src/client
   npm install
   npm run dev
   ```
   Vite dev-сервер запуститься на <http://localhost:5173>. За потреби оновіть `target` у `src/client/vite.config.ts` на порт локального бекенду (`http://localhost:5159`).

3. **Робота з міграціями EF Core:**
   ```bash
   dotnet ef migrations add <MigrationName> \
     --project src/MeetingRoomBooking.Infrastructure \
     --startup-project src/MeetingRoomBooking.WebAPI \
     --output-dir Persistence/Migrations
   ```

---

## Конфігурація

Основні параметри конфігурації (через змінні середовища або `dotnet user-secrets`):

| Ключ | Обов'язковий | Опис |
|---|---|---|
| `ConnectionStrings:Default` | поза `Development` | Рядок підключення PostgreSQL |
| `Jwt:SigningKey` | поза `Development` | Секретний ключ HMAC-SHA256 (мінімум 32 байти) |
| `Jwt:Issuer` | ні | Видавець токена (за замовчуванням `MeetingRoomBooking`) |
| `Jwt:Audience` | ні | Авдиторія токена (за замовчуванням `MeetingRoomBooking`) |
| `Jwt:TokenLifetimeMinutes` | ні | Час життя токена в хвилинах (за замовчуванням `60`) |
| `Seed:ApplyMigrations` | ні | Автоматичне застосування міграцій при старті (`true` у `Development`) |
| `Seed:SampleRooms` | ні | Створення тестових кімнат і робочих місць при порожній БД (`true` у `Development`) |
| `Seed:AdminEmail` | ні | Email адміністратора для автоматичного створення |
| `Seed:AdminPassword` | ні | Пароль адміністратора |
| `Azure:SignalR:ConnectionString` | ні | Опційний рядок підключення Azure SignalR Service |

---

## Ролі та права доступу

| Дія | User | Admin |
|---|---|---|
| Перегляд активних кімнат, місць, карти та розкладу | так | так |
| Створення власного бронювання | так | так |
| Перенесення / скасування власного бронювання | так | так |
| Перегляд назв чужих зустрічей | ні | так |
| Перегляд, зміна, скасування будь-яких бронювань | ні | так |
| Бронювання від імені іншого користувача | ні | так |
| Створення, редагування, активація/деактивація кімнат і місць | ні | так |
| Перегляд користувачів, зміна профілю й ролі, видалення облікового запису | ні | так |

---

## Сторінки інтерфейсу

| Маршрут | Призначення |
|---|---|
| `/` | Привітальна сторінка системи |
| `/login` | Сторінка входу (із кнопкою підстановки тестового адміністратора) |
| `/register` | Реєстрація: ім’я, прізвище, email і індикатор надійності пароля |
| `/dashboard` | Огляд: статистика просторів, що зараз вільно, найближчі зустрічі |
| `/map` | Карта коворкінгу: дата, час, тривалість і бронювання прямо з плану поверху |
| `/rooms` | Каталог кімнат і робочих місць із пошуком, фільтром типу та місткості |
| `/rooms/:id` | Інтерактивний календар простору з вибором дати, тривалості та SignalR Live |
| `/bookings` | Мої бронювання (активні й скасовані, перенесення, скасування) |
| `/admin` | Адмін-панель: простори, усі бронювання, користувачі |
| `/profile` | Профіль (номер користувача, ролі) і перемикач теми |

---

## API та SignalR

### Автентифікація

- `POST /api/auth/register` — реєстрація (`email`, `password`, `firstName`, `lastName`, опційно `displayName`); роль `User`, у відповіді JWT і профіль
- `POST /api/auth/login` — вхід та отримання JWT
- `GET /api/auth/me` — профіль поточного користувача (`userNumber`, ім’я, ролі)

### Користувачі (`Admin`)

- `GET /api/users` — список облікових записів
- `PUT /api/users/{userId}` — зміна email, імені, прізвища та ролі (`isAdmin`)
- `DELETE /api/users/{userId}` — видалення облікового запису (не можна видалити себе)

### Простори

- `GET /api/rooms` — активні кімнати та місця (`?includeInactive=true` для `Admin`)
- `GET /api/rooms/{id}` — деталі простору (`type`, `zone`, `mapX`, `mapY`, `capacity`, `location`)
- `GET /api/rooms/{id}/availability?from=&to=` — зайняті слоти (назви маскуються для чужих бронювань)
- `POST /api/rooms`, `PUT /api/rooms/{id}` — створення й редагування (`Admin`): назва, місткість, розташування, тип, зона, координати карти
- `POST /api/rooms/{id}/activate`, `POST /api/rooms/{id}/deactivate` — активація та деактивація (`Admin`)

### Бронювання

- `GET /api/bookings?from=&to=&includeCancelled=` — власні бронювання, або всі для `Admin`
- `GET /api/bookings/{id}` — одне бронювання
- `POST /api/bookings` — резервування слота; `onBehalfOfUserId` доступний лише адміністратору
- `PUT /api/bookings/{id}` — перенесення часу та опційна зміна назви
- `DELETE /api/bookings/{id}` — скасування

### SignalR Hub (`/hubs/bookings`)
- Методи клієнта: `SubscribeToRoom(roomId)`, `UnsubscribeFromRoom(roomId)`
- Події сервера: `BookingCreated`, `BookingUpdated`, `BookingCancelled`

---

## Тестування

```bash
dotnet test
```

У тестовому наборі (`tests/MeetingRoomBooking.Tests`):
- **Модульні тести домену** (`TimeSlot`, `Booking`, `Room`) — інваріанти інтервалів, перетини, нормалізація UTC, життєвий цикл бронювання, тип простору та місткість робочого місця.
- **7 тестів конкурентності (`DoubleBookingTests`)** — реальні гонки запитів проти PostgreSQL (паралельні запити на один слот, різні простори, перенесення). Якщо локальний PostgreSQL недоступний, ці тести пропускаються (`SKIP`); власний сервер задається змінною середовища `MRB_TEST_CONNECTION`.
