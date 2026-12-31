# C&I Simulator — правила для работы в репозитории

- Язык интерфейса и документации: русский. Пользователь на телефоне: mobile-first 360/390/412/430 px.
- Стек: vanilla JS без сборщика, PWA (sw.js). Без внешних библиотек.
- Модель (sim) отдельно от UI, детерминированная, шаг 1 мс, с юнит-тестами в test/.
- Каждый узел — units/<id>/; общее — только в core/. Узлы не зависят друг от друга.
- Детали только типовые: без логотипов, брендов и копии интерфейса производителя.
- В каждом узле пометка «не заменяет РЭ производителя». Процедуры ремонта и настройки не выдумывать — сверять с экспертом.
- Во время работы: `npm test` и `E2E_ONLY=changed npm run e2e` (только затронутые стенды).
- Перед коммитом: npm test и `E2E_RUNS=2 npm run e2e` (2 прогона из 2), без горизонтальной прокрутки, консоль чистая.
- При изменении файлов узла — поднять версию: `node tools/version.js` (меняет sw.js, units/index.json, package.json, README.md).

## Где что лежит
Читать только то, что нужно для задачи. Большие файлы целиком не открывать: `core/komoto/three.r170.js` (библиотека), `core/lab/castings.js` (геометрия, создаёт `tools/castings.py`), `ci-simulator.apk`.

| Стенды (id) | Страница | Код | Описание и источники |
|---|---|---|---|
| Клапаны, приводы, позиционеры: komoto-lv, komoto-xzv, ball, fr, asd, ts800, samson, maxonic, booster, sov | `units/lab/` | `core/lab/`, 3D из `core/komoto/` | `docs/klapany.md` |
| esd-ball-rp, globe-manual и старые страницы LV, XZV | `units/drives/` | `core/komoto/` | `docs/klapany.md` |
| Блоки концевых выключателей: lsb3060, by2m11 | `units/switchbox/` | `core/switchbox/` | `docs/koncevye.md` |
| 3051CD, CFA, CFC, CFP, 3051L | `units/instruments/`, `units/level/3051l.html` | `core/instruments/`, каждый прибор в `units/` | `docs/pribory.md`, `docs/pribory-uzel.md` |
| dp-level (3051CD на закрытом сосуде) | `units/level/dp.html` | `core/instruments/`: `units/DL.js`, `level.js`, `lessonsDL.js`; прибор и блок общие с 3051CD | `docs/uroven-po-perepadu.md` |
| 5300, tekflex | `units/level/` | `core/level/` | `docs/kommunikatory.md` |
| adl9, aml9 | `units/level/a9.html` | `core/a9/`, корпуса из `tools/bodies/A9.py`, профиль в Trex — `core/communicators/pagesA9.js` | `docs/urovnemery-a9.md` |
| tt644 | `units/temperature/` | `core/temp/`, тела из `tools/bodies/TT644.py` | `docs/temperatura.md` |
| tmass | `units/flow/` | `core/flow/`, тела из `tools/bodies/TMASS.py`, профиль в Trex — `core/communicators/pagesTmass.js` | `docs/rashodomery.md` |
| atom, advant, dgs, polytron | `units/gas/` | `core/gas/`, Polytron 8310 — файлы `poly-*.js` | `docs/gazoanalizatory.md` |
| Наряд: заявки на поиск неисправности | `units/naryad/` | `core/naryad/`, 3D и расчёт из `core/komoto/`, панель из `core/lab/` | `docs/naryad.md` |
| trex, sg004a, rzu420, h375 | `units/communicators/` | `core/communicators/` | `docs/kommunikatory.md` |

- Общее в `core/`: `frame` (единый экран всех стендов, кроме коммуникаторов и наряда), `shell` (оформление), `actions` (меню и названия), `ops` (свои операции), `course` (уроки), `book` (значок уроков в шапке), `inspect` (детали), `dismantle` (пошаговая разборка), `quick` (миниатюры), `sim-core.js` (расчёт клапана), `sound.js` (шипение воздуха, других звуков нет), `sound-flow.js` (снимок модели → расходы воздуха). Подробно: `docs/interfeis.md`.
- `units/komoto-*`, `units/esd-ball-rp` — перенаправления со старых ссылок, их проверяет e2e.
- Историю версий в README и docs не писать: она в `git log`. В docs держать только то, что верно сейчас.
