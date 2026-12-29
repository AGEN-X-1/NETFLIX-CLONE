# StreamFlix — Full-Stack Netflix-Inspired Streaming Platform

A production-grade, independently deployable streaming platform built with **Next.js (App Router + TypeScript + Tailwind CSS)**, **Python FastAPI**, **PostgreSQL**, **Redis**, **Alembic**, **HLS Adaptive Streaming (`hls.js`)**, and **Razorpay** payment verification.

---

## Key Features

- **Dark Cinematic UI**: Responsive Netflix-inspired interface (`#0a0a0a` / `#141414` / `#E50914`), hero banners, horizontal carousels, Top 10 badges, and loading skeletons.
- **Authentication & Security**:
  - Registration, login, email verification, forgot/reset password, and logout.
  - Short-lived JWT access tokens + HTTP-only cookie refresh token rotation with reuse detection.
  - Password hashing (`bcrypt`), rate limiting (`slowapi`), CORS, and role-based access control (`user` / `admin`).
- **Multi-Profile Support**: Up to 5 profiles per account, custom avatars, Kids profile mode with automatic maturity rating filtering, and isolated watch history/watchlists.
- **Adaptive HLS Video Player (`hls.js`)**:
  - Real `.m3u8` adaptive bitrate streaming with quality selection, playback speed (`0.5x–2x`), WebVTT subtitle tracks, volume, fullscreen, **Skip Intro**, **Next Episode**, and automatic **Resume Playback** synced to the database every 5 seconds.
- **Discovery & Personalization**:
  - Dynamic homepage rails (*Continue Watching*, *Trending Now*, *Recommended For You*, *Top 10*, *Popular Movies*, *Binge-Worthy Series*, genre rails, *Recently Added*).
  - Debounced search across titles, cast, and directors, plus genre/format/sort filters and per-profile search history.
  - Content-based recommendation engine driven by watch history, genres, ratings, and popularity.
- **Subscriptions & Payments (Razorpay)**:
  - Basic (₹199, 1 device, 480p), Standard (₹499, 2 devices, 1080p), and Premium (₹649, 4 devices, 4K HDR).
  - Backend order creation, HMAC-SHA256 payment signature verification, webhook signature verification, cancellation, and payment history.
  - Includes a clearly marked **Razorpay Test/Dev Mode** when live Razorpay keys are not set.
- **Protected Admin Dashboard**:
  - Platform analytics (users, active subscriptions, revenue, catalog count), movie CRUD, genre management, user enable/disable, and payment records.

---

## Project Structure

```text
/NETFLIX-CLONE
  /frontend
    /app          # Next.js App Router pages (Landing, Auth, Profiles, Browse, Title, Watch, Search, My List, Billing, Admin)
    /components   # Navbar, MediaCard, ContentRow, VideoPlayer (HLS), SkeletonRow
    /hooks        # Auth & Profile context
    /lib          # Typed API client with automatic JWT refresh rotation
    /types        # TypeScript domain interfaces
  /backend
    /app
      /api        # FastAPI routers (auth, profiles, catalog, stream, watchlist, subscriptions, admin)
      /core       # Config, SQLAlchemy engine, JWT/HMAC security, Redis cache
      /middleware # Auth, Profile, and Admin RBAC dependencies
      /models     # 20+ relational SQLAlchemy models
      /schemas    # Pydantic v2 request/response schemas
      /services   # Seed service, TMDB client, Recommendation engine
    /migrations   # Alembic environment & initial schema migration
    /tests        # Pytest API & integration test suite
  /docs           # API reference & deployment guide
  docker-compose.yml
  .env.example
```

---

## Quick Start (Docker Compose — Recommended)

1. Copy `.env.example` to `.env` and customize secrets as needed:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL, Redis, FastAPI Backend, and Next.js Frontend:
   ```bash
   docker compose up --build -d
   ```
3. Open:
   - **Frontend**: http://localhost:3000
   - **Backend API Docs (Swagger)**: http://localhost:8000/docs

---

## Local Development Setup (Without Docker)

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```

---

## Demo Accounts (Seeded Automatically)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Viewer** | `demo@streamflix.io` | `Demo@1234` |
| **Admin** | `admin@streamflix.io` | `Admin@1234` |

---

## Running Tests

### Backend Tests
```bash
cd backend
python -m pytest -v
```

### Frontend Production Build Check
```bash
cd frontend
npm run build
```

---

## External Integrations

- **TMDB API**: Set `TMDB_API_KEY` in `.env` to enrich metadata via `app/services/tmdb_service.py`.
- **Mux / Cloud Storage**: Set `MUX_TOKEN_ID` and `MUX_TOKEN_SECRET` for managed HLS video hosting, or upload/link `.m3u8` streams in the Admin Dashboard.
- **Razorpay**: Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `RAZORPAY_DEV_MODE=false` for live/sandbox Razorpay checkout.
