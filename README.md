# Kaigo Energy

[![ci](https://github.com/Muddyscode/Kaigo/actions/workflows/ci.yml/badge.svg)](https://github.com/Muddyscode/Kaigo/actions/workflows/ci.yml)

On-demand petrol, diesel and cooking gas delivery for Nigeria: a customer orders and pays, an admin
assigns a driver, and the customer follows the delivery live on a map. When a driver can't deliver, a
second one is sent, and after that the customer is refunded.

It is a portfolio project, not a running business. No real fuel or money moves. The part worth your
time is the backend: what happens when a payment, a cancellation and a timeout hit the same order at
the same moment.

![A customer following their order on the map](docs/tracking.png)

## Run it

With Docker:

```bash
docker compose up --build
```

Open <http://localhost:5173> and press **Customer**, **Admin** or **Driver** to sign in with a demo
account. The API reference is at <http://localhost:5173/docs>.

<details>
<summary>Without Docker (Python 3.13, using SQLite)</summary>

```bash
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r backend/requirements-dev.txt
cp .env.example .env                 # Windows: copy .env.example .env
uvicorn backend.app.main:app --reload --no-access-log
```

Open <http://localhost:8000>. The web app is plain files, so there is nothing to build.

</details>

**Try the whole story in one window:** the bar on top switches between customer, admin and both
drivers. Order and press *Simulate payment*, become the admin and choose a driver, then become the
driver and start. From there, deliver it, or press *I can't deliver this* and see who gets it next. To
watch the live map move, keep the customer open in a second browser and tick *Send a made-up route* as
the driver.

## How it is built

```mermaid
stateDiagram-v2
    direction LR
    [*] --> PENDING: order placed, fuel reserved
    PENDING --> PAID: payment arrives
    PENDING --> CANCELLED: customer cancels, or 30 minutes pass
    PAID --> ACCEPTED: admin picks a driver
    ACCEPTED --> IN_PROGRESS: driver starts
    ACCEPTED --> PAID: driver says no, or admin takes it back
    IN_PROGRESS --> PAID: admin takes it back
    IN_PROGRESS --> DELIVERED
    IN_PROGRESS --> ACCEPTED: first driver fails, a second is sent
    IN_PROGRESS --> UNDELIVERED: second one fails, refund and restock
```

| Where | What |
|---|---|
| [`services/order_state.py`](backend/app/services/order_state.py) | The only code that changes an order's status. The table above, a row lock, and a history row. |
| [`services/payments.py`](backend/app/services/payments.py) | What a payment means when it is late, repeated, or for the wrong amount. |
| [`services/paystack.py`](backend/app/services/paystack.py) | Everything specific to Paystack, including webhook signatures. |
| [`services/orders.py`](backend/app/services/orders.py) | Placing, cancelling, assigning and delivering. |
| [`api/v1/`](backend/app/api/v1) | Thin routes: who is asking, what shape is the input. No rules live here. |
| [`services/failed_delivery.py`](backend/app/services/failed_delivery.py) | Sending a second driver, or giving the fuel and the money back. |
| [`services/stock.py`](backend/app/services/stock.py) | What is sold, in which unit, at what price, and how much is left. |
| [`tests/`](backend/tests) | 150 tests, 13 of them races. |
| [`web/`](web) | The web app for all three roles: HTML, CSS and JavaScript, by hand. |

FastAPI, async SQLAlchemy 2, PostgreSQL and Alembic. The web app uses no framework, no library and no
build step: what is in [`web/`](web) is what the browser gets, the live map included.

## The interesting problems

**Two requests, one order.** The first version read an order, checked its status, then wrote it back.
Four cancellations sent together all saw `PENDING` and returned the fuel up to four times. Now every
change takes a `SELECT ... FOR UPDATE` lock first and checks the status it reads *under* the lock.
Locks are always taken in the same sequence, so requests cannot deadlock. The race tests send
simultaneous requests to a real Postgres; remove the lock and 8 of the 13 fail.

**A payment that arrives too late.** The customer pays at 29:59 and the order expires at 30:00. The
money is real, so refusing the webhook loses it. Each attempt to pay has its own row in `payments`, and
money that no order can use becomes `REFUND_DUE`, shown to both the customer and the admin. A
partial unique index makes the database itself refuse a second successful payment for one order.

**A delivery that fails.** A driver who can't deliver hands the job to the working driver with the
fewest open jobs. If that one fails too, or nobody else is working, one transaction returns the fuel to
the tank and the money to the customer, so an order can never be refunded and still on its way. A demo
payment goes back at once. A card payment becomes `REFUND_DUE`, because this app never moves real money
on its own.

**Webhooks are sent again.** Paystack repeats a message until it gets a 200. Settling is idempotent, so
a repeat is acknowledged and changes nothing, even after a refund. Timestamped
signatures stop an old message from being replayed.

**Revoking a JWT.** Tokens carry a version number that must match the user's row. Changing a password or
switching a user off raises it, which ends every earlier login without a session store.

**Live updates without leaking.** The socket's token travels in the first message, not in the address,
where servers would log it. The server watches for the page closing and for the login running out, so
no listener is left behind.

## Tests

```bash
pytest                                                   # in-memory SQLite, about 5 seconds
TEST_DATABASE_URL=postgresql+asyncpg://kaigo:kaigo@localhost:5432/kaigo pytest   # with the races
```

The second one empties the database it is pointed at. SQLite ignores row locks, so the races are
skipped there. On every push, GitHub also checks that migrations run up, down and up again and match
the models, starts the whole thing with Docker, and plays the story above in three real browsers.

## Put it online

One container and one Postgres. The [`Dockerfile`](Dockerfile) puts the web app beside the API, and the
API brings the database up to date as it starts ([`prepare.py`](backend/app/prepare.py)), in the same
process, so a free host that stops it between visitors has less to do when it wakes. A host has to allow WebSockets
and keep **one** instance running. There is nothing to schedule: unpaid orders are expired from inside
the process.

| Setting | Value |
|---|---|
| `DATABASE_URL` | As the host shows it. `postgres://...?sslmode=require` works. |
| `SECRET_KEY` | 32 or more random characters. |
| `ENVIRONMENT` | `production` |
| `FRONTEND_ORIGIN` | The public address, such as `https://kaigo.example.com`. |
| `PROXY_HOPS` | `1` behind most hosts, so login limits count visitors and not the host. |
| `DEMO_MODE` | `true` for a public demo. Shared accounts then can't be changed, and what visitors type is deleted after a day. |
| `PAYSTACK_SECRET_KEY` | Optional. A test key turns on card payment. |

`PORT` is read from the host. Health check: `/health/ready`.

## What it does not do

- **One API process.** Live updates and login limits live in memory. A second process would need
  Postgres `LISTEN/NOTIFY` or Redis.
- **Emails can be lost.** They are sent in the background and are gone if the process stops first. An
  outbox table would fix it. With no mail server set, they are printed in the API's log.
- **Card refunds are recorded, not sent.** The admin board lists what is owed. Nothing calls Paystack's
  refund API.
- **Paystack is tested against a stand-in.** Set `PAYSTACK_SECRET_KEY` to a test key to use the real
  one; card payment then appears in the app.
- **No text messages.** They are only logged.
- **Delivering now has no promised time.** The order says "as soon as possible", and an admin still picks
  the first driver.

## Settings

All of them are in [`.env.example`](.env.example). With `ENVIRONMENT=production` the API refuses to
start without a private `SECRET_KEY`, and `DEMO_MODE` is off unless you turn it on.
