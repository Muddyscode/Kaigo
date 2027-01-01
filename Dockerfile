# One image: the API, serving the built web app. The same one runs locally and on a host.
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend .
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
COPY --from=web /web/dist web
RUN useradd --no-create-home kaigo
USER kaigo
ENV WEB_DIR=/app/web PORT=8000
EXPOSE 8000
CMD ["sh", "backend/start.sh"]
