import { prisma } from "../db.js";
import { asyncHandler, createHttpError } from "../lib/http.js";
import {
  hashSessionToken,
  readSessionToken,
  requireRole,
  sanitizeUser,
  USER_ROLES,
} from "../lib/auth.js";

export const authOptional = asyncHandler(async (req, _res, next) => {
  const token = readSessionToken(req);
  if (!token) {
    req.auth = { user: null, session: null };
    return next();
  }

  const tokenHash = hashSessionToken(token);
  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session || session.expiresAt <= new Date()) {
    if (session) {
      await prisma.authSession.delete({ where: { id: session.id } });
    }
    req.auth = { user: null, session: null };
    return next();
  }

  await prisma.authSession.update({
    where: { id: session.id },
    data: { lastSeenAt: new Date() },
  });

  req.auth = {
    user: sanitizeUser(session.user),
    session: {
      id: session.id,
      expiresAt: session.expiresAt,
    },
  };

  next();
});

export function requireAuth(req, _res, next) {
  if (!req.auth?.user) {
    next(createHttpError(401, "You need to sign in to continue."));
    return;
  }

  next();
}

export function requireAnyRole(...allowedRoles) {
  return function roleGuard(req, _res, next) {
    try {
      requireRole(req.auth?.user, allowedRoles);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const canManagePatients = requireAnyRole(USER_ROLES.ADMIN, USER_ROLES.DENTIST, USER_ROLES.RECEPTIONIST);
export const canDeletePatients = requireAnyRole(USER_ROLES.ADMIN, USER_ROLES.DENTIST);
export const canManageAppointments = requireAnyRole(USER_ROLES.ADMIN, USER_ROLES.DENTIST, USER_ROLES.RECEPTIONIST);
export const canManageMessages = requireAnyRole(USER_ROLES.ADMIN, USER_ROLES.DENTIST, USER_ROLES.RECEPTIONIST);
export const canManageNotes = requireAnyRole(USER_ROLES.ADMIN, USER_ROLES.DENTIST);
export const canManageSessions = requireAnyRole(USER_ROLES.ADMIN, USER_ROLES.DENTIST);
