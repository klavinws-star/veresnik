<div align="center">

<img src="assets/approved-emblem.png" width="100" alt="Вересник">

# ВЕРЕСНИК

**Сайт-витрина мастерской изделий из можжевельника**

[Работающий сайт](https://veresnik.netlify.app/) · [Возможности](#возможности) · [Запуск](#локальный-запуск) · [Архитектура](docs/ARCHITECTURE.md)

![HTML5](https://img.shields.io/badge/HTML-5-314437?style=flat-square) ![CSS3](https://img.shields.io/badge/CSS-3-314437?style=flat-square) ![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-C4A16C?style=flat-square) ![Node.js](https://img.shields.io/badge/Node.js-20+-314437?style=flat-square)

</div>

[![Вересник — анимированная презентация мастерской](docs/showcase/cover.svg)](https://klavinws-star.github.io/klavinws-star/veresnik/)

[Интерактивная презентация](https://klavinws-star.github.io/klavinws-star/veresnik/) · [Оригинальный снимок](docs/screenshots/desktop-home.jpg)

## О проекте

Вересник — цифровая витрина небольшой мастерской. Сайт знакомит с автором и материалом, показывает изделия в каталоге и помогает собрать подборку для индивидуального заказа. Вместо онлайн-оплаты используется сценарий прямого общения с мастером.

Визуальная концепция строится на природных оттенках, контрастной типографике, фотографиях изделий и фактуре древесины.

## Возможности

| Сценарий | Реализация |
| :--- | :--- |
| Выбор изделия | Категории, поиск, сортировка, галереи, размеры и цены |
| Индивидуальный заказ | Подборка, количество, предварительная стоимость, текст обращения |
| Знакомство с ремеслом | Сравнение до/после, видео и история мастерской |
| Адаптивность | Мобильная навигация, сетка каталога и диалоги для сенсорного экрана |
| Управление ассортиментом | Клиентский интерфейс редактора и облачного API; локальный просмотр только на чтение |

## Интерфейс · desktop

| Каталог | Карточка изделия |
| :---: | :---: |
| [![Каталог](docs/screenshots/desktop-catalog.jpg)](docs/screenshots/desktop-catalog.jpg) | [![Карточка](docs/screenshots/desktop-product.jpg)](docs/screenshots/desktop-product.jpg) |

| Визуальная витрина | До / после |
| :---: | :---: |
| [![Витрина](docs/screenshots/desktop-story.jpg)](docs/screenshots/desktop-story.jpg) | [![Сравнение](docs/screenshots/desktop-comparison.jpg)](docs/screenshots/desktop-comparison.jpg) |

## Интерфейс · mobile

Реальные снимки в Chrome при ширине 390 px.

| Главная | Каталог | Карточка |
| :---: | :---: | :---: |
| [![Главная](docs/screenshots/mobile-home.jpg)](docs/screenshots/mobile-home.jpg) | [![Каталог](docs/screenshots/mobile-catalog.jpg)](docs/screenshots/mobile-catalog.jpg) | [![Карточка](docs/screenshots/mobile-product.jpg)](docs/screenshots/mobile-product.jpg) |
| **Навигация** | **Подборка** | **Сравнение** |
| [![Меню](docs/screenshots/mobile-menu.jpg)](docs/screenshots/mobile-menu.jpg) | [![Подборка](docs/screenshots/mobile-selection.jpg)](docs/screenshots/mobile-selection.jpg) | [![Сравнение](docs/screenshots/mobile-comparison.jpg)](docs/screenshots/mobile-comparison.jpg) |

[Полная галерея из 14 скриншотов, включая планшет](docs/GALLERY.md)

## Технические решения

- Vanilla JavaScript без frontend-фреймворка: каталог, фильтры, состояние подборки и диалоги.
- CSS по функциональным блокам: первый экран, каталог, редактор, сравнение, видео, адаптивность.
- Отдельный слой данных: резервный каталог и снимки публичных API.
- Node.js: локальный HTTP-сервер с поддержкой диапазонов байтов для видео и режимом только для чтения.

## Локальный запуск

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

## Структура проекта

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

[Карта модулей](docs/ARCHITECTURE.md) · [Проверки](docs/TESTING.md) · [Происхождение сборки](docs/RECOVERY.md)

## Статус и авторство

Репозиторий содержит восстановленный клиентский код опубликованного сайта, приведённый в читаемый вид и организованный для изучения. Снимок каталога включает 33 видимых изделия. Серверный код, авторизация и облачное хранилище рабочей версии не включены; локальный сервер не изменяет опубликованный каталог.

Веб-проект: [klavinws-star](https://github.com/klavinws-star).

Права на материалы мастерской и визуальные ресурсы принадлежат их правообладателям. Открытая лицензия на повторное использование кода или медиаматериалов не заявлена.
