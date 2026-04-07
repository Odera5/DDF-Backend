import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler } from "../lib/http.js";

export const clinicRouter = Router();

clinicRouter.get(
  "/snapshot",
  asyncHandler(async (_req, res) => {
    const [patients, appointments, messages, activeSession] = await Promise.all(
      [
        // Fetch patients with limited nested data
        prisma.patient.findMany({
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            key: true,
            name: true,
            initials: true,
            gender: true,
            age: true,
            patientId: true,
            chair: true,
            time: true,
            phone: true,
            email: true,
            location: true,
            flags: true,
            reminders: true,
            status: true,
            estimate: true,
            insuranceCover: true,
            color: true,
            visits: true,
            plan: true,
            billingSummary: true,
            billingRows: true,
            chartDetails: true,
            labFiles: true,
            clinicalRecords: true,
            imagingStudies: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                clinicalRecordId: true,
                title: true,
                description: true,
                modality: true,
                mimeType: true,
                studyDate: true,
                previewImageUrl: true,
                sourceType: true,
                createdAt: true,
              },
            },
            createdAt: true,
            appointments: {
              take: 3,
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                type: true,
                procedure: true,
                status: true,
                time: true,
              },
            },
            messages: {
              take: 5,
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                from: true,
                text: true,
                time: true,
                highlight: true,
              },
            },
            sessions: {
              take: 3,
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                isActive: true,
                startedAt: true,
                endedAt: true,
              },
            },
            notes: {
              take: 3,
              orderBy: { createdAt: "desc" },
              select: { id: true, title: true, body: true, dateLabel: true },
            },
          },
        }),

        // Appointments with correct fields
        prisma.appointment.findMany({
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            patientId: true,
            patientName: true,
            chair: true,
            type: true,
            procedure: true,
            time: true,
            dateLabel: true,
            height: true,
            status: true,
            createdAt: true,
          },
        }),

        // Messages with correct fields
        prisma.message.findMany({
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            patientId: true,
            from: true,
            text: true,
            time: true,
            highlight: true,
            createdAt: true,
          },
        }),

        // Active session with correct fields
        prisma.session.findFirst({
          where: { isActive: true },
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            patientId: true,
            patientName: true,
            chair: true,
            startedAt: true,
            endedAt: true,
            sessionDate: true,
            clinicianName: true,
            recordId: true,
            isActive: true,
            createdAt: true,
            events: {
              take: 5,
              orderBy: { createdAt: "desc" },
              select: { id: true, label: true, time: true, createdAt: true },
            },
          },
        }),
      ],
    );

    res.json({
      data: {
        patients,
        appointments,
        messages,
        activeSession,
      },
    });
  }),
);
