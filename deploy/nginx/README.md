# HTTP/2 через nginx

Сейчас Node сам принимает HTTPS и отдаёт только HTTP/1.1. nginx возьмёт на себя
TLS и HTTP/2, а Node будет слушать только `127.0.0.1:4000`. Сжатие, кеш и
заголовки безопасности остаются в Node.

При переключении сайт недоступен несколько секунд.

## 1. Проверка

```bash
ss -ltnp | grep -E ':(80|443|4000)\b'   # кто занимает порты
cat ~/ecosystem.config.js               # PORT и NODE_ENV
```

Ожидается, что 443 занимает только Node. Если на 80 или 443 есть что-то ещё,
остановитесь и сначала разберитесь с этим.

## 2. nginx без запуска

```bash
apt update && apt install -y nginx
systemctl stop nginx
mkdir -p /etc/nginx/ssl/waves-and-mountains
cd /root/blog/server/security
(cat certificate.crt; echo; cat ca_bundle.crt) > /etc/nginx/ssl/waves-and-mountains/fullchain.crt
install -m 600 private.key /etc/nginx/ssl/waves-and-mountains/private.key
cp /root/blog/deploy/nginx/waves-and-mountains.conf /etc/nginx/sites-enabled/
nginx -t
```

## 3. Переключение

Сохраните копию `~/ecosystem.config.js`, затем в `env_production` задайте:

```js
NODE_ENV: 'production',
PORT: 4000,
BEHIND_PROXY: '1',
```

```bash
cp ~/ecosystem.config.js ~/ecosystem.config.js.bak   # до правки
pm2 delete all && pm2 start ~/ecosystem.config.js --env production
systemctl enable --now nginx
pm2 save
```

`pm2 delete all` удаляет все процессы PM2. Если там не только блог, укажите имя.

## 4. Проверка

```bash
curl -sI --http2 https://waves-and-mountains.blog/en/ | head -1   # HTTP/2 200
curl -sI http://waves-and-mountains.blog/en/ | grep -i location
ss -ltnp | grep 4000                                              # только 127.0.0.1
```

Войдите в админку и загрузите картинку: это проверит лимит размера и авторизацию.

## Откат

```bash
systemctl disable --now nginx
cp ~/ecosystem.config.js.bak ~/ecosystem.config.js
pm2 delete all && pm2 start ~/ecosystem.config.js --env production && pm2 save
```

## Продление сертификата

nginx читает свою копию. После замены файлов в `server/security` повторите
команды с `fullchain.crt` и `private.key` из шага 2 и выполните `systemctl reload nginx`.
