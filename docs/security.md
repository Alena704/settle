# Безопасность базы Settle

## Роли и доверенная граница

В JWT проверяется только `app_metadata.role`. Новые аккаунты получают `guest` триггером при вставке в `auth.users`. Клиентские поля `user_metadata` для назначения роли не используются. Назначать `admin` может только владелец проекта через доверенную административную операцию Supabase Auth; такую операцию нельзя выполнять из браузера приложения. После смены `app_metadata` пользователь должен получить обновлённый JWT (например, повторно войти).

Ключ `service_role` запрещено использовать в клиенте и для обычных операций приложения. Браузер и серверный рендеринг работают с publishable key и пользовательским JWT; безопасность пользовательских запросов обеспечивает PostgreSQL RLS. Secret values не записываются в этот документ.

## Матрица доступа

| Ресурс | Не вошёл | Гость | Администратор |
| --- | --- | --- | --- |
| `profiles` | Нет доступа | Чтение своей строки; изменение только `full_name` и `phone` | Чтение профилей; редактирование профиля другого пользователя не разрешено |
| `hotels` | Нет доступа | Чтение разрешённых публичных столбцов отеля, на который есть своё бронирование | Чтение разрешённых публичных столбцов |
| `hotels.wifi_network`, `hotels.wifi_password` | Нет доступа | Нет прямого SELECT; доступ через RPC только для собственного активного `checked_in` бронирования | Доступ через RPC |
| `hotel_photos` | Нет доступа | Чтение фото-метаданных отеля со своим бронированием | Полный CRUD метаданных |
| `bookings` | Нет доступа | Только SELECT собственных бронирований | SELECT, INSERT, UPDATE, DELETE |
| Storage `hotel-photos` | Нет доступа | Чтение файлов отеля, на который есть своё неотменённое бронирование | Чтение, загрузка, изменение и удаление |
| Storage `booking-receipts` | Нет доступа | Чтение квитанции только собственного бронирования | Чтение, загрузка, изменение и удаление |

Роль `authenticated` имеет SQL-привилегии, нужные для CRUD-операций, но политики `bookings_admin_manage` разрешают их только JWT с `app_metadata.role = admin`. Гостевой INSERT блокируется RLS, а UPDATE/DELETE не находят доступных строк. Поэтому прямой REST-запрос не может обойти интерфейс и изменить бронирование. Для Storage используются стандартные права Supabase API и отдельные RLS-политики на `storage.objects`.

## Проверки целостности на стороне БД

Ограничения миграции отвергают пустые обязательные поля, недопустимый статус, выезд не позже заезда, число гостей вне 1–12, отрицательные/нулевые общие суммы, отрицательную оплату, оплату выше общей суммы, неверный код валюты и повтор пары внешнего источника с ID. `remaining_amount` и `payment_status` — сгенерированные столбцы, поэтому пользователь не может передать им несогласованное значение. Внешние ключи проверяют существование гостя и отеля. ID бронирования — неизменяемая первичная идентичность строки; UPDATE сохраняет её, если явно не выполняется запрещённая смена PK.

## Прямые проверки после применения миграции

Ниже — воспроизводимые запросы к Supabase API. Переменные `$GUEST_JWT`, `$ADMIN_JWT` и `$FOREIGN_BOOKING_ID` задаются локально; токены и ID не вставляйте в документацию или чат. `Prefer: return=representation` позволяет видеть строки, реально затронутые записью.

