import crypto from "crypto";
import { createHttpError } from "./http.js";

const SESSION_COOKIE_NAME = "hdb_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

export const USER_ROLES = {
  ADMIN: "ADMIN",
  DENTIST: "DENTIST",
  RECEPTIONIST: "RECEPTIONIST",
};

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, expectedHash] = String(storedHash ?? "").split(":");
  if (!salt || !expectedHash) return false;

  const actualHash = crypto.scryptSync(password, salt, 64);
  const expectedBuffer = Buffer.from(expectedHash, "hex");

  if (actualHash.length !== expectedBuffer.length) return false;

  return crypto.timingSafeEqual(actualHash, expectedBuffer);
}

export function createSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function buildSessionCookie(token, { expiresAt } = {}) {
  const expires = expiresAt ?? new Date(Date.now() + SESSION_TTL_MS);
  return serializeCookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    expires,
  });
}

export function buildExpiredSessionCookie() {
  return serializeCookie(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    expires: new Date(0),
  });
}

export function readSessionToken(req) {
  return parseCookies(req.headers.cookie ?? "")[SESSION_COOKIE_NAME] ?? null;
}

export function sessionExpiresAt() {
  return new Date(Date.now() + SESSION_TTL_MS);
}

export function sanitizeUser(user) {
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
  };
}

export function requireRole(user, allowedRoles) {
  if (!user) {
    throw createHttpError(401, "You need to sign in to continue.");
  }

  if (!allowedRoles.includes(user.role)) {
    throw createHttpError(403, "You do not have permission to perform this action.");
  }
}

function parseCookies(cookieHeader) {
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((cookies, part) => {
      const separatorIndex = part.indexOf("=");
      if (separatorIndex === -1) return cookies;

      const key = decodeURIComponent(part.slice(0, separatorIndex).trim());
      const value = decodeURIComponent(part.slice(separatorIndex + 1).trim());
      cookies[key] = value;
      return cookies;
    }, {});
}

function serializeCookie(name, value, options = {}) {
  const segments = [`${encodeURIComponent(name)}=${encodeURIComponent(value)}`];

  if (options.httpOnly) segments.push("HttpOnly");
  if (options.sameSite) segments.push(`SameSite=${options.sameSite}`);
  if (options.path) segments.push(`Path=${options.path}`);
  if (options.expires) segments.push(`Expires=${options.expires.toUTCString()}`);
  if (process.env.NODE_ENV === "production") segments.push("Secure");

  return segments.join("; ");
}
