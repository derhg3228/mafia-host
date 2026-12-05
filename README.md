# Мафия — Пульт ведущего

Веб-приложение для ведущего настольной игры «Мафия» с управлением составами игроков, распределением ролей, ночными действиями, дневным голосованием и журналом ходов.

## Локальный запуск

```bash
npm install
npm run dev
```

## Тесты и сборка

```bash
npm test
npm run build
npm run preview
```

## Деплой на GitHub Pages

Репозиторий содержит workflow `.github/workflows/deploy.yml`, который автоматически собирает и публикует `dist` при пуше в ветку `main` (а также поддерживает ручной запуск через `workflow_dispatch`).

1. Откройте настройки репозитория на GitHub: **Settings → Pages**.
2. В разделе **Build and deployment** выберите **Source: GitHub Actions**.
3. Отправьте изменения в ветку `main` или запустите workflow **Deploy to GitHub Pages** вручную во вкладке **Actions**.