```bash
# Анонимное чтение (только publishable key, без Authorization)
curl -i "$SUPABASE_URL/rest/v1/bookings?select=id&limit=1" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY"

# Чтение чужой записи гостем
curl -i "$SUPABASE_URL/rest/v1/bookings?select=id&id=eq.$FOREIGN_BOOKING_ID" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $GUEST_JWT"

# Изменение чужой записи гостем; ответ показывает затронутые строки
curl -i -X PATCH "$SUPABASE_URL/rest/v1/bookings?id=eq.$FOREIGN_BOOKING_ID" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $GUEST_JWT" \
  -H 'Content-Type: application/json' -H 'Prefer: return=representation' \
  --data '{"room_type":"Проверка запрета изменения"}'

# Попытка записать admin в изменяемые user_metadata гостя.
# Затем GET /auth/v1/user показывает, что app_metadata.role остаётся guest.
curl -i -X PUT "$SUPABASE_URL/auth/v1/user" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $GUEST_JWT" \
  -H 'Content-Type: application/json' --data '{"data":{"role":"admin"}}'

# Некорректные данные напрямую через REST API (подставьте существующие UUID отеля/профиля)
curl -i -X POST "$SUPABASE_URL/rest/v1/bookings" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $ADMIN_JWT" \
  -H 'Content-Type: application/json' -H 'Prefer: return=representation' \
  --data '{"guest_id":"<GUEST_UUID>","hotel_id":"<HOTEL_UUID>","external_source":"audit","external_booking_id":"<UNIQUE_ID>","check_in":"2027-01-10","check_out":"2027-01-12","room_type":"Проверочный номер","guest_count":1,"total_amount":1000,"paid_amount":0,"currency":"RUB","floor":301}'
```

Фактические ответы получены 4 декабря 2026 автоматизированным тестом `tests/e2e/security.spec.ts` с тестовыми аккаунтами. Ниже приведена только безопасная проекция ответов; значения токенов, аккаунтов и UUID не сохранялись.

| Запрос | Фактический HTTP и тело/эффект |
| --- | --- |
| Анонимный `GET /rest/v1/bookings` | `401`, JSON `{"code":"42501"}` |
| Гостевой `GET` по ID чужого бронирования | `200`, тело `[]` |
| Гостевой `PATCH` чужого бронирования с `return=representation` | `200`, тело `[]`; последующее чтение администратором подтвердило, что исходное значение не изменилось |
| `PUT /auth/v1/user` с `user_metadata.role=admin`, затем чтение пользователя | `200`; `user_metadata.role` стал `admin`, доверенный `app_metadata.role` остался `guest` |
| `POST /rest/v1/bookings` с `floor=301` | `400`, JSON-код `23514` |
| Такой же `POST` с `paid_amount=1.001` | `400`, JSON-код `23514` |
| Такой же `POST` с `total_amount=10000000000` | `400`, JSON-код `23514` |

Проверка самоназначения показывает, что редактирование пользовательских метаданных возможно, но само по себе не меняет доверенную роль. Попытка передать `app_metadata` через обычный `/auth/v1/user` в тесте не выполнялась; назначение роли остаётся только серверной административной операцией.

| Проверка | Ожидаемый результат |
| --- | --- |
| SELECT `bookings` без сессии | API отклоняет запрос (401/403); строк нет |
| SELECT `bookings` как гость A | Только строки A; строки B не возвращаются |
| SELECT `hotels` для отеля без своего бронирования | Строка не возвращается |
| INSERT/UPDATE/DELETE `bookings` как гость A | INSERT отклонён политикой; UPDATE/DELETE не изменяют ни одну строку |
| PATCH ID бронирования гостя B токеном гостя A | Строка B не видна через RLS и остаётся неизменной |
| INSERT `bookings` с `paid_amount > total_amount` как admin | Отклонён CHECK constraint |
| INSERT с `check_out <= check_in`, пустым `room_type` или невалидным status | Отклонён CHECK constraint |
| INSERT дублирующей пары source/external ID как admin | Отклонён UNIQUE constraint |
| Попытка записать `{role: "admin"}` в `user_metadata` и запросить admin CRUD | Не даёт admin-доступа; политики проверяют только `app_metadata` |
| Прямой SELECT Wi-Fi столбцов гостем | Отклонён column-level GRANT |
| `get_booking_wifi` для чужого/предстоящего/завершённого бронирования гостем | Пустой результат |
| `complete_guest_check_in` без гостевой роли, для чужого бронирования или вне дат проживания | `false`, строка не меняется |
| `complete_guest_check_in` для собственного активного бронирования `confirmed` | Меняется только `status` на `checked_in` |
| Повторный `complete_guest_check_in` для того же активного `checked_in` бронирования | `true`, повторная запись не выполняется |
| Прямой UPDATE полей бронирования гостем | RLS не даёт изменить строку; функция заселения принимает только ID и меняет только статус |
| Чтение чужой квитанции по известному Storage path | Запрещено Storage RLS |
| Чтение фото без бронирования отеля | Запрещено Storage RLS |

