# C&I Simulator · 0.37.1

Учебные стенды КИПиА и АСУ ТП для телефона: 27 стендов и раздел «Наряд» с поиском неисправностей, работают без интернета. Не заменяют РЭ производителя.

[Открыть тренажёр](https://avtorhanov.github.io/C-I-simulator/) · [Скачать APK для Android](https://avtorhanov.github.io/C-I-simulator/ci-simulator.apk)

| Раздел | Описание, источники, границы модели |
|---|---|
| Наряд: заявки на комплексе 31-XZV-700 | [docs/naryad.md](docs/naryad.md) |
| Клапаны, приводы, позиционеры | [docs/klapany.md](docs/klapany.md) |
| Блоки концевых выключателей | [docs/koncevye.md](docs/koncevye.md) |
| Приборы Rosemount 3051 | [docs/pribory.md](docs/pribory.md) |
| Газоанализаторы | [docs/gazoanalizatory.md](docs/gazoanalizatory.md) |
| Коммуникаторы и уровнемеры | [docs/kommunikatory.md](docs/kommunikatory.md) |
| Общий интерфейс и код | [docs/interfeis.md](docs/interfeis.md) |

## Разработка и проверка

Нужны Node.js 22, Python 3 и Playwright с Chromium (`pip install playwright`). Путь к своему браузеру задаёт `CHROMIUM_PATH`.

```sh
npm test                  # модели
npm run e2e               # каталог, стенды, офлайн, автономные сборки
TEST_2D=1 npm run e2e     # то же без WebGL
E2E_PART=2/4 npm run e2e  # одна часть из четырёх
npm run build             # автономные файлы dist/*.html
npm run serve             # http://localhost:8080/
```

Новый стенд: добавьте его в `units/index.json`, карточку в `index.html`, файлы и версию в `sw.js`, сборку в `package.json`, снимок через `node tools/thumbs.js id` и проверки.

## APK для Android

Около 3 МБ, Android 7.0 и новее. Все стенды внутри приложения. Для 3D нужен свежий «Android System WebView». Прогресс в приложении и на сайте хранится отдельно. Само приложение не обновляется: после выхода новой версии скачайте APK ещё раз.

Сборка: `KEYSTORE=… KEYSTORE_PASS=… bash android/build.sh`, нужные пакеты перечислены в начале скрипта. Ключ подписи в репозитории не хранится. С другим ключом новая версия не установится поверх старой.
