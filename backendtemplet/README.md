# SafeCircle Ethiopia API

Express 5 + TypeScript + MongoDB/Mongoose API for the SafeCircle MVP. The base path is `/api/v1`.

## Run locally

1. Install Node.js 20 or later and MongoDB.
2. Copy `.env.example` to `.env`, set a random `JWT_SECRET` of at least 32 characters, and configure `MONGO_URI` and `CORS_ORIGIN`.
3. Run `npm install`, `npm run dev`.
4. The health check is `GET /health`.

The initial Admin account can only be created once, through `POST /api/v1/auth/bootstrap-admin`. Configure `ADMIN_BOOTSTRAP_TOKEN`; submit it with the Admin's name, email, password, and a Base32 TOTP secret plus its current six-digit code. Admin login requires a TOTP code. Do not expose bootstrap credentials in a public client.

## Implemented MVP areas

- Registration/login/logout with bcrypt password hashes, short-lived JWTs, token-version logout invalidation, role checks, and Admin TOTP.
- Exactly three account roles: `Admin`, `User`, and `ProtectedCenter`. New Protected Centers are pending until Admin review.
- Admin-authored published stories, courses, scenarios, and approved knowledge resources.
- User-owned lesson, quiz, and scenario progress; HerCoins are server-awarded for eligible activities and duplicate awards are blocked by a unique database index.
- Campaign participation; verified support directory search; Protected Center profile/service submissions; Coffee Talk event approval, joining, and minimal aggregate feedback.
- Admin review actions and an audit log.
- EarlyShield topic index and a safe HerVoice unavailable response until an approved AI/RAG provider is configured.

## Demo content

After creating an active account, run `npm run seed:demo` to add sample courses (including an official UNFPA Ethiopia video lesson), stories, a scenario, EarlyShield topics, Coffee Talk text events, upcoming demo campaigns, three source-linked historical campaigns from 2024–2025, and one clearly labeled fictional support listing. The command is idempotent. Demo resources, events, and upcoming campaigns are labeled as demo content; historical campaigns link to their sources. The support listing is not a real provider and must not be used for assistance or emergencies.

HerVoice uses the OpenAI Responses API with approved, published SafeCircle resources as its retrieval context. Set `OPENAI_API_KEY` in `.env` to enable replies; optionally set `OPENAI_MODEL` (defaults to `gpt-5.4-mini`). Without a key the endpoint returns a clear 503 configuration message. Chat is sent with `store: false` and is not persisted by SafeCircle.

HerCoins have no cash value. The API does not accept survivor stories, abuse reports, or support disclosures, and does not implement case files, individual risk scoring, referrals, or automated contact. Coffee Talk video is represented as event metadata only; no session recording or video integration is included.

## Route overview

- `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/bootstrap-admin`; `GET /auth/me`
- `GET /stories`, `/courses`, `/scenarios`, `/knowledge`; `GET /resources/:resourceId`
- `POST /lessons/:lessonId/complete`, `/quizzes/:quizId/submit`, `/scenarios/:scenarioId/attempts`
- `GET /users/me/progress`, `/users/me/hercoins`; `PATCH /users/me`
- `GET /campaigns`, `POST /campaigns/:campaignId/join`
- `GET /services`, `GET /services/:serviceId`
- `/protected-centers/me` and its `/services` child; `/coffee-talk/events` and event join/feedback routes
- `/admin/dashboard`, `/admin/protected-centers`, `/admin/review/:type/:id`, `/admin/audit-log`, `/admin/resources/:kind`
- `POST /ai/chat`, `GET /earlyshield/topics`

The API is an initial backend slice, not a production deployment. Connect a reviewed AI provider/RAG pipeline and finish safeguarding, privacy, content moderation, operational, accessibility, and local legal review before launch.
