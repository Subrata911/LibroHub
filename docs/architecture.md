# LibroHub System & Security Architecture

## 1. Three-Interface Role Hierarchy
1. **Admin Developer (`admin_developer`)**: Full governance over developers, permissions, role promotion, atomic ownership transfer, book catalog, previews, orders, customers, and sales/audit reports. Initial 1–2 accounts are created strictly via `server/scripts/bootstrapAdmin.js` gated by `BOOTSTRAP_ADMIN_EMAILS` and `BOOTSTRAP_ADMIN_SECRET`.
2. **Normal Developer (`developer`)**: Individual developer code and profile, regular customer shopping capabilities, assigned tasks, and only the backend permissions explicitly granted by an Admin Developer (e.g., `books:manage`, `previews:upload`). Cannot deactivate, remove, or modify Admin accounts.
3. **Customer (`customer`)**: OTP-verified registration, catalog discovery, approved book previews, cart, wishlist, checkout, shipment tracking, order cancellation, and verified-buyer reviews.

## 2. Database & Transactional Boundaries (MySQL 8.0)
- `database/migrations/001_initial_schema.sql` normalizes `D1`–`D8` from the SRS into 26 InnoDB tables with foreign keys, unique keys, `CHECK` constraints, and full-text/composite indexes.
- Critical mutations execute inside `withTransaction()`:
  - **Order Placement**: `SELECT ... FOR UPDATE` locks `inventory` rows before decrementing stock and clearing cart items.
  - **Order Cancellation**: Atomically restores stock and updates payment/order state.
  - **Admin Ownership Transfer**: Verifies Admin password + confirmation phrase, promotes target active developer, demotes current admin, asserts `COUNT(active admins) >= 1`, revokes refresh tokens for both users, and appends to `admin_audit_logs`.

## 3. Security Controls
- Passwords hashed with `bcryptjs` (cost 12).
- OTPs hashed with SHA-256 (`userId:purpose:otp`), verified in constant time, single-use, time-bounded, attempt-capped, and cooldown-protected.
- `HttpOnly`, `SameSite=Lax` JWT cookies with DB-backed refresh token rotation + `csrfOriginCheck` for mutating browser requests.
- `helmet`, `cors`, route-specific `express-rate-limit`, Zod payload validation, and magic-byte file signature checks (`verifyFileMagicBytes`).
- Preview files are stored outside public static directories and streamed exclusively when `is_approved = TRUE`.
