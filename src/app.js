import cors from "cors";
import express from "express";
import morgan from "morgan";
import { authRouter } from "./routes/auth.js";
import { clinicRouter } from "./routes/clinic.js";
import { patientsRouter } from "./routes/patients.js";
import { appointmentsRouter } from "./routes/appointments.js";
import { messagesRouter } from "./routes/messages.js";
import { sessionsRouter } from "./routes/sessions.js";
import { imagingRouter } from "./routes/imaging.js";
import { communicationsRouter } from "./routes/communications.js";
import { errorHandler, notFoundHandler } from "./lib/http.js";
import { authOptional, requireAuth } from "./middleware/auth.js";

export function createApp() {
  const app = express();
  const allowedOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }

        if (origin === allowedOrigin || isLocalDevOrigin(origin)) {
          callback(null, true);
          return;
        }

        callback(new Error(`Origin ${origin} is not allowed by CORS.`));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: "25mb" }));
  app.use(morgan("dev"));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "hdb-api",
      timestamp: new Date().toISOString(),
    });
  });

  // Attach auth (optional, for all requests)
  app.use(authOptional);

  // Public routes (no login required)
  app.use("/api/auth", authRouter);

  // Protected routes (require login)
  app.use("/api/clinic", requireAuth, clinicRouter);
  app.use("/api/patients", requireAuth, patientsRouter);
  app.use("/api/appointments", requireAuth, appointmentsRouter);
  app.use("/api/messages", requireAuth, messagesRouter);
  app.use("/api/sessions", requireAuth, sessionsRouter);
  app.use("/api/imaging", requireAuth, imagingRouter);
  app.use("/api/communications", requireAuth, communicationsRouter);

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

function isLocalDevOrigin(origin) {
  return /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
}
