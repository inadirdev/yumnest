# Safepay Hosted Checkout Setup

Yumnest integrates Safepay Express Checkout using the installed official
`@sfpy/node-core` SDK (`0.4.0`). It creates payment sessions with the current
v3 payments API, uses the SDK's documented hosted `tbt` URL flow, and fetches
trackers server-to-server before releasing an online order. Amounts are sent in
PKR's lowest denomination: PKR 100.00 is `10000` paisa. The customer enters card
details only on Safepay's hosted page; Yumnest never receives card numbers, CVV,
expiry dates, PINs, or OTPs.

The linked `@sfpy/node-sdk` repository is still Safepay's official Node SDK, but
the latest npm release found during this compatibility check is `3.0.2` and its
README uses a different `v1Secret` / `payments.create` API. Safepay's current
Express Checkout guide documents the `@sfpy/node-core` v3 session flow, so
Yumnest uses that current official SDK (`0.4.0`) and does not mix in the older
API. The backend needs `SAFEPAY_SECRET_KEY`, not the `SAFEPAY_V1_SECRET` setting.
For this hosted flow, the selected `@sfpy/node-core` client issues the documented
short-lived v1 TBT through `client.passport.create()` and builds its hosted URL
with `checkout.createCheckoutUrl()`. Do not substitute `order.passport.create()`:
that v2 Passport is scoped to a `checkout_secret` and is a different flow.

## 1. Create a Safepay sandbox account

1. Register/sign in at the Safepay dashboard and switch to the **Sandbox**
   environment.
2. In the sandbox dashboard, open the developer/API-key settings and create or
   copy the sandbox API key and secret key. Keep both server-side.
3. Configure an endpoint under **Developers → Endpoints** and copy that
   endpoint's shared webhook secret. The endpoint must subscribe to the
   `payment.succeeded` and `payment.failed` events. Safepay signs deliveries with
   HMAC-SHA512 in `X-SFPY-SIGNATURE`.
4. Do not use production credentials or real cards for sandbox verification.

Safepay references:

