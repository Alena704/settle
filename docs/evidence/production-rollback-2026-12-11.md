# Демонстрационный откат Production — 11.12.2026

Проект Vercel: `settle`. Production alias: [`https://settle-jet-six.vercel.app`](https://settle-jet-six.vercel.app).

## Состояния

| Этап | Deployment | Commit | Проверенное состояние |
| --- | --- | --- | --- |
| До отката | `dpl_EZrV7E5UKTLE7661RGVcNU6sm7xL` | `d80501263ab8e50655800ca4632f35c80f8ee335` | Production, `READY`; alias разрешался в этот deployment; главная — HTTP 200 |
| После Instant Rollback | `dpl_CxWx2SKx9FmquDSsEhvHdDTxpyib` | `597346914916c6e138089ab305036bdbc61c83a5` | Предыдущий Production deployment, `READY`; alias разрешался в него; главная и `/api/health` — HTTP 200 |
| После восстановления | `dpl_EZrV7E5UKTLE7661RGVcNU6sm7xL` | `d80501263ab8e50655800ca4632f35c80f8ee335` | Повторно продвинут в Production, `READY`; alias разрешается в него; главная и `/api/health` — HTTP 200 |

Операции выполнены штатными вызовами Vercel MCP: `request_rollback` для предыдущего deployment и `request_promote` для возврата исходного Production deployment. Удаления или пересборки deployment не выполнялись.

## Проверки безопасности и основного сценария

- Сравнение `supabase/` между commits двух deployments не выявило изменений схемы или миграций.
- Проверка конфигурации Vercel до и после показала прежние переменные `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `OPENROUTESERVICE_API_KEY` с targets `production` и `preview`. Значения не расшифровывались.
- После восстановления браузерный сценарий с тестовым гостем открыл `/bookings` и перешёл к деталям бронирования. Состояние базы не менялось.

## Снимки

- До переключения: [production-before-rollback-2026-12-11.png](./production-before-rollback-2026-12-11.png)
- На предыдущей версии: [production-rollback-2026-12-11.png](./production-rollback-2026-12-11.png)
- После возврата актуальной версии: [production-restored-2026-12-11.png](./production-restored-2026-12-11.png)

Снимки сделаны в Chromium при viewport 390 × 850 px на публичном Production alias. По скриншоту входной страницы нельзя определить SHA; соответствующий ей deployment подтверждается проверкой Vercel Alias API, зафиксированной выше.

## Проверка истории Vercel

Повторная проверка истории Deployments подтвердила, что обе версии сохранены в Vercel со статусом `READY` и привязанными commit SHA:

- До отката: [`dpl_EZrV7E5UKTLE7661RGVcNU6sm7xL` · `d805012`](https://vercel.com/alena-760f/settle/EZrV7E5UKTLE7661RGVcNU6sm7xL).
- Версия, на которую переключали Production: [`dpl_CxWx2SKx9FmquDSsEhvHdDTxpyib` · `5973469`](https://vercel.com/alena-760f/settle/CxWx2SKx9FmquDSsEhvHdDTxpyib).

Эти записи подтверждают наличие deployments и соответствие их коммитам, но не сохраняют снимки сайта или историческое состояние alias. Проверка доступных Vercel User Events и Promote Alias History не вернула записей за этот период. Поэтому получить из истории дополнительные исторические скриншоты переключения нельзя.

Три сохранённых снимка показывают практически одинаковую страницу авторизации и сами по себе не позволяют визуально различить версии или доказать переключение. Факт переключения и восстановления подтверждается результатами Alias API, полученными во время обеих операций и зафиксированными в таблице выше; deployment history независимо подтверждает ID и SHA целевых версий. Дополнительные скриншоты не создавались.
