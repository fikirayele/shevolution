import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { authRouter } from "./routes/auth.js";
import { resourceRouter } from "./routes/resources.js";
import { platformRouter } from "./routes/platform.js";
import { publicRouter } from "./routes/public.js";
import { aiRouter } from "./routes/ai.js";
import { errorHandler } from "./utils/http.js";

export const app = express();
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes("*") ||
        allowedOrigins.includes(origin)
      )
        return callback(null, true);
      return callback(new Error("Origin is not allowed by CORS"));
    },
  }),
);
app.use(express.json({ limit: "32kb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
app.get("/health", (_req, res) =>
  res.json({ status: "ok", service: "safecircle-api" }),
);

const api = express.Router();
api.use(
  "/auth/login",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
api.use(
  "/auth/register",
  rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
api.use(
  "/auth/bootstrap-admin",
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false }),
);
api.use(
  "/ai/chat",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
api.use("/auth", authRouter);
api.use(publicRouter);
api.use(aiRouter);
api.use(resourceRouter);
api.use(platformRouter);
app.use("/api/v1", api);
app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
app.use(errorHandler);
