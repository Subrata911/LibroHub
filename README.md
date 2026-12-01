# LibroHub — Online Book Shop Management System

A full-stack e-commerce bookstore and role-governed Developer/Admin Management System built with **React.js (Vite)**, **Node.js + Express.js**, and **MySQL 8.0**.

## Key Features
- **Three Separate Interfaces**:
  - **Customer Interface**: Registration with Gmail or WhatsApp OTP, catalog search/filtering, Paperback/Hardcover/E-Book editions, publisher-approved book page previewer, cart, wishlist, checkout (UPI/Cards/NetBanking via Razorpay + COD), shipment tracking, cancellations, and verified-buyer reviews.
  - **Normal Developer Interface**: Individual developer profile, assigned permissions & tasks, permitted catalog tools, and full personal shopping experience.
  - **Admin Developer Interface**: Protected bootstrap (1–2 trusted admins), developer invitations & CRUD, permission assignment, developer promotion, atomic Admin ownership transfer (with re-authentication + audit trail), book/preview/order/customer management, and sales reports.

## Project Folder Structure
```text
├── client/                 # React.js (Vite) frontend
├── server/                 # Node.js + Express.js REST API
│   ├── scripts/            # migrate.js, seed.js, bootstrapAdmin.js
│   ├── src/                # config, middleware, modules, utils
│   └── tests/              # Automated unit & API integration tests
├── database/
│   ├── migrations/         # MySQL 8.0 DDL & RBAC seed migrations
│   └── seeds/              # Development-only sample book catalog
├── docs/                   # api.md & architecture.md
├── docker-compose.yml      # Local MySQL 8.0 container
└── .env.example            # Environment variable template
```

## Local Setup Instructions

### 1. Prerequisites
- Node.js 20+ (verified on `v24.11.1`)
- MySQL 8.0 (via Docker `docker compose up -d mysql` or Homebrew `brew install mysql`)

### 2. Configure Environment
```bash
cp .env.example .env
```
Update `.env` with your MySQL credentials, strong JWT secrets, `BOOTSTRAP_ADMIN_EMAILS`, and `BOOTSTRAP_ADMIN_SECRET`.

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Run Database Migrations, Sample Seed & Admin Bootstrap
```bash
npm --prefix server run migrate
npm --prefix server run seed
node server/scripts/bootstrapAdmin.js admin1@example.com "Primary Admin" "+919876543210" "StrongAdminPass1!" "your_bootstrap_secret"
```

### 5. Run Backend & Frontend
```bash
npm run dev          # Starts both backend (:5050) and frontend (:5173) and opens browser
# Or run separately:
npm run dev:server   # Starts API on http://localhost:5050
npm run dev:client   # Starts React app on http://localhost:5173
```

## External Provider Credentials Required for Live Services
- **Gmail / Email OTP**: Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. (For local development without SMTP, you may set `DEV_OTP_CONSOLE=true` in `.env` so OTPs print only to your local server terminal.)
- **WhatsApp OTP**: Set `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_TOKEN`, `WHATSAPP_OTP_TEMPLATE_NAME` from your Meta WhatsApp Business Cloud API app.
- **Razorpay Payments**: Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. (Cash on Delivery works out of the box.)

## Testing
```bash
npm test --prefix server    # Runs unit + API RBAC/OTP/Admin-transfer tests
npm run build:client        # Verifies production frontend bundle
```

## Deployment Checklist
1. Provision managed MySQL 8.0 and run `npm --prefix server run migrate`.
2. Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `DEV_OTP_CONSOLE=false`, strong 64-char JWT secrets, and live SMTP / WhatsApp / Razorpay credentials.
3. Build `client/` (`npm run build:client`) and serve `client/dist/` behind Nginx/Cloudflare/Vercel, proxying `/api` and `/uploads/covers` to the Express API server (`npm --prefix server start`).
4. Run `bootstrapAdmin.js` once over a secure shell to initialize the 1–2 Admin Developer accounts.
