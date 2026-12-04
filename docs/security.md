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

Ниже — сценарии для Supabase REST API или SQL Editor с корректно установленными ролью PostgreSQL и JWT claims. Ожидаемые результаты описывают политики, но не заменяют фактический прогон.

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
| Чтение чужой квитанции по известному Storage path | Запрещено Storage RLS |
| Чтение фото без бронирования отеля | Запрещено Storage RLS |

Ожидаемые результаты выше описывают свойства политик. Фактические результаты текущего прогона приведены в разделе «Статус проверок» ниже; не включайте в отчёт JWT, ключи или персональные данные.

## История Git и секреты

Перед сдачей проверьте всю историю, включая удалённые ветки и теги, локальным секрет-сканером в режиме маскирования (`--redact`). Сохраните отчёт без значений секретов. Если найден действующий секрет, сначала отзовите/перевыпустите его в исходном сервисе, затем обновите локальное окружение и безопасно очистите историю по процедуре владельца репозитория. Одна лишь очистка текущего файла не делает ранее опубликованный секрет безопасным.

Не помещайте сюда значения переменных окружения, JWT, пароли или service-role ключ. Перед сдачей изменения для Git и доступную историю нужно проверить секрет-сканером в режиме маскирования; результаты предыдущей проверки и текущего финального аудита указаны ниже.

## Статус проверок — 4 декабря 2026

Схема и политики, по сообщению владельца проекта, применены в Supabase. В финальном локальном прогоне пользователя все три E2E-сценария прошли. Этот результат подтверждает прохождение тестовых сценариев приложения и RLS, но сам по себе не является независимой проверкой содержимого удалённой схемы.

| Проверка | Результат |
| --- | --- |
| Анонимный прямой запрос `GET /rest/v1/bookings` | HTTP 401, код PostgREST `42501`, строки не возвращены; анонимное чтение закрыто |
| Вход гостя и администратора, перенаправление по роли, административный CRUD и переход к списку после удаления | E2E `tests/e2e/auth-admin.spec.ts` пройден локально пользователем; сценарий проверяет URL списка и исчезновение удалённой записи |
| RLS, роли, запрет гостю менять бронирования, ограничения и административные операции | E2E `tests/e2e/security.spec.ts` пройден локально пользователем |
| Главный экран и `/api/health` | E2E `tests/e2e/start.spec.ts` пройден локально пользователем |
| Совокупный E2E-прогон | Финальный прогон пользователя: 3 пройдены, ошибок нет, Chromium |
| Серверная валидация | Unit-тесты в `tests/unit/booking-validation.test.ts` ранее пройдены; E2E security также прошёл проверки ограничений, перечисленные выше |
| Фото отелей на `/bookings` | Safari и Chromium визуально проверены: фото заполняет контейнер `object-fit: cover`, края и кнопка находятся внутри карточки; экран деталей проверен в Safari |
| `.env.local`, отчёты и трассы Playwright | `.env.local` и содержимое `test-results/` игнорируются Git; проверено через `git check-ignore`, эти файлы не отслеживаются |
| Gitleaks по доступной Git-истории | В предыдущей проверке Gitleaks 8.30.1 с маскированием были просканированы все 5 доступных на тот момент коммитов; совпадений не найдено. После подготовки текущих коммитов историю следует проверить повторно |
| Финальный просмотр изменений для Git | Изменённые и новые файлы проверены на приватные ключи, токены, JWT и непустые значения ключей окружения; действующих секретов не обнаружено. Пароль Wi-Fi в seed — синтетическое тестовое поле. Gitleaks и Homebrew в текущей среде недоступны, поэтому финальное сканирование Gitleaks этой версии истории не выполнялось |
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

Homebrew в среде отсутствует. Для установки Gitleaks на этом Mac используйте Homebrew после его установки либо скачайте бинарный файл для Apple Silicon со страницы [официальных релизов Gitleaks](https://github.com/gitleaks/gitleaks/releases), проверив файл контрольных сумм. Команда аудита:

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
SELECT set_config('settle.kt3.source', 'kt3-' || gen_random_uuid()::text, true);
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
SELECT auth.uid(), h.id, current_setting('settle.kt3.source'), gen_random_uuid()::text,
       current_date + 30, current_date + 32, 'KT-3 временный номер', 1000, 0, 'RUB'
FROM public.hotels AS h ORDER BY h.id LIMIT 1
RETURNING id, external_source;

UPDATE public.bookings SET room_type = 'KT-3 обновлённый номер'
WHERE external_source = current_setting('settle.kt3.source') RETURNING id;
DELETE FROM public.bookings
WHERE external_source = current_setting('settle.kt3.source') RETURNING id;
ROLLBACK;
```

Для запрета гостевых записей используйте отдельную транзакцию, выставив в claims роль `guest`, и адресуйте UPDATE/DELETE только на запись этого тестового гостя. Ожидаемый результат UPDATE/DELETE — 0 строк. Для INSERT используйте существующий отель и случайный источник/номер; ожидаемая ошибка политики — SQLSTATE `42501`. Запускайте команды по одной, не нажимайте Commit. После каждой проверки, включая ожидаемую ошибку, выполните `ROLLBACK`; если редактор пометил транзакцию как ошибочную, отправьте `ROLLBACK` отдельным запросом. Запись должна быть тестовой, а фильтры UPDATE/DELETE — точно ограничены её ID. Эти действия проверяют RLS только при отображённой проверочной строке `authenticated` и правильном `auth.uid()`/`auth.jwt()`.

Ниже — конкретная последовательность для гостя. Она берёт ID существующего бронирования этого гостя и отеля до переключения роли; если бронирований у гостя нет, UPDATE/DELETE нужно пропустить. Если INSERT по ошибке разрешится, он останется только внутри транзакции — сразу выполните `ROLLBACK`.

```sql
BEGIN;
SELECT set_config('settle.kt3.source', 'kt3-guest-' || gen_random_uuid()::text, true);
SELECT set_config('settle.kt3.hotel_id', (SELECT id::text FROM public.hotels LIMIT 1), true);
SELECT set_config('settle.kt3.target_id', coalesce((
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
WHERE id = nullif(current_setting('settle.kt3.target_id'), '')::uuid RETURNING id;
DELETE FROM public.bookings
WHERE id = nullif(current_setting('settle.kt3.target_id'), '')::uuid RETURNING id;
INSERT INTO public.bookings
  (guest_id, hotel_id, external_source, external_booking_id, check_in, check_out,
   room_type, total_amount, paid_amount, currency)
VALUES
  (auth.uid(), current_setting('settle.kt3.hotel_id')::uuid,
   current_setting('settle.kt3.source'), gen_random_uuid()::text,
   current_date + 30, current_date + 32, 'KT-3 guest write check', 1000, 0, 'RUB');
ROLLBACK;
```
