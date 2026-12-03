# Визуальные правила Settle

## 1. Общие сведения

Дизайн-система Settle задает единое оформление экранов бронирования, поездки и заселения. В Figma палитра представлена 13 цветовыми стилями (Color Styles), типографика — 11 текстовыми стилями (Text Styles), шкала отступов — 18 переменными (Variables).

Макеты и компоненты собраны в [UI-ките Settle в Figma, страница «дз»](https://www.figma.com/design/MznmKLW8tdp9lT3TO2e2J8?node-id=0-1). Токены проекта объявлены в блоке `@theme` файла [`app/globals.css`](app/globals.css).

## 2. Цветовая палитра

Палитра UI-кита оформлена цветовыми стилями Figma. Для оформления компонентов выбирайте цвет по его назначению.

| Цветовой стиль Figma | HEX | Назначение в UI-ките | Соответствие в `@theme` |
| --- | --- | --- | --- |
| `color/white/main` | `#FFFFFF` | Белые поверхности и контрастный текст на темных кнопках | `--color-white-main` → `--color-page`, `--color-on-primary` |
| `color/grey/main` | `#FAFAFA` | Светлые поверхности карточек, например профиля и прошлых поездок | `--color-grey-main` → `--color-surface` |
| `color/background/grey` | `#F5F5F5` | Серый фон экранов, включая вход и регистрацию | `--color-background-grey` → `--color-canvas` |
| `color/black/main` | `#181818` | Основной текст, иконки, темные заливки и контуры элементов | `--color-black-main` → `--color-ink`, `--color-primary`, `--color-secondary` |
| `color/black/light` | `#292626` | Темная заливка нажатых кнопок и отдельных отключенных вариантов | `--color-black-light` → `--color-button-pressed` |
| `color/grey/dark` | `#999999` | Разделители, контуры и отдельные отключенные состояния кнопок | `--color-grey-dark` → `--color-button-disabled` |
| `color/grey/light` | `#E8E8E8` | Светлые обводки карточек и нижней навигации | `--color-grey-light` |
| `color/green/main` | `#CBD880` | Доступность заселения, акценты этажа и навигации | `--color-green-main` |
| `color/green/light` | `#E8F6C8` | Фон статусов «Вы заселены» и «Оплачено полностью» | `--color-green-light` |
| `color/blue/main` | `#DAE1FB` | Фон информационного статуса бронирования | `--color-blue-main` |
| `color/red/main` | `#F5D5CB` | Светлый фон статуса частичной оплаты | `--color-red-main` |
| `color/pink/main` | `#F8DCE0` | Розовая акцентная заливка в наборе статусных элементов | `--color-pink-main` |
| `color/orange/light` | `#FEF1CA` | Фон статуса `Check-In`, включая ожидание заезда | `--color-orange-light` |

## 3. Типографика

Inter используется для основного интерфейса, Condens — для надписи Settle. Bebas Neue Bold используется для заголовков экранов в UI-ките. Значение `Auto` означает автоматический межстрочный интервал в Figma.

| Стиль Figma | Гарнитура | Размер | Начертание | Межстрочный интервал | Назначение | CSS-токены |
| --- | --- | --- | --- | --- | --- | --- |
| `text/heading/h1` | Inter | 48 px | Semi Bold, 600 | Auto | Верхний уровень заголовков | `--text-heading-h1`, `--text-heading-h1--font-weight` |
| `text/heading/h2` | Inter | 32 px | Semi Bold, 600 | Auto | Второй уровень заголовков | `--text-heading-h2`, `--text-heading-h2--font-weight` |
| `text/heading/h3` | Inter | 16 px | Semi Bold, 600 | Auto | Заголовки блоков, например «Предстоящие поездки» | `--text-heading-h3`, `--text-heading-h3--font-weight` |
| `text/heading/section` | Inter | 20 px | Semi Bold, 600 | Auto | Заголовок раздела, например «Ваше бронирование» | `--text-heading-section`, `--text-heading-section--font-weight` |
| `text/heading/screen` | Bebas Neue | 26 px | Bold | Auto | Заголовки экранов, например «Профиль» | `--font-heading-screen`, `--text-heading-screen`, `--text-heading-screen--font-weight` |
| `text/body/m-medium` | Inter | 14 px | Medium, 500 | Auto | Основной текст с акцентом и подписи полей авторизации | `--text-body-m-medium`, `--text-body-m-medium--font-weight` |
| `text/body/m-regular` | Inter | 14 px | Regular, 400 | Auto | Основной текст, даты и расстояния | `--text-body-m-regular`, `--text-body-m-regular--font-weight` |
| `text/body/s-regular` | Inter | 12 px | Regular, 400 | Auto | Второстепенный текст | `--text-body-s-regular`, `--text-body-s-regular--font-weight` |
| `text/button/default` | Inter | 16 px | Semi Bold, 600 | Auto | Подпись основной кнопки и кнопок авторизации | `--text-button-default`, `--text-button-default--font-weight` |
| `text/brand/logo/default` | Condens | 48 px | Regular | Auto | Основная надпись Settle | `--text-brand-logo-default`, `--text-brand-logo-default--font-weight` |
| `text/brand/logo/large` | Condens | 90 px | Regular | 80% (72 px) | Крупная надпись Settle на входе и регистрации | `--text-brand-logo-large`, `--text-brand-logo-large--font-weight`, `--text-brand-logo-large--line-height` |

## 4. Базовые токены

В коллекции `Basic` используются семь базовых переменных `spacing`. На них ссылаются семантические токены отступов.

### Шкала отступов

| Токен Basic | Значение | CSS-токен |
| --- | --- | --- |
| `spacing/2` | 2 px | `--spacing-base-2` |
| `spacing/4` | 4 px | `--spacing-base-4` |
| `spacing/8` | 8 px | `--spacing-base-8` |
| `spacing/12` | 12 px | `--spacing-base-12` |
| `spacing/16` | 16 px | `--spacing-base-16` |
| `spacing/24` | 24 px | `--spacing-base-24` |
| `spacing/32` | 32 px | `--spacing-base-32` |

## 5. Семантические токены

В коллекции `Semantic` используются 11 переменных: шесть для промежутков между элементами (`gap`) и пять для внутренних отступов (`padding`). Каждая ссылается на значение из шкалы `Basic`.

### Промежутки между элементами

| Токен Semantic | Значение | Basic | Назначение | CSS-токен |
| --- | --- | --- | --- | --- |
| `gap/micro` | 2 px | `spacing/2` | Минимальный интервал между соседними деталями | `--spacing-gap-micro` |
| `gap/tight` | 4 px | `spacing/4` | Плотная компоновка элементов | `--spacing-gap-tight` |
| `gap/small` | 8 px | `spacing/8` | Малый промежуток между элементами | `--spacing-gap-small` |
| `gap/element` | 12 px | `spacing/12` | Промежуток между элементами внутри блока | `--spacing-gap-element` |
| `gap/group` | 24 px | `spacing/24` | Промежуток между группами | `--spacing-gap-group` |
| `gap/section` | 32 px | `spacing/32` | Промежуток между разделами | `--spacing-gap-section` |

### Внутренние отступы

| Токен Semantic | Значение | Basic | Назначение | CSS-токен |
| --- | --- | --- | --- | --- |
| `padding/button` | 12 px | `spacing/12` | Основной внутренний отступ кнопки | `--spacing-padding-button` |
| `padding/button/compact` | 8 px | `spacing/8` | Внутренний отступ компактной кнопки | `--spacing-padding-button-compact` |
| `padding/button/tight` | 4 px | `spacing/4` | Внутренний отступ кнопки в плотной компоновке | `--spacing-padding-button-tight` |
| `padding/card` | 16 px | `spacing/16` | Основной внутренний отступ карточки | `--spacing-padding-card` |
| `padding/card/compact` | 8 px | `spacing/8` | Внутренний отступ компактной карточки | `--spacing-padding-card-compact` |

## 6. Компоненты

| Группа | Компоненты Figma | Назначение, свойства и состояния |
| --- | --- | --- |
| Кнопки | `Button`, `Text View/Button` | `Button` задает основные и вторичные действия. `Type` — `Primary` или `Secondary`, `State` — `Default`, `Pressed` или `Disabled`, `Size` — `Large` или `Small`. `Label` — текстовое свойство `Text View/Button`. |
| Поля ввода | `Text Input`, `Field/Copyable Value` | `Text Input` используется в формах. Свойство `Field` определяет вариант `Name`, `Email` или `Password`. `Field/Copyable Value` оформляет реквизиты, доступные для копирования. |
| Карточки | `Card/Account`, `Card/Contact Method`, `Card/Help Link`, `Card/Connection Status/Configurable` | Карточки группируют данные профиля, контакты, справку и сообщения о связи. `Show Button` и `Show Description` управляют видимостью кнопки и описания в карточке состояния связи. |
| Статусные элементы | `Status Badge/Booking`, `Status Badge/Payment`, `Card/Payment` | Метки показывают состояние бронирования и оплаты. `Booking Status` — `Availability`, `Checked In`, `Booking` или `Check-In`. `Payment Status` — `Partially Paid` или `Paid in Full`. |
| Навигация | `Navigation/Bottom Bar`, `Navigation/Step Indicator`, `Screen Header`, `Header/Bookings` | Нижняя панель выделяет активный раздел через `Active Tab` — `Home`, `Map` или `Account`. Индикатор показывает этап через `Step` от `1` до `5`. Заголовки обозначают текущий экран или раздел. |
| Иконки | `Icon/*`, `Image View/Icon/Small`, `Image View/Icon/Medium`, `Image View/Icon/Large` | Иконки обозначают действия, разделы и статусы. Например, `Icon/Arrow Right` использует `Size` — `Small`, `Medium` или `Large`. |
| Авторизация | `Button/Sign In`, `Button/Sign Up`, `Social Sign In`, `Logo` | Кнопки служат основными действиями форм и используют `State`. `Social Sign In` группирует варианты входа через внешних провайдеров, `Logo` обозначает продукт. |
| Бронирование | `Card/Hotel Booking`, `Card/Hotel Booking/Configurable`, `Card/Hotel Booking/UI Kit`, `Card/Hotel Booking Details/Current`, `Card/Hotel Booking Details/Upcoming`, `Card/Past Stay`, `Card/Upcoming Stay` | Карточки показывают сводку и детали поездки. В конфигурируемой карточке используются `Show Stay Dates`, `Show Button`, `Show Status Badge` и `Show Corner Icons`. В `Card/Hotel Booking/UI Kit` свойство `Check-In Status` принимает `Ready to Check In` или `Checked In`. |
| Заселение и маршрут | `Card/Wayfinding Instruction`, `Card/Navigation Step`, `Card/Landmark`, `Card/Room Info`, `Button/Room Access`, `Button/Hotel Entry`, `Button/AR Navigation` | Карточки показывают маршрут, ориентиры и сведения о номере. Кнопки доступа используют `State`. У `Button/AR Navigation` свойство `Presentation` включает `Default`, `Pressed`, `Secondary` и `Disabled`. |

## 7. Правила нейминга

- Компоненты и иконки именуются в Title Case с пробелами между словами и смысловой группировкой через слеш. Примеры — `Card/Hotel Booking` и `Icon/Arrow Right`.
- Свойства и значения вариантов именуются в Title Case. Примеры — `Active Tab=Home`, `State=Pressed` и `Has Left Icon`.
- Переменные и стили записываются строчными буквами в kebab-case. Сегменты через слеш образуют иерархию от общего к частному. Примеры — `padding/button/compact` и `text/body/m-regular`.
- Названия экранов пишутся на русском языке. Названия внутренних смысловых слоев, групп и экземпляров — на английском.

## 8. Правила разработки

- Храните токены централизованно в `@theme`. Используйте существующие токены, выбирая семантические по назначению.
- Используйте цветовые токены вместо прямых значений в компонентах. Для промежутков и внутренних отступов придерживайтесь согласованной шкалы.
- У всех элементов интерфейса прямые углы. Скругления не используются. Тени не предусмотрены дизайн-системой.
- Переиспользуйте компоненты и их варианты. Сверяйте размеры, оформление и состояния с макетами Figma.
- Проектируйте интерфейс по принципу mobile-first. Проверяйте компоновку на узких и широких экранах.
- Используйте семантический HTML. Для действий выбирайте `<button>`, для переходов — `<a>`, для полей — `<label>` и `<input>`. У кнопки с одной иконкой должно быть доступное имя. Интерактивным элементам нужен видимый фокус.
