import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, createHttpError } from "../lib/http.js";
import { requireAnyRole } from "../middleware/auth.js";
import { USER_ROLES } from "../lib/auth.js";

const canManageImaging = requireAnyRole(USER_ROLES.ADMIN, USER_ROLES.DENTIST);

const uploadImagingSchema = z.object({
  patientId: z.string().min(1),
  clinicalRecordId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  modality: z.string().min(1).default("XRAY"),
  mimeType: z.string().min(1),
  studyDate: z.string().min(1),
  previewImageUrl: z.string().min(1),
});

export const imagingRouter = Router();

imagingRouter.get(
  "/patients/:patientId/studies",
  canManageImaging,
  asyncHandler(async (req, res) => {
    const studies = await prisma.imagingStudy.findMany({
      where: { patientId: req.params.patientId },
      orderBy: { createdAt: "desc" },
    });

    res.json({ data: studies });
  }),
);

imagingRouter.get(
  "/studies/:studyId",
  canManageImaging,
  asyncHandler(async (req, res) => {
    const study = await prisma.imagingStudy.findUnique({
      where: { id: req.params.studyId },
    });

    if (!study) {
      throw createHttpError(404, "Requested imaging study was not found.");
    }

    res.json({ data: study });
  }),
);

imagingRouter.post(
  "/upload",
  canManageImaging,
  asyncHandler(async (req, res) => {
    const payload = uploadImagingSchema.parse(req.body);

    const patient = await prisma.patient.findUnique({
      where: { id: payload.patientId },
      select: {
        id: true,
        clinicalRecords: true,
      },
    });

    if (!patient) {
      throw createHttpError(404, "Patient not found.");
    }

    const currentRecords = Array.isArray(patient.clinicalRecords) ? patient.clinicalRecords : [];
    const recordIndex = currentRecords.findIndex((record) => record?.id === payload.clinicalRecordId);

    if (recordIndex < 0) {
      throw createHttpError(404, "Clinical visit record not found.");
    }

    const study = await prisma.imagingStudy.create({
      data: {
        patientId: payload.patientId,
        clinicalRecordId: payload.clinicalRecordId,
        title: payload.title.trim(),
        description: payload.description?.trim() || null,
        modality: payload.modality.trim(),
        mimeType: payload.mimeType.trim(),
        studyDate: payload.studyDate.trim(),
        previewImageUrl: payload.previewImageUrl,
        sourceType: "UPLOAD",
      },
    });

    const nextRecords = [...currentRecords];
    const targetRecord = nextRecords[recordIndex] ?? {};
    const currentImages = Array.isArray(targetRecord.images) ? targetRecord.images : [];

    nextRecords[recordIndex] = {
      ...targetRecord,
      images: [
        {
          id: study.id,
          title: study.title,
          description: study.description,
          modality: study.modality,
          mimeType: study.mimeType,
          studyDate: study.studyDate,
          previewImageUrl: study.previewImageUrl,
          createdAt: study.createdAt.toISOString(),
        },
        ...currentImages,
      ],
    };

    await prisma.patient.update({
      where: { id: payload.patientId },
      data: {
        clinicalRecords: nextRecords,
      },
    });

    res.status(201).json({ data: study });
  }),
);