### Проверки RPC заселения

Миграция `20261211000100_guest_check_in_rpc.sql` добавляет `complete_guest_check_in(uuid)`. Функция доступна только роли `authenticated`, проверяет гостевую роль из доверенного `app_metadata`, владельца, статус и даты на стороне PostgreSQL. Она обновляет только `status`; прямой гостевой UPDATE бронирований по-прежнему закрыт RLS. Миграция применена в проекте Settle через SQL Editor; проверено, что функция работает как `SECURITY DEFINER`, вызов разрешён роли `authenticated` и закрыт для `anon`. E2E-проверки в `tests/e2e/security.spec.ts` создают отдельные временные бронирования и удаляют только их после проверки: актуальный период, будущая дата, чужая запись, повторный вызов, неизменность других полей и доступность Wi-Fi после заселения.

Экранный сценарий в `tests/e2e/hotel-entry.spec.ts` проходит интерфейсом от открытия номера к заселению и Wi-Fi, проверяет сохранение после перезагрузки, копирование обоих значений и повторное нажатие; исходный статус основной тестовой брони восстанавливается после сценария. Полный локальный прогон Playwright после применения миграции: 6 тестов пройдены. Тестовые записи проверки безопасности удалены. Само открытие замка остаётся имитацией в прототипе; меняется только разрешённый статус бронирования.

Ожидаемые результаты выше описывают свойства политик. Фактические результаты текущего прогона приведены в разделе «Статус проверок» ниже; не включайте в отчёт JWT, ключи или персональные данные.

## История Git и секреты

Перед публикацией проверьте всю историю, включая удалённые ветки и теги, локальным секрет-сканером в режиме маскирования (`--redact`). Сохраните отчёт без значений секретов. Если найден действующий секрет, сначала отзовите/перевыпустите его в исходном сервисе, затем обновите локальное окружение и безопасно очистите историю по процедуре владельца репозитория. Одна лишь очистка текущего файла не делает ранее опубликованный секрет безопасным.

Не помещайте сюда значения переменных окружения, JWT, пароли или service-role ключ. Перед публикацией изменений в Git и доступную историю нужно проверить секрет-сканером в режиме маскирования; результаты предыдущей проверки и текущего финального аудита указаны ниже.

## Статус проверок — 4 декабря 2026

Схема и политики применены в Supabase. 4 декабря 2026 повторно выполнен полный локальный E2E-прогон с тестовыми аккаунтами: все три сценария прошли. `security.spec.ts` обращается к Supabase API с пользовательскими JWT и проверяет фактические ответы, а не только SQL Editor.

| Проверка | Результат |
| --- | --- |
| Анонимный прямой запрос `GET /rest/v1/bookings` | HTTP 401, код PostgREST `42501`, строки не возвращены; анонимное чтение закрыто |
| Вход гостя и администратора, перенаправление по роли, административный CRUD и переход к списку после удаления | `tests/e2e/auth-admin.spec.ts` — пройдено в Chromium; проверены URL списка, создание, изменение, удаление и отсутствие удалённой записи |
| RLS, роли, запрет гостю менять бронирования, ограничения и административные операции | `tests/e2e/security.spec.ts` — пройдено; прямые API-ответы приведены выше |
| Главный экран и `/api/health` | `tests/e2e/start.spec.ts` — пройдено в Chromium |
| Совокупный E2E-прогон | `CI=1 npm run test:e2e`: 3 пройдены, ошибок нет, Chromium |
| Серверная валидация | `npm test` и прямые API-проверки ограничений — пройдены |
| Фото отелей на `/bookings` | Safari и Chromium визуально проверены: фото заполняет контейнер `object-fit: cover`, края и кнопка находятся внутри карточки; экран деталей проверен в Safari |
| `.env.local`, отчёты и трассы Playwright | `.env.local` и содержимое `test-results/` игнорируются Git; проверено через `git check-ignore`, эти файлы не отслеживаются |
| Gitleaks по доступной Git-истории | Gitleaks 8.30.1 из официального релиза; SHA-256 архива проверен по опубликованному файлу контрольных сумм. `gitleaks git --log-opts="--all --full-history" --redact .` завершился без срабатываний. Отчёт: [`docs/security/gitleaks-history-2026-12-04.json`](security/gitleaks-history-2026-12-04.json) |
| Изменения рабочей копии | Исторический отчёт выше не включает незакоммиченные правки. Дополнительное сканирование всей рабочей папки нашло 14 совпадений только в игнорируемых `.env.local` и `.next/`: локальные значения окружения и автоматически созданные Next.js ключи runtime. Эти файлы не отслеживаются Git и исключены `.gitignore`; совпадений в файлах проекта не найдено |
| Локальные и временные файлы | `.env.local`, `.next/`, `test-results/` и `playwright-report/` исключены правилами `.gitignore`; они не отслеживаются Git |

