import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler } from "../lib/http.js";
import { canManageAppointments } from "../middleware/auth.js";

const appointmentSchema = z.object({
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  chair: z.string().min(1),
  type: z.string().min(1),
  procedure: z.string().min(1),
  time: z.string().min(1),
  dateLabel: z.string().min(1),
  height: z.number().int().positive().default(56),
  status: z.string().min(1),
});

export const appointmentsRouter = Router();

appointmentsRouter.get(
  "/",
  canManageAppointments,
  asyncHandler(async (_req, res) => {
    const appointments = await prisma.appointment.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.json({ data: appointments });
  }),
);

appointmentsRouter.post(
  "/",
  canManageAppointments,
  asyncHandler(async (req, res) => {
    const payload = appointmentSchema.parse(req.body);
    const appointment = await prisma.appointment.create({
      data: payload,
    });

    res.status(201).json({ data: appointment });
  }),
);

appointmentsRouter.put(
  "/:id",
  canManageAppointments,
  asyncHandler(async (req, res) => {
    const payload = appointmentSchema.partial().parse(req.body);
    const appointment = await prisma.appointment.update({
      where: { id: req.params.id },
      data: payload,
    });

    res.json({ data: appointment });
  }),
);

appointmentsRouter.delete(
  "/:id",
  canManageAppointments,
  asyncHandler(async (req, res) => {
    await prisma.appointment.delete({
      where: { id: req.params.id },
    });

    res.status(204).send();
  }),
);
