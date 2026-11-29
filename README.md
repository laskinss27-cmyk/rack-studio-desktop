# Rack Studio

[Русский](#русский) · [English](#english) · [Скачать / Download](https://github.com/laskinss27-cmyk/rack-studio-desktop/releases/latest)

## Русский

Rack Studio — настольный планировщик 19-дюймовых стоек для Windows. Создавайте стойки для разных объектов, расставляйте оборудование по юнитам и печатайте монтажную схему со спецификацией. Приложение работает офлайн и сохраняет схемы на компьютере.

### Установка

1. Откройте [последний релиз](https://github.com/laskinss27-cmyk/rack-studio-desktop/releases/latest) и скачайте файл `Rack-Studio-Setup-…-x64.exe`.
2. Запустите установщик. Затем откройте **Rack Studio** с рабочего стола или через меню «Пуск».

Сборка предназначена для 64-разрядных Windows 10 и 11 на x64. Среда выполнения входит в установщик. Для установки и работы достаточно скачанного файла. Публичная сборка не подписана цифровым сертификатом.

### Возможности

- Создание настенных, напольных и открытых стоек высотой от 4 до 48U.
- Перетаскивание оборудования с предпросмотром перестановки и проверкой занятых юнитов.
- До пяти устройств в одном ряду, с отдельной моделью и заметками для каждого.
- Спецификация, печать схемы и сохранение PDF через системный принтер PDF.
- Экспорт всех стоек в JSON и импорт схем из браузерной версии. Импорт добавляет стойки к уже сохранённым.

Для переноса на другой компьютер нажмите «Экспорт» в старой программе, затем «Загрузить схему» в новой. Приложение проверяет размещение по юнитам. Глубину оборудования, нагрузку, вентиляцию и крепления проверяют отдельно.

## English

Rack Studio is an offline Windows desktop planner for 19-inch equipment racks. Create racks for multiple sites, lay out devices by rack unit, and print an elevation with an equipment list. Projects are saved on your computer. The app interface is currently in Russian.

### Installation

1. Open the [latest release](https://github.com/laskinss27-cmyk/rack-studio-desktop/releases/latest) and download `Rack-Studio-Setup-…-x64.exe`.
2. Run the installer, then open **Rack Studio** from the desktop shortcut or the Start menu.

The installer targets 64-bit Windows 10 and 11 on x64. It includes the runtime and works offline after download. The public installer is unsigned.

### Features

- Wall-mounted, floor-standing and open racks from 4U to 48U.
- Drag-and-drop layout with live rearrangement previews and checks for overlapping devices.
- Up to five devices in one row, each with its own model and notes.
- An equipment list and printable elevation, with PDF output through the system PDF printer.
- JSON backups and import from the browser edition. Imported racks are added to existing projects.

To move projects to another computer, use **Экспорт** (Export) in your current copy, then **Загрузить схему** (Import a rack) in the new installation. The layout checks rack-unit placement. Check equipment depth, load, cooling and mounting hardware separately.

## Скриншоты / Screenshots

**Рабочая схема стойки · Rack elevation and equipment library**

![Рабочая схема стойки 19″ и библиотека оборудования / 19-inch rack elevation and equipment library](docs/screenshots/rack-planner.png)

**Мастер создания стойки · New rack wizard**

![Выбор типа стойки с предпросмотром / Rack type selection and preview](docs/screenshots/rack-wizard.png)

## Сборка / Building from source

Для сборки на Windows нужны Node.js 22+ и npm. / Building on Windows requires Node.js 22+ and npm.

```powershell
npm ci
npm test
npm run test:desktop
npm run dist:win
```

Готовый установщик находится в `release/`. / The Windows installer is written to `release/`.