### Покрытие требований документацией

| Критерий | Где описан | Оценка полноты |
| --- | --- | --- |
| Схема и миграции | `supabase/migrations/20261203000100_settle_schema.sql`, `docs/schema.md` | Описаны четыре таблицы, связи, ограничения, триггеры, buckets и порядок применения миграции |
| CRUD и ошибки | `docs/schema.md`, этот документ, `tests/e2e/auth-admin.spec.ts`, `tests/unit/booking-validation.test.ts` | Описаны ограничения и проверки; CRUD проверен E2E. Ошибки формы и сервера должны быть показаны в демонстрации |
| Авторизация и роли | `docs/schema.md`, `docs/security.md`, `CLAUDE.md` | Описаны роли, доверенный `app_metadata`, выдача гостевой роли и запрет самоназначения admin |
| RLS и проверка доступа | Этот документ, миграция, `tests/e2e/security.spec.ts` | Есть матрица доступа, сценарии прямых запросов и прошедший локальный security E2E; примеры SQL Editor явно имитируют роль и claims |
| Секреты | `README.md`, этот документ, `.gitignore`, `.env.example` | Описаны правила хранения, проверены история и текущее дерево с маскированием; локальные секреты не отслеживаются |
| Ограничения агента | `CLAUDE.md`, раздел «Ограничения агента» | Зафиксированы запрет гостевого CRUD, самоназначения admin, отключения RLS и применения `service_role` в обычных операциях |

Gitleaks 8.30.1 для Apple Silicon был загружен из [официального релиза](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1); SHA-256 архива совпал с опубликованным файлом контрольных сумм. Команда аудита:

```bash
gitleaks git --log-opts="--all --full-history" --redact .
```

Сканирование охватывает Git refs, присутствовавшие локально (`main`, `origin/main`); удалённые refs, которые не были получены в эту копию, оно проверить не может. Не добавляйте неотредактированный отчёт в репозиторий.

## Ручная проверка RLS через SQL Editor

SQL Editor обычно подключён с повышенными правами. Поэтому одного запроса из редактора недостаточно: для проверки нужно в транзакции установить роль `authenticated` и claims, которые использует `auth.uid()` / `auth.jwt()`. Подставляйте UUID тестового пользователя из `auth.users`; пароль или ключ для этого не нужен. Сначала подтвердите ожидаемую роль пользователя запросом к `raw_app_meta_data`, затем подставьте именно её.

Безопасный read-only пример для гостя:

```sql
BEGIN;
SELECT set_config('request.jwt.claim.sub', '<GUEST_USER_UUID>', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', '<GUEST_USER_UUID>',
    'role', 'authenticated',
    'app_metadata', json_build_object('role', 'guest')
  )::text,
  true
);
SET LOCAL ROLE authenticated;

SELECT current_user, auth.uid(), auth.jwt() -> 'app_metadata' ->> 'role';
SELECT id, guest_id FROM public.bookings ORDER BY check_in;
SELECT count(*) = 0 AS no_foreign_bookings_visible
FROM public.bookings WHERE guest_id <> auth.uid();

ROLLBACK;
```

Повторите read-only проверку в отдельной транзакции для администратора, заменив UUID и `app_metadata.role` на `admin`. Сначала убедитесь, что проверочная строка показывает `authenticated`, UUID нужного пользователя и нужную роль. Не запускайте проверки от имени владельца/`postgres` без `SET LOCAL ROLE authenticated` и корректных claims.

