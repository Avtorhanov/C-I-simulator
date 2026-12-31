# C&I Simulator · 0.49.1

Учебные стенды КИПиА и АСУ ТП для телефона: 32 стенда и раздел «Наряд» с поиском неисправностей, работают без интернета. Не заменяют РЭ производителя.

[Открыть тренажёр](https://avtorhanov.github.io/C-I-simulator/) · [Скачать APK для Android](https://avtorhanov.github.io/C-I-simulator/ci-simulator.apk)

| Раздел | Описание, источники, границы модели |
|---|---|
| Наряд: заявки на 10-XZV-103 и 10-FV-104 | [docs/naryad.md](docs/naryad.md) |
| Клапаны, приводы, позиционеры | [docs/klapany.md](docs/klapany.md) |
| Блоки концевых выключателей | [docs/koncevye.md](docs/koncevye.md) |
| Приборы Rosemount 3051 | [docs/pribory.md](docs/pribory.md) |
| Уровень по перепаду: 3051CD на закрытом сосуде | [docs/uroven-po-perepadu.md](docs/uroven-po-perepadu.md) |
| Газоанализаторы | [docs/gazoanalizatory.md](docs/gazoanalizatory.md) |
| Тепловой расходомер Proline t-mass I 300 | [docs/rashodomery.md](docs/rashodomery.md) |
| Датчик температуры Rosemount 644 | [docs/temperatura.md](docs/temperatura.md) |
| Уровнемеры колонки LevelTors ADL9 и LevelMag AML9 | [docs/urovnemery-a9.md](docs/urovnemery-a9.md) |
| Коммуникаторы и уровнемеры | [docs/kommunikatory.md](docs/kommunikatory.md) |
| Общий интерфейс и код | [docs/interfeis.md](docs/interfeis.md) |

## Разработка и проверка

Нужны Node.js 22, Python 3 и Playwright с Chromium (`pip install playwright`). Путь к своему браузеру задаёт `CHROMIUM_PATH`.

```sh
npm test                  # модели
npm run e2e               # каталог, стенды, офлайн, автономные сборки
E2E_ONLY=changed npm run e2e  # только стенды, которых касаются правки ветки
E2E_ONLY=ball,fr npm run e2e  # выбранные стенды; «общее» — каталог и автономные страницы
E2E_ONLY=trex npm run e2e     # все части Trex; одна: trex:base, trex:644, trex:clone, trex:tmass или trex:a9
E2E_RUNS=2 npm run e2e    # два прогона подряд
TEST_2D=1 npm run e2e     # то же без WebGL
E2E_PART=2/4 npm run e2e  # одна часть из четырёх
node tools/version.js     # поднять версию во всех файлах сразу
node tools/film/render.js film.mp4 --fps=60   # демонстрационный ролик 15 с: рентген, разрез, разборка, звук
npm run build             # автономные файлы dist/*.html
npm run serve             # http://localhost:8080/
```

Стенды проверяются отдельными процессами, несколько одновременно: число задаёт `E2E_JOBS`. Видеокарты в тестовом браузере нет, поэтому 3D рисуется на экран не чаще раза в секунду, а расчёт идёт каждый кадр. Рисовать все кадры: `E2E_FRAMES=all`.

Новый стенд: добавьте его в `units/index.json`, карточку в `index.html`, файлы и версию в `sw.js`, сборку в `package.json`, снимок через `node tools/thumbs.js id` и проверки.

## APK для Android

Около 4 МБ, Android 7.0 и новее. Все стенды внутри приложения. Для 3D нужен свежий «Android System WebView». Прогресс в приложении и на сайте хранится отдельно. Само приложение не обновляется: после выхода новой версии скачайте APK ещё раз.

Сборка: `KEYSTORE=… KEYSTORE_PASS=… bash android/build.sh`, нужные пакеты перечислены в начале скрипта. Ключ подписи в репозитории не хранится. С другим ключом новая версия не установится поверх старой.
