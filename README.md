# Best Belot Scorer

Отчитане на резултата при белот. Чист HTML, CSS и JavaScript, без зависимости.
Данните се пазят локално (localStorage). Инсталира се като PWA и работи офлайн.

**Онлайн:** https://unholyhub.github.io/best-belot-scorer/

## Стартиране (XAMPP)

Пусни Apache и отвори http://localhost/belotscorer/

За инсталация на телефон е нужен HTTPS адрес (напр. GitHub Pages). По `http://192.168.x.x` приложението
се отваря, но не може да се инсталира и не работи офлайн.

## GitHub Pages

Еднократно: Settings → Pages → Source: „Deploy from a branch“ → `main`, `/ (root)` → Save.
След това всеки `git push` към `main` обновява сайта. Файлът `.nojekyll` изключва обработката с Jekyll.

Инсталиране на телефон: отвори адреса и избери „Инсталирай приложението“ (Android/Chrome)
или „Сподели“ → „Към началния екран“ (iPhone/Safari).

## Споделяне

Екранът „Сподели приложението“ показва QR код за адреса. Кодът е готов файл (`img/qr.svg`, `img/qr.png`).
Ако адресът се смени, обнови `SHARE_URL` в `js/app.js` и генерирай кода наново (напр. `pip install segno`, после
`segno.make('https://...', error='m').save('img/qr.svg', scale=10, border=4, dark='#0f3d2e', light='white')`).

Разработчикът се сменя в `DEV` най-горе в `js/app.js`.

## Тестове

    node tests/scoring.test.js

## Файлове

- `js/scoring.js` – правилата за точкуване (тук се променят)
- `js/app.js` – интерфейс и запазване
- `sw.js` – офлайн кеш (при нов файл го добави в `FILES` и смени версията)
