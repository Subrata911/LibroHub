# LibroHub REST API Documentation

Base URL: `/api/v1`

Authentication uses `HttpOnly` cookies (`accessToken`, `refreshToken`) issued upon login/OTP verification, with `Authorization: Bearer <token>` also accepted for API clients.

## 1. Health & Auth (`/auth`)
- `GET /health` — Service health check
- `GET /auth/providers` — Reports enabled free Gmail OTP / Google Sign-In provider status.
- `POST /auth/google` — Verifies a Google Sign-In ID token (`credential`) via Google OAuth2 `tokeninfo` and issues session cookies.
- `POST /auth/register` — Register customer (`fullName`, `email`, `phone`, `password`, `confirmPassword`) and send free Gmail verification OTP. Locks role to `customer`.
- `POST /auth/login` — Authenticate with `identifier` + `password`. Enforces account lock after 5 failed attempts.
- `POST /auth/login-otp/send` — Send a single-use 6-digit login OTP to a registered, verified Gmail address.
- `POST /auth/login-otp/verify` — Verify the Gmail login OTP and issue `HttpOnly` session cookies.
- `POST /auth/refresh` — Rotate refresh token cookie and issue new access cookie.
- `POST /auth/logout` — Revoke refresh token and clear cookies.
- `GET /auth/me` — Return authenticated user + server-resolved permissions.
- `POST /auth/forgot-password` — Dispatch Gmail reset OTP (`identifier`).
- `POST /auth/reset-password` — Verify Gmail OTP and update password (revokes active refresh tokens).

## 2. OTP Verification (`/otp`)
- `POST /otp/send` — Dispatch single-use 6-digit Gmail OTP (`identifier`, `purpose`) with cooldown and rate limiting.
- `POST /otp/verify` — Verify Gmail OTP (`identifier`, `otp`, `purpose`). Activates customer account when `purpose=register`.

## 3. Books, Previews & Reviews (`/books`)
- `GET /books/home` — Featured, trending, bestselling, newest, special offers, and categories.
- `GET /books/categories` — List all categories.
- `GET /books` — Search & filter (`q`, `category`, `publisher`, `minPrice`, `maxPrice`, `minRating`, `sort`, `page`, `limit`).
- `GET /books/:id` — Full book details, editions (`paperback`, `hardcover`, `ebook`), stock, approved previews, and verified reviews.
- `GET /books/previews/:previewId/file` — Streams only `is_approved = TRUE` preview pages.
- `POST /books/:id/reviews` — Authenticated verified-buyer review submission (`rating` 1–5, `comment`).
- `POST /books` *(Permission: `books:manage`)* — Create book, initial edition, and inventory.
- `POST /books/categories` *(Permission: `books:manage`)* — Create category.
- `POST /books/:id/cover` *(Permission: `books:manage`)* — Upload JPEG/PNG/WEBP cover (magic-byte verified).
- `POST /books/:id/photos` *(Permission: `books:manage`)* — Upload up to 6 additional JPEG/PNG/WEBP book gallery photos (magic-byte verified).
- `DELETE /books/:id/photos/:photoId` *(Permission: `books:manage`)* — Remove a book gallery photo.
- `POST /books/:id/previews` *(Permission: `previews:upload`)* — Upload preview page (`cover`, `toc`, `sample`).
- `PATCH /books/previews/:previewId/approve` *(Role: `admin_developer`)* — Approve uploaded preview page.
- `DELETE /books/:id` *(Permission: `books:manage`)* — Archive book.

## 4. Cart, Wishlist & User Profile (`/cart`, `/wishlist`, `/users`)
- `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:itemId`, `DELETE /cart/items/:itemId`
- `GET /wishlist`, `POST /wishlist/items`, `POST /wishlist/items/:itemId/move-to-cart`, `DELETE /wishlist/items/:itemId`
- `PATCH /users/profile`, `GET /users/addresses`, `POST /users/addresses`, `DELETE /users/addresses/:id`

## 5. Orders, Payments & Shipments (`/orders`, `/payments`, `/shipments`)
- `GET /orders/my` — Customer order history.
- `POST /orders` — Transactional order creation (`addressId`, `paymentMethod`: `card|netbanking|upi|cod`). Locks inventory rows and deducts stock atomically.
- `POST /orders/:id/cancel` — Cancels unfulfilled orders, replenishes stock, marks paid orders `Refunded`.
- `POST /payments/initiate` — Creates Razorpay order (`orderId`, `method`). Requires Razorpay credentials.
- `POST /payments/verify` — Verifies HMAC-SHA256 signature and confirms order payment.
- `GET /shipments/order/:orderId` — Returns tracking ID, courier, delivery status, ETA, and checkpoint events.

## 6. Developer Portal (`/developers`)
- `POST /developers/invitations/accept` — Activate invited developer account using one-time invite token.
- `GET /developers/dashboard` *(Role: `developer` or `admin_developer`)* — Developer code, status, and active permissions.
- `GET /developers/profile`, `PATCH /developers/profile` — View and edit permitted profile fields.
- `GET /developers/tasks` — Assigned developer tasks.

## 7. Admin Developer Portal (`/admin` — Role: `admin_developer` only)
- `GET /admin/overview` — Store metrics and recent audit logs.
- `GET /admin/developers`, `POST /admin/developers`, `POST /admin/developers/invite`
- `PATCH /admin/developers/:userId/status`, `DELETE /admin/developers/:userId`, `PUT /admin/developers/:userId/permissions`, `POST /admin/developers/:userId/promote`
- `POST /admin/transfer-ownership` — Atomic Admin ownership transfer (requires `currentPassword` + `"TRANSFER ADMIN OWNERSHIP"`).
- `GET /admin/customers`, `PATCH /admin/customers/:id/status`
- `GET /admin/orders`, `PATCH /admin/orders/:id/status`
- `GET /admin/reports` — Daily sales, monthly sales, total revenue, best-selling books.
- `GET /admin/audit-logs` — Immutable administrative audit trail.
