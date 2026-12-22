FROM node:22-alpine AS admin-build

WORKDIR /app

COPY admin/package*.json ./
RUN npm ci

COPY admin/ ./
RUN npm run build

FROM node:22-alpine AS web-build

WORKDIR /app

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
ENV EXPO_PUBLIC_API_URL=/api
ENV LEOGID_WEB_BASE_URL=/app
ENV EXPO_NO_TELEMETRY=1
ENV CI=1
RUN npm run build:web

FROM nginx:1.28-alpine

COPY --from=admin-build /app/dist /usr/share/nginx/html/admin
COPY --from=web-build /app/dist /usr/share/nginx/html/app
COPY landing/ /usr/share/nginx/html/
COPY nginx/default.conf /etc/nginx/leogid/default-https.conf
COPY nginx/default-http.conf /etc/nginx/leogid/default-http.conf
COPY nginx/routes.conf /etc/nginx/leogid/routes.conf
COPY nginx/05-select-config.sh /docker-entrypoint.d/05-select-config.sh

RUN chmod +x /docker-entrypoint.d/05-select-config.sh

EXPOSE 80 443
