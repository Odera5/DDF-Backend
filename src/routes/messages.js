import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler } from "../lib/http.js";
import { canManageMessages } from "../middleware/auth.js";

const messageSchema = z.object({
  patientId: z.string().optional(),
  from: z.string().min(1),
  text: z.string().min(1),
  time: z.string().min(1),
  highlight: z.boolean().default(false),
});

export const messagesRouter = Router();

messagesRouter.get(
  "/",
  canManageMessages,
  asyncHandler(async (_req, res) => {
    const messages = await prisma.message.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.json({ data: messages });
  }),
);

messagesRouter.post(
  "/",
  canManageMessages,
  asyncHandler(async (req, res) => {
    const payload = messageSchema.parse(req.body);
    const message = await prisma.message.create({
      data: payload,
    });

    res.status(201).json({ data: message });
  }),
);
