<div align="center">

[![Вересник — анимированная презентация мастерской](docs/showcase/cover.svg)](https://klavinws-star.github.io/klavinws-star/veresnik/)

<a href="https://veresnik.netlify.app/"><img src="docs/showcase/action-site.svg" width="230" alt="Открыть сайт"></a> &nbsp; <a href="https://klavinws-star.github.io/klavinws-star/veresnik/"><img src="docs/showcase/action-demo.svg" width="230" alt="Презентация"></a> &nbsp; <a href="docs/ARCHITECTURE.md"><img src="docs/showcase/action-code.svg" width="230" alt="Архитектура"></a>

<sub>РЕАЛЬНЫЙ ПРОЕКТ · МАСТЕРСКАЯ ИЗДЕЛИЙ ИЗ МОЖЖЕВЕЛЬНИКА · 2026</sub>

</div>

# Вересник. От дерева к цифровой витрине.

Сайт мастерской Ильдара Усманова, где фотографии изделий, природная палитра и типографика создают ощущение живой выставки. Каталог позволяет изучить работы, собрать подборку и обсудить индивидуальный заказ напрямую с мастером — без онлайн-оплаты.

**33 видимых изделия** в локальном снимке каталога · **3 формата экрана** проверены · **Vanilla JavaScript** без frontend-фреймворка.

[Интерфейс](#02--интерфейс) · [Реализация](#03--реализация) · [Этапы](#04--этапы-работы) · [Запуск](#05--локальный-запуск) · [Тестирование](docs/TESTING.md)

## 01 / Пользовательский сценарий

![Четыре этапа: поиск, просмотр, подборка, контакт с мастером](docs/showcase/visitor-flow.svg)

| Возможность | Что реализовано |
| :--- | :--- |
| Каталог | Категории, поиск, сортировка, размеры и цены. |
| Карточка изделия | Галерея фотографий и информация о работе. |
| Подборка | Количество, предварительная стоимость и текст обращения. |
| Знакомство с ремеслом | Сравнение до и после обработки, видео и история мастерской. |
| Адаптивность | Мобильная навигация, сетка каталога и диалоги для сенсорного экрана. |

## 02 / Интерфейс

### Визуальный язык

Глубокий хвойный зелёный, тёплая древесина и спокойные золотистые акценты. Cormorant Garamond и Manrope связывают ремесленный характер мастерской с современным интерфейсом. Изделия остаются главным визуальным акцентом.

[![Главная страница сайта](docs/screenshots/desktop-home.jpg)](docs/screenshots/desktop-home.jpg)

### Каталог и изучение изделия

| Каталог | Карточка изделия |
| :---: | :---: |
| [![Каталог](docs/screenshots/desktop-catalog.jpg)](docs/screenshots/desktop-catalog.jpg) | [![Карточка](docs/screenshots/desktop-product.jpg)](docs/screenshots/desktop-product.jpg) |

### История материала и интерактивное сравнение

| Витрина | До / после |
| :---: | :---: |
| [![Витрина](docs/screenshots/desktop-story.jpg)](docs/screenshots/desktop-story.jpg) | [![Сравнение](docs/screenshots/desktop-comparison.jpg)](docs/screenshots/desktop-comparison.jpg) |

### Мобильная версия

<div align="center">
<a href="docs/screenshots/mobile-home.jpg"><img src="docs/screenshots/mobile-home.jpg" width="30%" alt="Главная"></a> &nbsp; <a href="docs/screenshots/mobile-catalog.jpg"><img src="docs/screenshots/mobile-catalog.jpg" width="30%" alt="Каталог"></a> &nbsp; <a href="docs/screenshots/mobile-product.jpg"><img src="docs/screenshots/mobile-product.jpg" width="30%" alt="Карточка"></a>
</div>

<p align="center"><sub>Главная · Каталог · Карточка изделия — реальные снимки Chrome при ширине 390 px.</sub></p>

[Все 14 снимков, включая планшет, подборку и мобильную навигацию](docs/GALLERY.md)

## 03 / Реализация

| Слой | Технологии и ответственность |
| :--- | :--- |
| Интерфейс | HTML5, CSS3, адаптивная композиция, диалоги. |
| Логика | Vanilla JavaScript: каталог, фильтры, галереи, состояние подборки. |
| Данные | Резервный каталог, чтение API, публичные снимки данных. |
| Локальная среда | Node.js 20+, HTTP-сервер только для чтения, поддержка Range для видео. |
| Проверки | Статические и HTTP-тесты; Playwright / Chromium. |

```mermaid
flowchart LR
    A["HTML + CSS"] --> B["site.js"]
    C["data.js · резерв"] --> B
    D["GET /api/catalog"] --> E["catalog-cloud.js"] --> B
    B --> F["Каталог и карточки"]
    B --> G["Подборка и текст заказа"]
    H["Публичный JSON-снимок"] --> I["Локальный preview.cjs"] --> D
```

<details>
<summary>Структура исходного кода</summary>

```text
veresnik/
├── index.html              # Главная страница и интерфейсы
├── credits.html            # Авторство и материалы
├── src/
│   ├── styles/             # Стили, компоненты, адаптивность
│   └── js/                 # Каталог, подборка, редактор, API
├── assets/                 # Изображения, SVG, видео, шрифты
├── data/                   # Снимки публичного каталога и настроек
├── scripts/                # Локальный сервер и статическая проверка
├── tests/                  # Браузерные проверки
└── docs/                   # Архитектура, тестирование, галерея
```

</details>

[Карта модулей и поток данных](docs/ARCHITECTURE.md) · [Происхождение сборки](docs/RECOVERY.md)

## 04 / Этапы работы

![Четыре реальные итерации репозитория](docs/showcase/development.svg)

| Итерация | Результат |
| :--- | :--- |
| [03aa0d6](https://github.com/klavinws-star/veresnik/commit/03aa0d6) | Восстановление опубликованного клиентского сайта и локальный просмотр. |
| [395c8b0](https://github.com/klavinws-star/veresnik/commit/395c8b0) | Организация JS и CSS без изменения исходного поведения. |
| [937bbc3](https://github.com/klavinws-star/veresnik/commit/937bbc3) | Укрепление локального сервера и проверки ресурсов. |
| [c99d3b7](https://github.com/klavinws-star/veresnik/commit/c99d3b7) | Анимированная презентация на основе реальных экранов сайта. |

### Проверенное качество

По результатам проверки 29 ноября 2026 года: каталог, фильтры, карточки, подборка, сравнение до/после и мобильное меню прошли браузерные сценарии. Все 14 снимков до и после рефакторинга совпали по SHA-256. Проверены размеры 1440, 768 и 390 px.

[Подробные результаты и ограничения тестирования](docs/TESTING.md)

## 05 / Локальный запуск

Node.js 20 или новее. Для просмотра установка зависимостей не требуется.

```bash
git clone https://github.com/klavinws-star/veresnik.git
cd veresnik
npm start
```

Открыть **http://127.0.0.1:4177/**.

```bash
npm test
```

<details>
<summary>Браузерные тесты</summary>

```bash
npm ci
npx playwright install chromium
npm run test:browser
```

</details>

## 06 / Статус и авторство

Репозиторий содержит восстановленный клиентский код опубликованного сайта, приведённый в читаемый вид и организованный для изучения. Снимок каталога включает 33 видимых изделия. Серверный код, авторизация и облачное хранилище рабочей версии не включены; локальный сервер не изменяет опубликованный каталог.

Веб-проект: [klavinws-star](https://github.com/klavinws-star).

Права на материалы мастерской и визуальные ресурсы принадлежат их правообладателям. Открытая лицензия на повторное использование кода или медиаматериалов не заявлена.

<div align="center">

**ВЕРЕСНИК · МАСТЕРСКАЯ МОЖЖЕВЕЛЬНИКА**

[Работающий сайт](https://veresnik.netlify.app/) · [Презентация](https://klavinws-star.github.io/klavinws-star/veresnik/) · [Портфолио разработчика](https://vladpanteleev.ru/)

</div>
