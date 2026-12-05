# SafeCircle Ethiopia

The project contains an Express/TypeScript API and a React/TypeScript web app.

## Start locally

1. Start MongoDB.
2. In `backendtemplet`, configure `.env` using `backendtemplet/.env.example`, then run `npm install` and `npm run dev`.
3. In `frontend`, copy `.env.example` to `.env.local`, then run `npm install` and `npm run dev`.
4. Open the Vite URL shown in the terminal. The frontend defaults to `http://localhost:3000/api/v1` for the API.

The Admin bootstrap endpoint is provisioning-only; do not place its token in frontend environment variables or browser code.

## Deploy with Render

This repository includes a Render Blueprint at [`render.yaml`](./render.yaml) for the Vite static frontend and Express API. It sets the API health check, SPA rewrite, generated JWT/bootstrap secrets, and the frontend/API URLs. Render prompts for `MONGO_URI`; provide a MongoDB Atlas connection string and allow the Render service to connect from Atlas Network Access. The API is configured in Frankfurt; the static frontend is served through Render's global CDN.

To deploy, push this repository to GitHub, then in Render choose **New → Blueprint**, connect the repository, and apply `render.yaml`. The frontend URL is `https://safecircle-web.onrender.com`; the API health check is `https://safecircle-api.onrender.com/health`. If Render assigns different service subdomains, update `CORS_ORIGIN` on the API and `VITE_API_BASE_URL` on the static site, then redeploy the frontend. Set `OPENAI_API_KEY` on the API service if HerVoice should return AI-generated replies.

The Blueprint uses Render's free API instance; free web services can spin down when idle and the first request after inactivity can take longer. Use a paid web-service plan for always-on production traffic. The database remains MongoDB Atlas; the Blueprint does not create or migrate a database.
