# Kaigo

Stay on GO.

**Kaigo** (from *kaizen* + go) is an on-demand fuel delivery product: petrol (PMS) and diesel (AGO) to a Nigerian address, with customer, driver, and admin consoles.

This started as a first-startup backend (originally sketched as GasGo). It is finished here as a **portfolio-complete demo**, not a live marketplace. Payments default to a safe simulate path. SMS is a log-only skeleton.

## Stack

- **API:** FastAPI, SQLAlchemy 2 (async), Alembic, PostgreSQL, PyJWT, bcrypt, Paystack (test + demo), SlowAPI
- **Web:** Vite, React, TypeScript, Tailwind, TanStack Query, Leaflet
- **Tests:** pytest + httpx against in-memory SQLite

## What it does

```
PENDING --pay--> PAID --admin assign--> ACCEPTED --driver start--> IN_PROGRESS --deliver--> DELIVERED
   |                                  |
   +--timeout/cancel--> CANCELLED     +--reject--> PAID
```

- Customers register, verify, see prices/stock, order, pay (or simulate), track, cancel while pending.
- Admins seed stock, assign drivers only after payment, read a dashboard.
- Drivers accept, reject, heartbeat a demo location, mark delivered.
- Unpaid orders expire and restock. WebSockets push status. Email logs to the console unless SMTP is set.

## Run locally

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
copy .env.example .env   # or cp
python -m backend.scripts.seed
uvicorn backend.app.main:app --reload
```

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Seeded accounts (password `KaigoDev1!`):

| Role | Email |
|------|--------|
| Admin | admin@example.com |
| Driver | driver@example.com |
| Customer | user@example.com |

SQLite is the default if `DATABASE_URL` is unset. For Postgres:

```bash
docker compose up db -d
# set DATABASE_URL in .env to postgresql+asyncpg://kaigo:kaigo@localhost:5432/kaigo
alembic -c backend/alembic.ini upgrade head
python -m backend.scripts.seed
```

## Tests

```bash
pytest -q
```

## Demo story

1. Sign in as `user@example.com`, place an order, **Simulate payment**.
2. Sign in as `admin@example.com`, assign the seeded driver.
3. Sign in as `driver@example.com`, start delivery (map heartbeat), mark delivered.
4. Customer order page updates live over WebSocket.

API docs: [http://localhost:8000/docs](http://localhost:8000/docs).

## Security notes

Do not commit `.env`. Rotate any old Paystack test keys or database passwords that lived in earlier local files. This app is a demo: JWT secrets must be unique per deploy, and live Paystack charges are out of scope.
