# ApexFrontLabs REST API Contract

Base URL is configured via the public frontend environment variable `VITE_API_URL` (for example `https://api.apexfrontlabs.com/api`). All requests are sent with `credentials: 'include'` and `X-Requested-With: XMLHttpRequest`.

## Security & Authentication Rules

- **Access token**: Short-lived JWT returned in JSON and held strictly in JavaScript memory (`Authorization: Bearer <token>`). Never stored in `localStorage` or `sessionStorage`.
- **Refresh token**: Set as an `httpOnly`, `Secure`, `SameSite=None` (or `Lax` on same-site) cookie.
- **CSRF defense**: Validate `Origin` / `Host` or require `X-Requested-With` on state-changing cookie-authenticated routes (`POST`, `PUT`, `PATCH`, `DELETE`).
- **401 Refresh behavior**: When any authenticated request returns `401`, the frontend executes one shared `POST /auth/refresh` request for all waiting calls, retries each call once, and clears client auth state if refresh fails.
- **Server authority**: In API mode, the server is the sole authority for user roles, prices, coupon eligibility, payment status, license creation, and download access. Paid downloads MUST only unlock after a verified payment provider webhook.
- **CORS**: Never respond with `Access-Control-Allow-Origin: *` on credentialed routes. Allow only the exact storefront origin.

## Consistent Error Shape

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable message explaining what failed.",
    "fieldErrors": {
      "slug": "Slug must be unique."
    }
  }
}
```

---

## Auth Endpoints

### `POST /auth/login`
- **Auth**: Public
- **Body**: `{ "email": "string", "password": "string" }`
- **Response `200`**: `{ "accessToken": "jwt", "user": { "id": "string", "email": "string", "name": "string", "role": "ADMIN" | "BUYER" } }`
- **Side effect**: Sets `httpOnly` refresh token cookie.

### `POST /auth/refresh`
- **Auth**: Refresh cookie (`credentials: 'include'`)
- **Response `200`**: `{ "accessToken": "jwt", "user": { ... } }`
- **Failure `401`**: Clears refresh cookie and client signs out.

### `POST /auth/logout`
- **Auth**: Public / Refresh cookie
- **Response `200`**: `{ "ok": true }` (revokes refresh token & clears cookie).

### `GET /auth/me`
- **Auth**: Bearer access token (may trigger refresh)
- **Response `200`**: `{ "user": { "id", "email", "name", "role" } | null }`

---

## Offer Strip

### `GET /offer-strip`
- **Auth**: Public
- **Response `200`**: `{ "id", "isActive", "badge", "text", "couponCode", "linkText", "linkUrl", "updatedAt" }`

### `PUT /admin/offer-strip`
- **Auth**: `ADMIN`
- **Body**: `{ "isActive", "badge", "text", "couponCode", "linkText", "linkUrl" }`
- **Response `200`**: Updated offer strip object.

---

## Templates

### `GET /templates?includeDrafts=true`
- **Auth**: Public (`includeDrafts=true` honored only for `ADMIN`).
- **Response `200`**: Array of template objects (or `{ "items": [...] }`).

### `GET /templates/:slug?includeDrafts=true`
- **Auth**: Public (drafts return `404` unless caller is `ADMIN`).
- **Response `200`**: Template object.

### `POST /admin/templates`
- **Auth**: `ADMIN`
- **Validation**: Requires `title`, unique `slug`, `tagline`, non-negative prices, safe `https://`/`http://` `demoUrl`, max 10 images. If `isPublished: true`, server must require at least one image with `coverImageId` and a valid `zipFile`.
- **Response `201`**: Created template.

### `PUT /admin/templates/:id`
- **Auth**: `ADMIN`
- **Response `200`**: Updated template.

### `DELETE /admin/templates/:id`
- **Auth**: `ADMIN`
- **Note**: Preserve historical order product snapshots.
- **Response `200`**: `{ "ok": true }`

---

## Bundles

### `GET /bundles?includeInactive=true`
- **Auth**: Public (`includeInactive=true` honored only for `ADMIN`).
- **Response `200`**: Array of bundle objects.

