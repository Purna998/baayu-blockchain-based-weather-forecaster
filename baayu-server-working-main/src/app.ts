
import express, { Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import v1Router from "./routers/v1/index.routes";
import { appErrorHandler } from "./middlewares/error.middleware";

const app = express();

// ---------------------------------------------------------------------------
// Security headers
// ---------------------------------------------------------------------------
app.use(helmet());

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------
const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:5176",
].filter(Boolean) as string[];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server requests and tools without an Origin header.
      if (!origin) {
        return callback(null, true);
      }

      // Allow explicitly trusted origins.
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Allow baayu.xyz and all its HTTPS subdomains.
      const isBaayuDomain =
        /^https:\/\/([a-z0-9-]+\.)*baayu\.xyz$/i.test(origin);

      if (isBaayuDomain) {
        return callback(null, true);
      }

      // Allow Vercel preview deployments.
      const isVercel =
        /^https:\/\/[a-zA-Z0-9-]+\.vercel\.app$/.test(origin);

      if (isVercel) {
        return callback(null, true);
      }

      console.warn(`[CORS] Blocked origin: ${origin}`);
      return callback(null, false);
    },

    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
  })
);

// ---------------------------------------------------------------------------
// Request parsing
// ---------------------------------------------------------------------------
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------
app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "API is healthy",
    timestamp: new Date().toISOString(),
  });
});

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------
app.use("/api/v1", v1Router);

// ---------------------------------------------------------------------------
// 404 — catch-all for unmatched routes
// ---------------------------------------------------------------------------
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: "Route not found",
  });
});

// ---------------------------------------------------------------------------
// Global error handler
// Must be last.
// ---------------------------------------------------------------------------
app.use(appErrorHandler);

export default app;
