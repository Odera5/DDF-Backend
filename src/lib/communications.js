import { createHttpError } from "./http.js";

export async function sendOutboundCommunication({
  channel,
  recipient,
  subject,
  content,
  providerConfig = {},
}) {
  if (channel === "email") {
    return sendEmail({ recipient, subject, content, providerConfig });
  }
  if (channel === "sms") {
    return sendSms({ recipient, content, providerConfig });
  }
  if (channel === "whatsapp") {
    return sendWhatsApp({ recipient, content, providerConfig });
  }

  throw createHttpError(400, `Unsupported communication channel: ${channel}`);
}

async function sendEmail({ recipient, subject, content, providerConfig }) {
  const provider = String(
    providerConfig.emailProvider ?? process.env.EMAIL_PROVIDER ?? "resend",
  )
    .trim()
    .toLowerCase();
  if (provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY;
    const from = providerConfig.senderEmail || process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) {
      throw createHttpError(
        503,
        "Email provider is not configured. Set RESEND_API_KEY and a verified sender email.",
      );
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: subject || "Clinic update",
        html: content,
      }),
    });

    const payload = await parseJson(response);
    if (!response.ok) {
      throw createHttpError(
        response.status,
        payload.message ??
          payload.error ??
          "Email provider rejected the message.",
      );
    }

    return {
      provider: "resend",
      externalId: payload.id ?? null,
      status: "sent",
      payload,
    };
  }

  throw createHttpError(503, `Unsupported email provider: ${provider}`);
}

async function sendSms({ recipient, content, providerConfig }) {
  const provider = String(
    providerConfig.smsProvider ?? process.env.SMS_PROVIDER ?? "termii",
  )
    .trim()
    .toLowerCase();
  if (provider === "termii") {
    const apiKey = process.env.TERMII_API_KEY;
    const senderId = providerConfig.smsSenderId || process.env.TERMII_SENDER_ID;
    if (!apiKey || !senderId) {
      throw createHttpError(
        503,
        "SMS provider is not configured. Set TERMII_API_KEY and a sender ID.",
      );
    }

    const response = await fetch("https://api.ng.termii.com/api/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        to: recipient,
        from: senderId,
        sms: content,
        type: "plain",
        channel: "generic",
      }),
    });

    const payload = await parseJson(response);
    if (!response.ok) {
      throw createHttpError(
        response.status,
        payload.message ??
          payload.error ??
          "SMS provider rejected the message.",
      );
    }

    return {
      provider: "termii",
      externalId: payload.message_id ?? payload.messageId ?? null,
      status: "sent",
      payload,
    };
  }

  if (provider === "twilio") {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = providerConfig.smsSenderId || process.env.TWILIO_FROM_NUMBER;
    if (!accountSid || !authToken || !from) {
      throw createHttpError(
        503,
        "Twilio SMS is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and a sending number.",
      );
    }

    const body = new URLSearchParams({
      To: recipient,
      From: from,
      Body: content,
    });

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      },
    );

    const payload = await parseJson(response);
    if (!response.ok) {
      throw createHttpError(
        response.status,
        payload.message ??
          payload.error_message ??
          "SMS provider rejected the message.",
      );
    }

    return {
      provider: "twilio",
      externalId: payload.sid ?? null,
      status: payload.status ?? "sent",
      payload,
    };
  }

  throw createHttpError(503, `Unsupported SMS provider: ${provider}`);
}

async function sendWhatsApp({ recipient, content, providerConfig }) {
  const provider = String(
    providerConfig.whatsappProvider ?? process.env.WHATSAPP_PROVIDER ?? "meta",
  )
    .trim()
    .toLowerCase();
  if (provider === "meta") {
    const token = process.env.META_WHATSAPP_TOKEN;
    const phoneNumberId =
      providerConfig.whatsappPhoneNumberId ||
      process.env.META_WHATSAPP_PHONE_NUMBER_ID;
    if (!token || !phoneNumberId) {
      throw createHttpError(
        503,
        "WhatsApp provider is not configured. Set META_WHATSAPP_TOKEN and a WhatsApp phone number ID.",
      );
    }

    const response = await fetch(
      `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: sanitizePhoneNumber(recipient),
          type: "text",
          text: { body: content },
        }),
      },
    );

    const payload = await parseJson(response);
    if (!response.ok) {
      throw createHttpError(
        response.status,
        payload.error?.message ?? "WhatsApp provider rejected the message.",
      );
    }

    return {
      provider: "meta",
      externalId: payload.messages?.[0]?.id ?? null,
      status: "sent",
      payload,
    };
  }

  throw createHttpError(503, `Unsupported WhatsApp provider: ${provider}`);
}

async function parseJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function sanitizePhoneNumber(value = "") {
  return String(value).replace(/[^\d]/g, "");
}
