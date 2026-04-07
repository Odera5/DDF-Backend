import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler } from "../lib/http.js";
import { canDeletePatients, canManageNotes, canManagePatients } from "../middleware/auth.js";

const patientSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  initials: z.string().min(1),
  gender: z.string().default(""),
  age: z.string().default(""),
  patientId: z.string().min(1),
  chair: z.string().default("Chair 1"),
  time: z.string().default(""),
  phone: z.string().min(1),
  email: z.string().email(),
  location: z.string().default(""),
  flags: z.array(z.string()).default([]),
  reminders: z.array(z.string()).default([]),
  status: z.string().default("New"),
  estimate: z.string().default("N0"),
  insuranceCover: z.string().default("N0"),
  color: z.record(z.string(), z.string()).nullable().optional(),
  visits: z.array(z.any()).nullable().optional(),
  plan: z.array(z.any()).nullable().optional(),
  billingSummary: z.array(z.any()).nullable().optional(),
  billingRows: z.array(z.any()).nullable().optional(),
  chartDetails: z.record(z.string(), z.any()).nullable().optional(),
  labFiles: z.array(z.any()).nullable().optional(),
  clinicalRecords: z.array(z.any()).nullable().optional(),
});

const clinicalNoteSchema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  dateLabel: z.string().min(1),
  tone: z.string().min(1),
  textColor: z.string().min(1),
});

export const patientsRouter = Router();

patientsRouter.get(
  "/",
  canManagePatients,
  asyncHandler(async (_req, res) => {
    const patients = await prisma.patient.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        appointments: true,
        imagingStudies: {
          orderBy: { createdAt: "desc" },
        },
        notes: true,
        sessions: {
          include: { events: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    res.json({ data: patients });
  }),
);

patientsRouter.post(
  "/",
  canManagePatients,
  asyncHandler(async (req, res) => {
    const payload = patientSchema.parse(req.body);
    const patient = await prisma.patient.create({
      data: payload,
    });

    res.status(201).json({ data: patient });
  }),
);

patientsRouter.put(
  "/:id",
  canManagePatients,
  asyncHandler(async (req, res) => {
    const payload = patientSchema.partial().parse(req.body);
    const patient = await prisma.patient.update({
      where: { id: req.params.id },
      data: payload,
    });

    res.json({ data: patient });
  }),
);

patientsRouter.delete(
  "/:id",
  canDeletePatients,
  asyncHandler(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });

    if (!patient) {
      res.status(404).json({ error: "Requested patient record was not found." });
      return;
    }

    await prisma.patient.delete({
      where: { id: req.params.id },
    });

    res.status(204).send();
  }),
);

patientsRouter.post(
  "/:id/notes",
  canManageNotes,
  asyncHandler(async (req, res) => {
    const payload = clinicalNoteSchema.parse(req.body);
    const note = await prisma.clinicalNote.create({
      data: {
        patientId: req.params.id,
        ...payload,
      },
    });

    res.status(201).json({ data: note });
  }),
);

patientsRouter.delete(
  "/:patientId/notes/:noteId",
  canManageNotes,
  asyncHandler(async (req, res) => {
    const note = await prisma.clinicalNote.findFirst({
      where: {
        id: req.params.noteId,
        patientId: req.params.patientId,
      },
    });

    if (!note) {
      res.status(404).json({ error: "Requested record was not found." });
      return;
    }

    await prisma.clinicalNote.delete({
      where: {
        id: req.params.noteId,
      },
    });

    res.status(204).send();
  }),
);
