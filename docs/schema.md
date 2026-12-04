# Схема базы данных Settle

## Назначение

База хранит профиль гостя, справочник отелей и их фотографий, а также бронирования, пришедшие из внешнего источника. Статус оплаты вычисляется из общей и оплаченной сумм. Роли не хранятся в редактируемом профиле: авторизационная роль находится в защищённом `app_metadata` Supabase Auth.

## Таблицы

### `profiles` — профиль гостя

| Поле | Тип | Ограничения и назначение |
| --- | --- | --- |
| `user_id` | `uuid` | PK и FK на `auth.users.id`, удаление вместе с учётной записью |
| `email` | `text` | Обязательный адрес, синхронизируется с Supabase Auth |
| `full_name` | `text` | Обязательное непустое имя, до 120 символов |
| `phone` | `text` | Необязательный номер, до 32 символов |
| `created_at`, `updated_at` | `timestamptz` | Создание и автоматическое обновление записи |

Профиль создаётся триггером при регистрации. Гость может читать свой профиль и менять только имя и телефон. Роль в профиле отсутствует.

### `hotels` — отели

| Поле | Тип | Ограничения и назначение |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `slug` | `text` | Уникальный непустой ключ для учебных данных |
| `name`, `city`, `address` | `text` | Обязательные непустые данные для карточки и деталей |
| `latitude`, `longitude` | `double precision` | Необязательные координаты с проверкой диапазона |
| `check_in_time`, `check_out_time` | `time` | Время заселения/выезда; по умолчанию 14:00/12:00 |
| `contact_phone`, `contact_email`, `website` | `text` | Необязательные контакты |
| `wifi_network`, `wifi_password` | `text` | Необязательные секреты Wi-Fi; прямой SELECT для них запрещён |
| `created_at`, `updated_at` | `timestamptz` | Создание и автоматическое обновление записи |

Гость читает только публичные столбцы отеля, связанного с его бронированием. Учётные данные Wi-Fi возвращаются только функцией `get_booking_wifi` для активного бронирования со статусом `checked_in`; администратор может вызвать её для любого бронирования.

### `hotel_photos` — фотографии отеля

| Поле | Тип | Ограничения и назначение |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `hotel_id` | `uuid` | FK на `hotels.id`, удаление фотографий вместе с отелем |
| `storage_path` | `text` | Уникальный непустой путь в закрытом bucket `hotel-photos` |
| `alt_text` | `text` | Обязательное описание для доступности |
| `sort_order` | `integer` | Порядок в галерее, неотрицательный; уникален внутри отеля |
| `created_at`, `updated_at` | `timestamptz` | Создание и автоматическое обновление записи |

Файл хранится в Supabase Storage, в таблице хранится только путь. Гость читает метаданные и файл, если у него есть бронирование этого отеля; управление доступно администратору.

### `bookings` — бронирования

| Поле | Тип | Ограничения и назначение |
| --- | --- | --- |
| `id` | `uuid` | PK; сохраняется при редактировании |
| `guest_id` | `uuid` | FK на `profiles.user_id` |
| `hotel_id` | `uuid` | FK на `hotels.id`; удаление отеля с бронированиями запрещено |
| `external_source`, `external_booking_id` | `text` | Непустой источник и внешний ID; пара уникальна |
| `check_in`, `check_out` | `date` | Выезд должен быть позже заезда |
| `check_in_time`, `check_out_time` | `time NOT NULL` | Локальные времена с дефолтом 14:00/12:00 |
| `status` | `text` | `confirmed`, `checked_in`, `completed` или `cancelled`; по умолчанию `confirmed` |
| `room_type` | `text` | Обязательный непустой тип номера |
| `room_number` | `text` | Необязательный номер комнаты |
| `floor` | `smallint` | Необязательный этаж |
| `guest_count` | `smallint` | От 1 до 12; по умолчанию 1 |
| `total_amount`, `paid_amount` | `numeric(12,2)` | Стоимость строго больше нуля; оплаченная сумма от 0 до общей |
| `remaining_amount` | `numeric(12,2)` | Сгенерированное поле `total_amount - paid_amount` |
| `payment_status` | `text` | Сгенерированное поле: `unpaid`, `partially_paid` или `paid` |
| `currency` | `text` | Код из трёх заглавных букв; по умолчанию `RUB` |
| `payment_due_date` | `date` | Необязательный срок оплаты |
| `receipt_path` | `text` | Необязательный путь в `booking-receipts`; начинается с ID этого бронирования |
| `created_at`, `updated_at` | `timestamptz` | Создание и автоматическое обновление записи |