Безопасный шаблон admin CRUD в транзакции: `<ADMIN_USER_UUID>` замените UUID существующего администратора. Уникальный источник генерируется внутри транзакции. Все операции должны вернуть строку, после чего обязательно выполните `ROLLBACK`, чтобы тестовая запись не осталась в проекте.

```sql
BEGIN;
SELECT set_config('settle.audit.source', 'audit-' || gen_random_uuid()::text, true);
SELECT set_config('request.jwt.claim.sub', '<ADMIN_USER_UUID>', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT set_config(
  'request.jwt.claims',
  json_build_object('sub', '<ADMIN_USER_UUID>', 'role', 'authenticated',
    'app_metadata', json_build_object('role', 'admin'))::text,
  true
);
SET LOCAL ROLE authenticated;

INSERT INTO public.bookings
  (guest_id, hotel_id, external_source, external_booking_id, check_in, check_out,
   room_type, total_amount, paid_amount, currency)
SELECT auth.uid(), h.id, current_setting('settle.audit.source'), gen_random_uuid()::text,
       current_date + 30, current_date + 32, 'Временный проверочный номер', 1000, 0, 'RUB'
FROM public.hotels AS h ORDER BY h.id LIMIT 1
RETURNING id, external_source;

UPDATE public.bookings SET room_type = 'Проверочный номер обновлён'
WHERE external_source = current_setting('settle.audit.source') RETURNING id;
DELETE FROM public.bookings
WHERE external_source = current_setting('settle.audit.source') RETURNING id;
ROLLBACK;
```

Для запрета гостевых записей используйте отдельную транзакцию, выставив в claims роль `guest`, и адресуйте UPDATE/DELETE только на запись этого тестового гостя. Ожидаемый результат UPDATE/DELETE — 0 строк. Для INSERT используйте существующий отель и случайный источник/номер; ожидаемая ошибка политики — SQLSTATE `42501`. Запускайте команды по одной, не нажимайте Commit. После каждой проверки, включая ожидаемую ошибку, выполните `ROLLBACK`; если редактор пометил транзакцию как ошибочную, отправьте `ROLLBACK` отдельным запросом. Запись должна быть тестовой, а фильтры UPDATE/DELETE — точно ограничены её ID. Эти действия проверяют RLS только при отображённой проверочной строке `authenticated` и правильном `auth.uid()`/`auth.jwt()`.

Ниже — конкретная последовательность для гостя. Она берёт ID существующего бронирования этого гостя и отеля до переключения роли; если бронирований у гостя нет, UPDATE/DELETE нужно пропустить. Если INSERT по ошибке разрешится, он останется только внутри транзакции — сразу выполните `ROLLBACK`.

```sql
BEGIN;
SELECT set_config('settle.audit.source', 'audit-guest-' || gen_random_uuid()::text, true);
SELECT set_config('settle.audit.hotel_id', (SELECT id::text FROM public.hotels LIMIT 1), true);
SELECT set_config('settle.audit.target_id', coalesce((
  SELECT id::text FROM public.bookings WHERE guest_id = '<GUEST_USER_UUID>' LIMIT 1
), ''), true);
SELECT set_config('request.jwt.claim.sub', '<GUEST_USER_UUID>', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT set_config(
  'request.jwt.claims',
  json_build_object('sub', '<GUEST_USER_UUID>', 'role', 'authenticated',
    'app_metadata', json_build_object('role', 'guest'))::text,
  true
);
SET LOCAL ROLE authenticated;

SELECT current_user, auth.uid(), auth.jwt() -> 'app_metadata' ->> 'role';
SELECT id, guest_id FROM public.bookings;
UPDATE public.bookings SET room_type = room_type
WHERE id = nullif(current_setting('settle.audit.target_id'), '')::uuid RETURNING id;
DELETE FROM public.bookings
WHERE id = nullif(current_setting('settle.audit.target_id'), '')::uuid RETURNING id;
INSERT INTO public.bookings
  (guest_id, hotel_id, external_source, external_booking_id, check_in, check_out,
   room_type, total_amount, paid_amount, currency)
VALUES
  (auth.uid(), current_setting('settle.audit.hotel_id')::uuid,
   current_setting('settle.audit.source'), gen_random_uuid()::text,
   current_date + 30, current_date + 32, 'Проверка записи гостем', 1000, 0, 'RUB');
ROLLBACK;
```
