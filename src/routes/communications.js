import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { appendCommunicationLog, readCommunicationLog, updateCommunicationLog } from "../lib/communications-store.js";
import { sendOutboundCommunication } from "../lib/communications.js";
import { asyncHandler, createHttpError } from "../lib/http.js";
import { canManageMessages } from "../middleware/auth.js";

const sendSchema = z.object({
  patientId: z.string().optional(),
  channel: z.enum(["email", "sms", "whatsapp"]),
  recipient: z.string().optional(),
  recipientName: z.string().optional(),
  subject: z.string().optional(),
  content: z.string().min(1),
  providerConfig: z.object({
    emailProvider: z.string().optional(),
    senderEmail: z.string().optional(),
    smsProvider: z.string().optional(),
    smsSenderId: z.string().optional(),
    whatsappProvider: z.string().optional(),
    whatsappPhoneNumberId: z.string().optional(),
  }).optional(),
});

const reminderSchema = z.object({
  channel: z.enum(["email", "sms", "whatsapp"]),
  providerConfig: z.object({
    emailProvider: z.string().optional(),
    senderEmail: z.string().optional(),
    smsProvider: z.string().optional(),
    smsSenderId: z.string().optional(),
    whatsappProvider: z.string().optional(),
    whatsappPhoneNumberId: z.string().optional(),
  }).optional(),
  appointments: z.array(z.object({
    patientId: z.string(),
    patientName: z.string().optional(),
    dateLabel: z.string().optional(),
    time: z.string().optional(),
  })).default([]),
});

export const communicationsRouter = Router();

communicationsRouter.get(
  "/",
  canManageMessages,
  asyncHandler(async (_req, res) => {
    const entries = await readCommunicationLog();
    res.json({ data: entries });
  }),
);

communicationsRouter.post(
  "/send",
  canManageMessages,
  asyncHandler(async (req, res) => {
    const payload = sendSchema.parse(req.body);
    const patient = payload.patientId
      ? await prisma.patient.findUnique({
          where: { id: payload.patientId },
          select: { id: true, name: true, phone: true, email: true },
        })
      : null;

    const recipient = resolveRecipient(payload.channel, payload.recipient, patient);
    const recipientName = payload.recipientName ?? patient?.name ?? "Patient";
    if (!recipient) {
      throw createHttpError(400, `No ${payload.channel === "email" ? "email address" : "phone number"} is available for this patient.`);
    }

    const queuedEntry = await appendCommunicationLog({
      id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      patientId: patient?.id ?? payload.patientId ?? null,
      patientName: recipientName,
      channel: payload.channel,
      provider: "pending",
      recipient,
      subject: payload.subject ?? null,
      content: payload.content,
      status: "queued",
      error: null,
      externalId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    try {
      const providerResult = await sendOutboundCommunication({
        channel: payload.channel,
        recipient,
        subject: payload.subject,
        content: payload.content,
        providerConfig: payload.providerConfig,
      });

      const finalEntry = await updateCommunicationLog(queuedEntry.id, (entry) => ({
        ...entry,
        provider: providerResult.provider,
        externalId: providerResult.externalId,
        status: providerResult.status,
        providerPayload: providerResult.payload,
        updatedAt: new Date().toISOString(),
      }));

      res.status(201).json({ data: finalEntry });
    } catch (error) {
      const failedEntry = await updateCommunicationLog(queuedEntry.id, (entry) => ({
        ...entry,
        status: "failed",
        error: error.message,
        updatedAt: new Date().toISOString(),
      }));
      throw Object.assign(error, { communication: failedEntry });
    }
  }),
);

communicationsRouter.post(
  "/reminders/send",
  canManageMessages,
  asyncHandler(async (req, res) => {
    const payload = reminderSchema.parse(req.body);
    const results = [];

    for (const appointment of payload.appointments) {
      const patient = await prisma.patient.findUnique({
        where: { id: appointment.patientId },
        select: { id: true, name: true, phone: true, email: true },
      });

      if (!patient) {
        results.push({ patientId: appointment.patientId, status: "failed", error: "Patient not found." });
        continue;
      }

      const recipient = resolveRecipient(payload.channel, undefined, patient);
      if (!recipient) {
        results.push({ patientId: patient.id, patientName: patient.name, status: "failed", error: `No ${payload.channel === "email" ? "email address" : "phone number"} available.` });
        continue;
      }

      const content = buildReminderMessage({
        patientName: patient.name,
        dateLabel: appointment.dateLabel,
        time: appointment.time,
        channel: payload.channel,
      });

      const queuedEntry = await appendCommunicationLog({
        id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        patientId: patient.id,
        patientName: patient.name,
        channel: payload.channel,
        provider: "pending",
        recipient,
        subject: payload.channel === "email" ? "Appointment reminder" : null,
        content,
        status: "queued",
        error: null,
        externalId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      try {
        const providerResult = await sendOutboundCommunication({
          channel: payload.channel,
          recipient,
          subject: "Appointment reminder",
          content,
          providerConfig: payload.providerConfig,
        });

        await updateCommunicationLog(queuedEntry.id, (entry) => ({
          ...entry,
          provider: providerResult.provider,
          externalId: providerResult.externalId,
          status: providerResult.status,
          providerPayload: providerResult.payload,
          updatedAt: new Date().toISOString(),
        }));

        results.push({ patientId: patient.id, patientName: patient.name, status: "sent" });
      } catch (error) {
        await updateCommunicationLog(queuedEntry.id, (entry) => ({
          ...entry,
          status: "failed",
          error: error.message,
          updatedAt: new Date().toISOString(),
        }));
        results.push({ patientId: patient.id, patientName: patient.name, status: "failed", error: error.message });
      }
    }

    res.status(201).json({
      data: {
        total: results.length,
        sent: results.filter((item) => item.status === "sent").length,
        failed: results.filter((item) => item.status === "failed").length,
        results,
      },
    });
  }),
);

function resolveRecipient(channel, explicitRecipient, patient) {
  if (explicitRecipient) return explicitRecipient;
  if (channel === "email") return patient?.email ?? "";
  return patient?.phone ?? "";
}

function buildReminderMessage({ patientName, dateLabel, time, channel }) {
  const base = `Hello ${patientName}, this is a reminder from your dental clinic about your appointment${dateLabel ? ` on ${dateLabel}` : ""}${time ? ` at ${time}` : ""}. Please contact us if you need to reschedule.`;
  if (channel === "whatsapp") {
    return `${base}\nReply on WhatsApp if you need help.`;
  }
  return base;
}
