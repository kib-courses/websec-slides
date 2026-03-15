# Docker Run Guide

Инструкции по сборке и запуску интерактивной презентации в Docker.

## Требования

- `Docker` (Desktop или Engine)
- (Опционально) `Docker Compose`

## 1) Сборка образа

Из корня проекта:

```bash
docker build -t websec-slides .
```

Проверить, что образ создан:

```bash
docker images | rg websec-slides
```

## 2) Запуск контейнера (через собранный образ)

```bash
docker run --rm -p 8080:80 websec-slides
```

Открыть в браузере: `http://localhost:8080`

## 3) Запуск без сборки проекта (nginx + volume)

Если нужен быстрый запуск без `docker build`:

```bash
docker run --rm -p 8080:80 \
  -v "$PWD:/usr/share/nginx/html:ro" \
  nginx:alpine
```

Открыть в браузере: `http://localhost:8080`

## 4) Запуск через Docker Compose

В этом проекте `docker-compose.yml` пробрасывает порт `8081`:

```bash
docker compose up --build
```

Открыть в браузере: `http://localhost:8081`

Остановка:

```bash
docker compose down
```

## 5) Полезные команды

Список активных контейнеров:

```bash
docker ps
```

Остановить контейнер:

```bash
docker stop <container_id>
```

Удалить локальный образ:

```bash
docker rmi websec-slides
```

Собрать образ без поднятия через docker compose

```bash
docker compose build --no-cache
```

## 6) Troubleshooting

- **Порт занят**
  - для `docker run`: поменяй порт, например `-p 8082:80`.
- **Белый экран**
  - убедись, что открываешь `http://localhost:8080` (или `8081` для compose), а не `file://...`.
- **Изменения не видны**
  - перезапусти контейнер;
  - для разработки удобен вариант с volume (`nginx:alpine`), он берет файлы из текущей директории.
