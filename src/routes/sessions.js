import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler } from "../lib/http.js";
import { canManageSessions } from "../middleware/auth.js";

const eventSchema = z.object({
  label: z.string().min(1),
  time: z.string().min(1),
});

const sessionSchema = z.object({
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  chair: z.string().min(1),
  startedAt: z.string().min(1),
  endedAt: z.string().nullable().optional(),
  sessionDate: z.string().nullable().optional(),
  clinicianName: z.string().nullable().optional(),
  recordId: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  events: z.array(eventSchema).default([]),
});

export const sessionsRouter = Router();

sessionsRouter.get(
  "/active",
  canManageSessions,
  asyncHandler(async (_req, res) => {
    const session = await prisma.session.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
      include: { events: { orderBy: { createdAt: "desc" } } },
    });

    res.json({ data: session });
  }),
);

sessionsRouter.put(
  "/active",
  canManageSessions,
  asyncHandler(async (req, res) => {
    const hasPayload =
      req.body &&
      typeof req.body === "object" &&
      !Array.isArray(req.body) &&
      Object.keys(req.body).length > 0;
    const payload = hasPayload ? sessionSchema.parse(req.body) : null;

    await prisma.session.updateMany({
      where: { isActive: true },
      data: {
        isActive: false,
        endedAt: new Date().toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }),
      },
    });

    if (!payload) {
      return res.json({ data: null });
    }

    const session = await prisma.session.create({
      data: {
        patientId: payload.patientId,
        patientName: payload.patientName,
        chair: payload.chair,
        startedAt: payload.startedAt,
        endedAt: payload.endedAt ?? null,
        sessionDate: payload.sessionDate ?? null,
        clinicianName: payload.clinicianName ?? null,
        recordId: payload.recordId ?? null,
        isActive: payload.isActive,
        events: {
          create: payload.events.map((event) => ({
            label: event.label,
            time: event.time,
          })),
        },
      },
      include: {
        events: { orderBy: { createdAt: "desc" } },
      },
    });

    res.json({ data: session });
  }),
);
