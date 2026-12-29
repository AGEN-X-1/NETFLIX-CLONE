# StreamFlix — API Documentation & Deployment Guide

## 1. REST API Endpoints (`/api/v1`)

Interactive OpenAPI / Swagger documentation is served automatically at `/docs` and ReDoc at `/redoc` when the backend is running.

### Authentication (`/api/v1/auth`)
- `POST /register` — Create user + default profile, issue JWT access token & HTTP-only `refresh_token` cookie.
- `POST /login` — Authenticate user and issue tokens.
- `POST /refresh` — Rotate HTTP-only refresh token and return a new access token.
- `POST /logout` — Revoke refresh token and clear cookie.
- `POST /verify-email` — Verify email with verification token.
- `POST /forgot-password` / `POST /reset-password` — Token-based password reset.
- `GET /me` — Get current authenticated user.

### Profiles (`/api/v1/profiles`)
- `GET /` — List profiles (max 5 per user).
- `POST /` — Create profile (supports `is_kids` maturity filtering).
- `PATCH /{profile_id}` — Update profile name, avatar, or kids mode.
- `DELETE /{profile_id}` — Delete profile (at least 1 must remain).

### Catalog & Search (`/api/v1/catalog`)
- `GET /landing` — Public landing catalog (cached in Redis).
- `GET /home` — Profile-aware dynamic homepage rails (Continue Watching, Trending, Recommended, Top 10, Genres, Recently Added).
- `GET /movies/{id}` & `GET /shows/{id}` — Full metadata, cast, director, subtitles, seasons/episodes, and similar titles.
- `GET /genres` — List all genres.
- `GET /search` — Search by title/actor/director with `genre`, `media_type`, and `sort` filters; records per-profile search history.
- `GET /search/history` — Recent search terms for active profile.

### Streaming & Progress (`/api/v1/stream`)
- `GET /play/{media_type}/{content_id}` — Returns HMAC-signed HLS `.m3u8` URL, resume position, intro timestamps, subtitles, and next episode ID.
- `POST /progress` — Sync playback position & update watch history.
- `DELETE /progress/{media_type}/{content_id}` — Remove item from Continue Watching.

### Watchlist & Ratings (`/api/v1/watchlist`)
- `GET /`, `POST /`, `DELETE /{media_type}/{content_id}` — Profile-scoped My List.
- `POST /rate` — Submit 1–5 star rating (feeds recommendation engine).
- `POST /review` — Submit user review.

### Subscriptions & Razorpay (`/api/v1/subscriptions`)
- `GET /plans` — List active Basic, Standard, and Premium plans.
- `GET /current` — Current active subscription.
- `POST /checkout` — Create Razorpay order (or dev-mode HMAC test order).
- `POST /verify` — Verify HMAC-SHA256 payment signature on backend and activate subscription.
- `POST /cancel` — Cancel active subscription.
- `POST /webhook` — Razorpay webhook handler with `X-Razorpay-Signature` verification.
- `GET /payments` — User payment history.

### Admin Dashboard (`/api/v1/admin` — requires `role == "admin"`)
- `GET /analytics` — Users, active subscriptions, revenue, and catalog metrics.
- `GET /movies`, `POST /movies`, `PATCH /movies/{id}`, `DELETE /movies/{id}` — Movie catalog CRUD.
- `POST /genres`, `POST /subtitles`, `POST /upload` — Manage genres, subtitles, and media uploads.
- `GET /users`, `PATCH /users/{id}/toggle` — User management.
- `GET /payments` — Platform-wide payment records.

---

## 2. Production Deployment

### Frontend (Vercel)
1. Import `/frontend` as the root directory in Vercel.
2. Set environment variables:
   - `NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1`
   - `NEXT_PUBLIC_APP_NAME=StreamFlix`
3. Deploy with `npm run build`.

### Backend (Render / Railway / AWS ECS)
1. Point service to `/backend` using `backend/Dockerfile`.
2. Provision managed **PostgreSQL 16** and **Redis 7**.
3. Set environment variables from `.env.example`:
   - `APP_ENV=production`
   - `COOKIE_SECURE=true`
   - `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, `MEDIA_SIGNING_SECRET`
   - `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_DEV_MODE=false`
4. Container startup automatically runs `alembic upgrade head` before starting `uvicorn`.
