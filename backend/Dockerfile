FROM python:3.13-slim

WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend backend
RUN useradd --no-create-home kaigo
USER kaigo

EXPOSE 8000
# --forwarded-allow-ips: believe the visitor address nginx passes on. Only safe while this
# port is not published. --no-access-log: main.py logs requests without their query strings.
CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--proxy-headers", "--forwarded-allow-ips", "*", "--no-access-log"]
