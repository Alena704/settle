# Синхронизация истории миграций Supabase — 13.12.2026

## Цель и безопасность

Синхронизировать журнал production-проекта Settle после того, как три миграции были ранее применены вручную через SQL Editor. Повторно выполнять SQL этих миграций было нельзя.

Использовался Supabase CLI 3.6.0. Цель CLI подтверждена как проект `settle`, окружение `production`; project URL в локальном `.env.local` совпал с привязанным проектом. Значения секретов и строк подключения в этот отчёт не включены.

Перед синхронизацией read-only проверка каталогов PostgreSQL подтвердила соответствие затронутых миграциями таблиц, колонок, RLS, политик, ограничений, индексов, функций, триггеров, прав и Storage. До изменения журнала `supabase migration list --remote` показывал пустые удалённые версии для всех трёх миграций, а `supabase db push --dry-run --remote` предлагал их SQL к повторному запуску.

## Выполненные команды и результаты

Первый вызов без `--yes`:

```text
supabase migration repair 20261203000100 --status applied --remote
```

CLI запросил подтверждение в agent mode и сообщил, что **ничего не изменено**. После этого для каждой версии отдельно выполнена согласованная команда с обязательным флагом подтверждения:

```text
supabase migration repair 20261203000100 --status applied --remote --yes
supabase migration list --remote

supabase migration repair 20261204000100 --status applied --remote --yes
supabase migration list --remote

supabase migration repair 20261211000100 --status applied --remote --yes
supabase migration list --remote
```

Каждая команда repair завершилась успешно и изменила только указанную версию журнала на `applied`. После каждой операции список проверялся заново. Финальный `migration list --remote` показал совпадение локальных и удалённых версий:

```text
20261203000100  local=20261203000100  remote=20261203000100
20261204000100  local=20261204000100  remote=20261204000100
20261211000100  local=20261211000100  remote=20261211000100
```

Затем выполнен предварительный запуск:

```text
supabase db push --dry-run --remote
```

Результат: `upToDate: true`; списки `migrations`, `seeds` и `roles` пусты.

После пустого dry-run выполнен настоящий `db push`:

```text
supabase db push --remote
```

Результат: exit code 0, `upToDate: true`, пустые списки `migrations`, `seeds` и `roles`, сообщение `Remote database is up to date.` Финальный `supabase migration list --remote` повторно подтвердил, что все три версии остаются применёнными.

## Итог

- В migration history добавлены только версии `20261203000100`, `20261204000100` и `20261211000100`.
- SQL миграций повторно не выполнялся: dry-run был пустым, настоящий `db push` завершился без миграций, seed или ролей к применению.
- Таблицы, пользователи, бронирования, Storage и настройки Vercel не изменялись.
- `migration repair` обновил только журнал миграций.
- Автоматический `supabase db diff --remote` не запускался успешно: в CLI-окружении не обнаружен Docker CLI/socket. Сопоставление DDL объектов этих миграций выполнено read-only запросами к каталогам PostgreSQL.

## Повторная проверка

```text
supabase migration list --remote
supabase db push --dry-run --remote
```

Обе команды должны показывать, что удалённая база актуальна и ожидающих миграций, seed или ролей нет.