Сумма к оплате и состояние оплаты не редактируются отдельно — база вычисляет их из сумм. Показанный пользователю статус бронирования может зависеть от `status` и дат: например, подтверждённое бронирование в день заезда отображается как «Можно заселяться».

## Связи

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "создаёт"
  PROFILES ||--o{ BOOKINGS : "гость"
  HOTELS ||--o{ BOOKINGS : "размещение"
  HOTELS ||--o{ HOTEL_PHOTOS : "галерея"

  PROFILES {
    uuid user_id PK
    text email
    text full_name
  }
  HOTELS {
    uuid id PK
    text slug UK
    text name
    text city
    text address
  }
  HOTEL_PHOTOS {
    uuid id PK
    uuid hotel_id FK
    text storage_path UK
    integer sort_order
  }
  BOOKINGS {
    uuid id PK
    uuid guest_id FK
    uuid hotel_id FK
    text external_source
    text external_booking_id
    date check_in
    date check_out
    text status
    numeric total_amount
    numeric paid_amount
    numeric remaining_amount "generated"
    text payment_status "generated"
  }
```

## Индексы и автоматизация

- Уникальные ограничения: `hotels.slug`, `hotel_photos.storage_path`, пара `(hotel_id, sort_order)` и пара `(external_source, external_booking_id)`.
- Индексы бронирований по гостю и дате, отелю и периоду, а также статусу; индекс галереи по отелю и порядку.
- Триггер обновляет `updated_at` при изменении профиля, отеля, фотографии и бронирования.
- Триггеры Auth назначают новым аккаунтам роль `guest`, создают профиль и синхронизируют email.
- Storage содержит закрытые buckets `hotel-photos` и `booking-receipts`; MIME-типы и максимальный размер файлов ограничены миграцией.

## Миграции и порядок применения

Для уже созданного проекта через Dashboard:

1. Проверьте, что выбрана нужная среда Settle, и сделайте резервную копию перед изменением схемы.
2. Откройте **SQL Editor**, скопируйте содержимое `supabase/migrations/20261203000100_settle_schema.sql` и выполните его один раз от имени владельца проекта.
3. Убедитесь в Dashboard, что созданы четыре таблицы, политики RLS и закрытые buckets `hotel-photos` и `booking-receipts`.
4. Создайте тестового гостя через Auth (не SQL-вставкой в `auth.users`), затем выполните `supabase/seed.sql` в SQL Editor, чтобы добавить вымышленные записи.

Для локальной БД установите Supabase CLI и Docker, инициализируйте локальную конфигурацию проекта, затем выполните `supabase start` и `supabase db reset --no-seed`. После этого создайте гостя через локальный Auth и запустите seed. CLI не установлен в текущей рабочей среде, а удалённая база этой работой не изменялась. Если позже применять через CLI, сначала свяжите проект и проверьте план миграции; удалённый `db push` выполнять только после отдельного подтверждения владельца.

Миграция создаёт четыре прикладные таблицы и два Storage bucket. Она не включает реальные платёжные данные, пароли гостей или записи пользователей; seed содержит только вымышленные отельные сведения и бронирования.

При чтении `hotels` через PostgREST указывайте только доступные столбцы из GRANT. `wifi_network` и `wifi_password` намеренно исключены из обычного `select=*` и читаются отдельным вызовом `get_booking_wifi` после проверки доступа.
