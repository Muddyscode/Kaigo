# One image: the API, serving the web app. The same one runs locally and on a host.
FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
COPY web web
# Done once here, or Python would do it again on every start.
RUN python -m compileall -q backend && useradd --no-create-home kaigo
USER kaigo
ENV WEB_DIR=/app/web PREPARE_DATABASE=true PORT=8000
EXPOSE 8000
# --no-access-log: main.py logs requests itself, without their query strings.
CMD ["sh", "-c", "exec uvicorn backend.app.main:app --host 0.0.0.0 --port \"$PORT\" --no-access-log"]
