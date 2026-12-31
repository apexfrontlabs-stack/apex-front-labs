# ApexFrontLabs API Server

Standalone Node.js, Express, PostgreSQL, and Prisma REST API backend (JavaScript ESM, `"type": "module"`).

## Requirements

- Node.js `>= 20`
- PostgreSQL `>= 14`
- Optional in development (required in production):
  - Cloudflare R2 or AWS S3 bucket pair (public images + private `.zip` archives)
  - Lemon Squeezy store, API key, variant ID, and webhook secret
  - SMTP credentials for transactional email

## Setup & Startup

```bash
cd server
cp .env.example .env
# Edit .env with your DATABASE_URL, random secrets, FRONTEND_URL, ADMIN_*, etc.

npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm start
```

Generate cryptographically strong secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

For local development with auto-reload:

```bash
npm run dev
```

## Security & API Contract Conflicts

Security rules take precedence over `API_CONTRACT.md`. Every difference is documented here:

1. **Registration & Email Verification (`POST /api/auth/register`, `GET /api/auth/verify-email`)**: Not listed in `API_CONTRACT.md`, added per backend specification. Registration always creates `BUYER` (any client-supplied role is ignored).
2. **License Linking Requires Verified Email**: `API_CONTRACT.md` describes `GET /api/account/licenses` as returning licenses owned by the user's email/account. To prevent account-takeover of pre-granted licenses via unverified signup, licenses granted by email (e.g. `POST /api/admin/orders/manual-grant`) remain unlinked (`userId: null`) until the owner clicks the verification link at `GET /api/auth/verify-email`. `GET /api/account/licenses` strictly queries by `userId`.
3. **CSRF Defense (`Origin` AND `X-Requested-With`)**: `API_CONTRACT.md` allows validating `Origin`/`Host` *or* requiring `X-Requested-With`. Stricter rule enforced: all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require **both** an exact `Origin` matching `FRONTEND_URL` **and** a non-empty `X-Requested-With` header. `POST /api/webhooks/payments` is exempt and relies strictly on HMAC-SHA256 `X-Signature` verification over the raw request body.
4. **Refresh Cookie `SameSite` Configuration**: `API_CONTRACT.md` mentions `SameSite=None` (or `Lax`). Implemented via `COOKIE_SAMESITE` (`lax` default, or `none` for cross-site hosting). Setting `COOKIE_SAMESITE=none` requires `COOKIE_SECURE=true` (enforced at startup). When both `SameSite=None` and `Secure` are enabled, the `Partitioned` attribute is also set.
5. **Private Storage Keys Never Exposed (`POST /api/admin/uploads/zip` & `Template.zipFile`)**: `API_CONTRACT.md` shows `url` in the zip upload response. Because `.zip` archives live in private storage and storage keys must never leak, `POST /api/admin/uploads/zip` records the internal storage key in `UploadedAsset` and returns `{ id, url: null, name, mimeType, size, uploadedAt }`. When saving a template, the server resolves `zipFile.id` from `UploadedAsset` (or preserves the template's existing zip reference) and strips `key` from all serialized responses.
6. **Coupon Validation Authority (`POST /api/coupons/validate`)**: `API_CONTRACT.md` passes `{ code, subtotal }` from the client. For contract compatibility, `{ code, subtotal }` is accepted as a **non-binding display estimate**, and optional `{ itemType, itemId, licenseType }` is supported for authoritative DB price lookup. `POST /api/checkout/sessions` strictly ignores any client-supplied price or subtotal and recomputes everything from PostgreSQL.
7. **Reserved `SELLER` Role**: `API_CONTRACT.md` lists `"ADMIN" | "BUYER"`. The Prisma `Role` enum includes `BUYER`, `ADMIN`, and `SELLER` (reserved). `SELLER` is rejected (`403`) on all admin-only routes.
8. **`GET /api/auth/me` Behavior**: Returns `200 { "user": { ... } }` when a valid Bearer access token is provided, or `200 { "user": null }` otherwise (matching the response schema in `API_CONTRACT.md`).
9. **Collection Shapes**: `GET /api/templates` and `GET /api/bundles` return JSON arrays (matching the primary contract spec).
10. **Money Storage vs Response Format**: PostgreSQL stores all monetary columns as integer cents (`Int`). API serializers convert cents to dollar numbers at the boundary to match `API_CONTRACT.md`.
11. **Soft Deletes on Templates with Licenses**: `DELETE /api/admin/templates/:id` soft-deletes (`deletedAt` set, `isPublished: false`) whenever the template has any issued licenses, ensuring buyers retain download access and historical order snapshots stay intact.
12. **Dev-Only Fallbacks Disabled in Production**: `STORAGE_PROVIDER=local` and missing `LEMON_WEBHOOK_SECRET` / `ADMIN_EMAIL` / HTTPS origins cause startup validation to exit immediately when `NODE_ENV=production`. Without SMTP credentials, email metadata is logged to console only in `development` (never in production).

## Lemon Squeezy Integration & Verification Notes

Verified against official Lemon Squeezy API documentation (`docs.lemonsqueezy.com`):

- **Create Checkout (`POST https://api.lemonsqueezy.com/v1/checkouts`)**:
  - Headers: `Accept: application/vnd.api+json`, `Content-Type: application/vnd.api+json`, `Authorization: Bearer <api_key>`
  - Payload: `data.type = "checkouts"`, `data.attributes.custom_price` (positive integer in cents), `data.attributes.product_options.{name,description,redirect_url}`, `data.attributes.checkout_data.{email,name,custom}`, `data.relationships.store.data.{type:"stores",id}`, `data.relationships.variant.data.{type:"variants",id}`
  - Response URL: `data.attributes.url`
- **Webhooks (`POST /api/webhooks/payments`)**:
  - Headers: `X-Event-Name` (`order_created`, `order_refunded`), `X-Signature` (HMAC-SHA256 hex digest of the raw request body)
  - Payload fields verified: `meta.event_name`, `meta.custom_data`, `data.id`, `data.attributes.store_id`, `data.attributes.currency`, `data.attributes.subtotal`, `data.attributes.total`, `data.attributes.status`, `data.attributes.refunded`, `data.attributes.user_email`, `data.attributes.first_order_item.variant_id`, `data.attributes.first_order_item.price`

**Items to confirm in your live Lemon Squeezy test-mode store (could not be universally verified from docs):**

- **Minimum `custom_price` for fixed variants**: Lemon Squeezy documents `min_price` (in cents) on Pay-What-You-Want (`pwyw`) Price objects, not a single universal minimum for standard variants overriding `custom_price`. This server enforces a configurable `LEMON_MIN_CHARGE_CENTS` (default `50` cents) and also surfaces any provider validation error cleanly.
- **Currency & tax handling on webhooks**: If a buyer checks out in a localized currency or with VAT/sales tax added, `data.attributes.total` may exceed `subtotal`, and localized store/buyer currency behavior should be confirmed against a real test-mode `order_created` event payload. Disable Lemon Squeezy's built-in checkout discount field on the checkout variant if discounts are managed solely by ApexFrontLabs coupons (otherwise a native discount reduces `total` below our session snapshot and triggers `AMOUNT_MISMATCH`).
- **Partial vs full refunds**: This server revokes linked licenses on any `order_refunded` webhook event. If you ever issue partial refunds where access should remain active, check `data.attributes.refunded` and `data.attributes.refunded_amount` against `data.attributes.total`.

## Route Summary (prefixed with `/api`)

| Area | Method & Path | Auth |
|---|---|---|
| Health | `GET /health` | Public |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` | Public / Cookie |
| Auth | `GET /auth/me`, `GET /auth/verify-email` | Optional Bearer / Query token |
| Offer Strip | `GET /offer-strip` | Public |
| Offer Strip | `PUT /admin/offer-strip` | `ADMIN` |
| Templates | `GET /templates`, `GET /templates/:slug` | Public (`includeDrafts` admin-only) |
| Templates | `POST /admin/templates`, `PUT /admin/templates/:id`, `DELETE /admin/templates/:id` | `ADMIN` |
| Bundles | `GET /bundles` | Public (`includeInactive` admin-only) |
| Bundles | `POST /admin/bundles`, `PUT /admin/bundles/:id`, `DELETE /admin/bundles/:id` | `ADMIN` |
| Coupons | `POST /coupons/validate` | Public (rate-limited) |
| Coupons | `GET /admin/coupons`, `POST /admin/coupons`, `PUT /admin/coupons/:id`, `DELETE /admin/coupons/:id` | `ADMIN` |
| Checkout | `POST /checkout/sessions` | Authenticated |
| Webhook | `POST /webhooks/payments` | Raw body + HMAC `X-Signature` |
| Orders | `GET /admin/orders`, `POST /admin/orders/manual-grant` | `ADMIN` |
| Licenses | `GET /account/licenses` | Authenticated (verified ownership) |
| Licenses | `GET /admin/licenses` | `ADMIN` |
| Downloads | `GET /downloads/:licenseId` | Owner or `ADMIN` (active license) |
| Downloads (dev) | `GET /downloads/local/:token` | Expiring HMAC token (dev only) |
| Leads | `POST /leads` | Public (rate-limited) |
| Leads | `GET /admin/leads`, `PATCH /admin/leads/:id`, `DELETE /admin/leads/:id` | `ADMIN` |
| Uploads | `POST /admin/uploads/image` (5 MB max), `POST /admin/uploads/zip` (50 MB max) | `ADMIN` |

## Acceptance Checklist

- [x] **Passed (partial — no live PostgreSQL in build container)**: `npm install`, `prisma validate`, `prisma generate`, and syntax checks pass with `0` audit vulnerabilities. Live `prisma migrate deploy`, `prisma seed`, and DB-connected startup are **untested** because PostgreSQL is not installed in this environment.
- [x] **Passed**: Buyers (and reserved `SELLER`) get `403` on admin routes; unauthenticated callers get `401`.
- [x] **Passed**: Client-supplied prices (`price: 0`, `subtotal: 0`, `totalPaid: 0`) on checkout and client-supplied roles (`role: "ADMIN"`) on registration are stripped and ignored.
- [x] **Passed**: A bad webhook `X-Signature` is rejected (`401`), and a repeated valid webhook creates no duplicate order or license (verified with mocked Prisma transactions).
- [x] **Passed**: An `order_refunded` webhook marks the order refunded and revokes associated active licenses (verified with mocked Prisma transactions).
- [x] **Passed**: A user cannot download another user's license (`403 LICENSE_ACCESS_DENIED`).
- [x] **Passed**: A reused refresh token returns `401 TOKEN_REUSED` and revokes the entire token family (verified with mocked Prisma transactions).
