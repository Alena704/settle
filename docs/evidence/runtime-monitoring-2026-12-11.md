# Мониторинг ошибок Vercel Runtime Logs — 11.12.2026

Проект: `settle` (`prj_iqZlAXRWHKOyTWCRuPI2KFUncbNc`). Production deployment на момент проверки: `dpl_EZrV7E5UKTLE7661RGVcNU6sm7xL`, commit `d80501263ab8e50655800ca4632f35c80f8ee335`.

## Результаты

| Источник | Период / фильтр | Результат |
| --- | --- | --- |
| Vercel Runtime Errors | последние 7 дней | `No runtime errors found in the selected time range.` |
| Runtime Logs, Production | последние 30 минут, все уровни | 0 записей |
| Runtime Logs, Production | последние 30 минут, `error`/`fatal` | 0 записей |
| Runtime Logs, Preview | последние 30 минут, все уровни | 0 записей |
| Runtime Logs, Preview | последние 30 минут, `error`/`fatal` | 0 записей |

Первый запрос Runtime Logs Production на 60 минут завершился ошибкой API: выбранный период превышал retention плана Hobby. Запрос был повторён за последние 30 минут, в пределах указанного инструментом ограничения; он выполнился и вернул пустой результат. Пустая выборка не доказывает отсутствие ошибок за пределами периода хранения.

В доступных результатах нет ошибки, связанной с маршрутом, файлом или кодом Settle. Поэтому не указываются вымышленные сообщение, маршрут, причина или исправление. Штатные redirect `307` и обычные `404` не учитывались. Секреты и персональные данные в отчёт не включались.

## Доказательство и следующий шаг

## Контролируемое испытание на Preview

После исходной проверки пустых логов по отдельному разрешению было проведено контролируемое испытание мониторинга. Оно не является найденным дефектом Settle.

- Дата и время записи: 11.12.2026, `2026-12-11T15:31:08.678Z` (UTC).
- Временная ветка: `codex/monitoring-preview-test`; временный Preview commit: `e19c453b9a18b96e32f0e8573cb2b4b3a137d26a`.
- Preview deployment: `dpl_8gLLXsPXaKZHqvDzVD9MNU3SRMqD`, [ссылка на deployment](https://vercel.com/alena-760f/settle/8gLLXsPXaKZHqvDzVD9MNU3SRMqD).
- Preview URL: `https://settle-lva7cavzd-alena-760f.vercel.app`.
- Способ воспроизведения: явный `GET /api/monitoring-test?trigger=controlled-error` на Preview deployment.
- Условия допуска тестового маршрута: `VERCEL_ENV=preview`, точное имя временной ветки и явный query-параметр; Vercel Preview также оставался защищён SSO.
- Фактическое сообщение Runtime Logs: `SETTLE_MONITORING_CONTROLLED_FAILURE: intentional Preview monitoring test from app/api/monitoring-test/route.ts`.
- Маршрут: `/api/monitoring-test`; статус в деталях Runtime Logs: HTTP `500`; тип источника: Function; среда: Preview; регион: `iad1`.
- Стек указывает на `.next/server/app/api/monitoring-test/route.js:1:904`, а синтетическое сообщение — на `app/api/monitoring-test/route.ts`.
- Запись появилась в Runtime Logs дважды: как явный `console.error` и как необработанное тестовое исключение.

Снимок страницы Runtime Logs был просмотрен в браузере этой сессии: в деталях видны сообщение, маршрут, HTTP 500, Preview environment, deployment и stack trace. **Локальный файл скриншота в `docs/evidence/` не сохранён**: браузерный снимок доступен для просмотра, но эта среда не передала изображение в рабочую папку; системный захват экрана также не сработал. Поэтому скриншот нельзя считать приложенным доказательством к этому отчёту. Запись можно повторно открыть в [Vercel Runtime Logs, тестовый deployment](https://vercel.com/alena-760f/settle/logs?search=deploymentId%3Adpl_8gLLXsPXaKZHqvDzVD9MNU3SRMqD). Для завершения набора доказательств нужно вручную сохранить скриншот этой страницы в `docs/evidence/runtime-monitoring-preview-error-2026-12-11.png`. Секреты и персональные данные в самом испытании не использовались.

После фиксации результата временный маршрут и ветка удалены. Код не объединялся в `main`; Production deployment и его настройки не менялись. Supabase и переменные окружения не изменялись. Неудаляемый Preview deployment сохранён как проверяемая запись испытания в Vercel.