- [Official Node.js SDK](https://github.com/getsafepay/safepay-node)
- [Official current Node.js core](https://github.com/getsafepay/node-core)
- [Safepay API documentation](https://apidocs.getsafepay.com/)
- [Official Express Checkout guide](https://safepay-docs.netlify.app/build-your-integration/express-checkout)
- [Official Safepay Python examples](https://github.com/getsafepay/safepay-python)
- [Official dummy-card information](https://safepay.helpscoutdocs.com/article/41-dummy-card-information)
- [Official sandbox testing guide](https://safepay.helpscoutdocs.com/article/82-testing-the-latest-safepay-checkout-integration)

## 2. Configure backend environment

Do not replace an existing `backend/.env`. Add/update only these server-side
variables in that existing file:

```dotenv
SAFEPAY_ENABLED=true
SAFEPAY_ENVIRONMENT=sandbox
SAFEPAY_API_KEY=<sandbox-api-key>
SAFEPAY_SECRET_KEY=<sandbox-secret-key>
SAFEPAY_WEBHOOK_SECRET=<sandbox-endpoint-shared-secret>
FRONTEND_URL=http://localhost:5173
FRONTEND_ORIGIN=http://localhost:5173
BACKEND_URL=http://localhost:3000
```

`FRONTEND_URL` is used for the Safepay return and cancellation URLs;
`FRONTEND_ORIGIN` is the existing backend CORS origin. `BACKEND_URL` documents
the local API origin for setup and is not a frontend secret. Never put Safepay
keys in a `VITE_*` variable. `SAFEPAY_ENABLED=false` and missing credentials
keep the Cash on Delivery path available and the card option disabled.

The root and backend `.gitignore` files exclude `.env`; `.env.example` contains
placeholders only. The new payments migration is not run automatically and
`synchronize` remains disabled.

If the locked packages are not installed yet, install them from the project
root without changing either `.env` file:

```powershell
npm ci --prefix backend
npm ci --prefix frontend
```

## 3. Apply the migration manually

Review the target `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_DATABASE`, and
`DB_PASSWORD` in `backend/.env` first. Back up the intended database and confirm
the target before running migrations. These commands are deliberately
documented for the operator; Yumnest's existing database was not migrated by
this integration.

From a PowerShell prompt at the project root:

```powershell
Set-Location 'backend'
npm run db:migration:show
npm run db:migrate
npm run db:migration:show
```

`db:migrate` builds the backend and runs pending migrations from
`dist/data-source.js`; it does not seed or reset data. The migration adds
`payments` and `payment_webhook_events`, and permits `ONLINE_CARD` in the order
payment-method constraint while preserving existing COD rows. It is reversible
before payment records are created; its `down` path refuses to delete payment
history. Do not use TypeORM `synchronize` or any reset/seed command for this
feature.

## 4. Local application and webhook

After setting up the intended database and environment, use separate PowerShell
windows from the project root:

```powershell
npm run start:dev --prefix backend
```

```powershell
npm run dev --prefix frontend
```

The webhook route is:

```text
POST https://<public-https-host>/api/payments/webhook
```

For local development, start a secure HTTPS tunnel to port `3000`, for example
with the ngrok CLI if you have installed it:

```powershell
ngrok http 3000
```

Copy the HTTPS forwarding address printed by ngrok and append
`/api/payments/webhook`. In the Safepay sandbox dashboard, create/update the
webhook endpoint with that full HTTPS URL and subscribe to payment success and
failure events. Copy the endpoint's shared secret into
`SAFEPAY_WEBHOOK_SECRET`. Keep the tunnel running while testing and update the
dashboard URL whenever its temporary hostname changes. The NestJS application
captures the raw request body for HMAC verification; any reverse proxy must
forward the body unchanged.

## 5. Sandbox card checks

Safepay's current test-card reference lists these scenario-specific card
numbers:

| Scenario | Test card numbers | Expected result |
| --- | --- | --- |
| Successful frictionless 3DS | `4456 5300 0000 1005`, `5200 0000 0000 1005` | Proceed; ECI 05 |
| Unsuccessful frictionless 3DS | `4456 5300 0000 1013`, `5200 0000 0000 1013` | Do not proceed; ECI 07 |
| Successful step-up 3DS | `4000 0000 0000 2503`, `4456 5300 0000 1096`, `5200 0000 0000 1096` | Proceed; ECI 05 |
| Unsuccessful step-up 3DS | `4456 5300 0000 1104`, `5200 0000 0000 1104` | Do not proceed; ECI 07 |

Safepay's separate dummy-card article gives the following hosted-checkout
details for the successful step-up card:

| Field | Official sandbox test value |
| --- | --- |
| Card number | `5200 0000 0000 1096` |
| Expiry | `03/28` |
| CVC | `111` |
| First and last name | `Abdul Qudoos` |
| Country | Pakistan |
| Address | Building 3, Apartment 5, 10th commercial lane, Zamzama, Karachi |
| Phone | `+92 302 1111111` |
| Email | Use your own email address, as Safepay may send a test receipt |

Safepay notes that this dummy card/email may be limited to roughly 7–8 uses per
day. Use it only in the sandbox. Never use a real card to test.

For a successful payment, select Debit / Credit Card in Yumnest, complete the
Safepay-hosted form and complete the successful 3-D Secure sandbox challenge if
Safepay presents one. Confirm the authenticated webhook, tracker, amount in
paisa, and currency in the backend/database and sandbox dashboard. Yumnest only
shows success after its backend has fetched and verified the tracker.

For a failed/cancelled test, use Safepay's sandbox 3-D Secure simulator to fail
or cancel the challenge, or cancel the hosted checkout. Confirm that the
payment remains pending while Safepay keeps the tracker open, and becomes
failed/cancelled/expired only after Safepay reports a terminal tracker state.
Then retry from the payment result page and confirm the same active hosted
session is reused or a fresh attempt is created only after the previous attempt
is terminal. Check that the order was not released to the restaurant or rider
before a verified success event.

## 6. Production deployment

- Complete sandbox success, decline, cancellation, webhook-replay, and delayed
  notification checks before enabling production.
- Use HTTPS for the frontend, backend, and webhook; set `FRONTEND_URL`,
  `FRONTEND_ORIGIN`, and `BACKEND_URL` to the production origins.
- Register the stable HTTPS webhook URL in the Safepay **production** dashboard
  and configure that endpoint's production shared secret.
- Set `SAFEPAY_ENVIRONMENT=production`, `SAFEPAY_ENABLED=true`, and use the
  production API key and secret. Keep credentials only in the backend secret
  manager/environment; never commit them or expose them to the browser.
- Apply the reviewed TypeORM migration to the intended production database
  through the normal backup/release process. Do not enable `synchronize`.
- Monitor webhook delivery and pending attempts. The backend verifies amount,
  currency, tracker, and provider state before marking paid; the return URL by
  itself never marks a payment successful.

## 7. Cancellation, refunds, and limitations

Webhook intake verifies Safepay's HMAC over the raw body, persists only the
event ID, payment ID, event type, amount and currency, then acknowledges with
HTTP `200`. A database-backed worker claims queued events every 10 seconds,
verifies the tracker server-to-server, and retries transient failures without
processing duplicate event IDs twice. Raw webhook bodies are not stored.

Cancellation is confirmed from the server-side Safepay tracker state, not from
the `cancelled` return query parameter. A pending tracker can be refreshed or
reopened from the payment result page; scheduled server polling and customer
status checks update it only when Safepay reports a terminal state.

Yumnest does not provide a manual “mark as paid” or refund action. Issue any
refund through Safepay's supported dashboard/API process. A payment is marked
`REFUNDED` only after a signed refund notification and a server-side provider
tracker fetch confirm the full refund. Partial refund accounting is not modeled
by the current six-status payment schema and must be reconciled in Safepay; it
will not be falsely represented as a full refund in Yumnest.

Automated tests mock Safepay and do not prove that a live sandbox transaction
has been completed. No sandbox or live financial transaction is run as part of
the implementation.