### `POST /admin/bundles`
- **Auth**: `ADMIN`
- **Body**: `{ "name", "description", "templateIds": ["string"], "price": number, "isActive": boolean }`

### `PUT /admin/bundles/:id`
- **Auth**: `ADMIN`

### `DELETE /admin/bundles/:id`
- **Auth**: `ADMIN`

---

## Coupons

### `POST /coupons/validate`
- **Auth**: Public (rate-limited)
- **Body**: `{ "code": "LAUNCH25", "subtotal": 25 }`
- **Response `200`**: `{ "valid": true, "coupon": { "code", "discountPercent" }, "discountPercent": 25, "discountAmount": 6.25, "total": 18.75 }` or `{ "valid": false, "error": "Reason" }`
- Server rejects inactive, expired, or exhausted (`usedCount >= maxUses`) codes.

### `GET /admin/coupons` | `POST /admin/coupons` | `PUT /admin/coupons/:id` | `DELETE /admin/coupons/:id`
- **Auth**: `ADMIN`

---

## Checkout & Orders

### `POST /checkout/sessions`
- **Auth**: Authenticated (`BUYER` or `ADMIN`)
- **Body**: `{ "itemType": "template" | "bundle", "itemId": "string", "licenseType": "standard" | "extended", "couponCode": "string" }`
- **Behavior**: Server loads authoritative prices from DB, validates coupon, and either:
  - For `$0` free templates: returns `{ "status": "unlocked", "order": { ... }, "licenses": [ ... ] }`.
  - For paid items: creates a hosted Lemon Squeezy / Paddle / Stripe session and returns `{ "status": "pending_payment", "checkoutUrl": "https://..." }`.
- **Webhook (`POST /webhooks/payments`)**: Server verifies cryptographic signature, records order snapshot (`productName`, `totalPaid`, `couponCode`, etc.), increments coupon `usedCount`, and creates `AFL-XXXX-XXXX-XXXX` license(s).

### `GET /admin/orders`
- **Auth**: `ADMIN`
- **Response `200`**: Array of orders preserving historical snapshots.

### `POST /admin/orders/manual-grant`
- **Auth**: `ADMIN`
- **Body**: `{ "email", "templateId", "licenseType", "notes" }`
- **Response `201`**: `{ "order": { ... }, "license": { ... } }`

---

## Licenses & Downloads

### `GET /account/licenses`
- **Auth**: Authenticated (`BUYER` or `ADMIN`)
- **Response `200`**: Licenses owned strictly by the authenticated user's email/account.

### `GET /admin/licenses`
- **Auth**: `ADMIN`
- **Response `200`**: All issued licenses.

### `GET /downloads/:licenseId`
- **Auth**: Authenticated owner or `ADMIN`
- **Response `200`**: `{ "url": "https://short-lived-signed-url", "filename": "template-v1.0.0.zip", "revokeAfter": false }`
- Server verifies license status is `active` and caller owns the license before returning a short-lived signed URL.

---

## Service Leads

### `POST /leads`
- **Auth**: Public (rate-limited, validate inputs)
- **Body**: `{ "name", "email", "company", "serviceTier", "templateSlug", "templateTitle", "budget", "message" }`
- **Response `201`**: Created lead with status `"New"`.

### `GET /admin/leads`
- **Auth**: `ADMIN`

### `PATCH /admin/leads/:id`
- **Auth**: `ADMIN`
- **Body**: `{ "status": "New" | "Contacted" | "In Progress" | "Won" | "Closed" }`

### `DELETE /admin/leads/:id`
- **Auth**: `ADMIN`

---

## Uploads

### `POST /admin/uploads/image`
- **Auth**: `ADMIN`
- **Content-Type**: `multipart/form-data` (`file`)
- **Constraints**: WebP, PNG, or JPG; max 5 MB; re-encode or verify magic bytes server-side.
- **Response `201`**: `{ "id", "url", "name", "mimeType", "size" }`

### `POST /admin/uploads/zip`
- **Auth**: `ADMIN`
- **Content-Type**: `multipart/form-data` (`file`)
- **Constraints**: `.zip` only; max 50 MB; store outside public web root (private bucket).
- **Response `201`**: `{ "id", "url", "name", "mimeType", "size", "uploadedAt" }`
