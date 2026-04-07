import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import {
  buildExpiredSessionCookie,
  buildSessionCookie,
  createSessionToken,
  hashSessionToken,
  hashPassword,
  readSessionToken,
  sanitizeUser,
  sessionExpiresAt,
  USER_ROLES,
  verifyPassword,
} from "../lib/auth.js";
import { asyncHandler, createHttpError } from "../lib/http.js";
import { authOptional, requireAnyRole, requireAuth } from "../middleware/auth.js";

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum([USER_ROLES.ADMIN, USER_ROLES.DENTIST, USER_ROLES.RECEPTIONIST]),
});

const updateUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum([USER_ROLES.ADMIN, USER_ROLES.DENTIST, USER_ROLES.RECEPTIONIST]),
  isActive: z.boolean(),
});

const resetPasswordSchema = z.object({
  password: z.string().min(6),
});

export const authRouter = Router();

authRouter.use(authOptional);

async function countActiveAdmins() {
  return prisma.user.count({
    where: {
      role: USER_ROLES.ADMIN,
      isActive: true,
    },
  });
}

authRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    res.json({
      data: {
        user: req.auth?.user ?? null,
      },
    });
  }),
);

authRouter.post(
  "/sign-in",
  asyncHandler(async (req, res) => {
    const payload = signInSchema.parse(req.body);
    const email = payload.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (user && !user.isActive) {
      throw createHttpError(403, "This account has been deactivated.");
    }

    if (!user) {
      throw createHttpError(401, "Invalid email or password.");
    }

    const isValid = verifyPassword(payload.password, user.passwordHash);

    if (!isValid) {
      throw createHttpError(401, "Invalid email or password.");
    }

    const token = createSessionToken();
    const expiresAt = sessionExpiresAt();

    await prisma.authSession.create({
      data: {
        tokenHash: hashSessionToken(token),
        userId: user.id,
        expiresAt,
      },
    });

    res.setHeader("Set-Cookie", buildSessionCookie(token, { expiresAt }));

    res.json({
      data: {
        user: sanitizeUser(user),
      },
    });
  }),
);

authRouter.post(
  "/users",
  requireAuth,
  requireAnyRole(USER_ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const payload = createUserSchema.parse(req.body);

    const user = await prisma.user.create({
      data: {
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        passwordHash: hashPassword(payload.password),
        role: payload.role,
        isActive: true,
      },
    });

    res.status(201).json({
      data: sanitizeUser(user),
    });
  }),
);

authRouter.get(
  "/users",
  requireAuth,
  requireAnyRole(USER_ROLES.ADMIN),
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      orderBy: [{ name: "asc" }, { createdAt: "asc" }],
    });

    res.json({
      data: users.map(sanitizeUser),
    });
  }),
);

authRouter.put(
  "/users/:userId",
  requireAuth,
  requireAnyRole(USER_ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const payload = updateUserSchema.parse(req.body);
    const targetUserId = req.params.userId;
    const currentUserId = req.auth?.user?.id;

    if (targetUserId === currentUserId) {
      const currentUser = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { role: true, isActive: true },
      });

      if (currentUser && (payload.role !== currentUser.role || payload.isActive !== currentUser.isActive)) {
        throw createHttpError(400, "You cannot change your own role or active status.");
      }
    }

    if (payload.role !== USER_ROLES.ADMIN || !payload.isActive) {
      const existingUser = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { role: true, isActive: true },
      });

      if (!existingUser) {
        throw createHttpError(404, "Requested record was not found.");
      }

      if (existingUser.role === USER_ROLES.ADMIN && existingUser.isActive) {
        const activeAdmins = await countActiveAdmins();
        const isRemovingLastActiveAdmin =
          activeAdmins <= 1 && (payload.role !== USER_ROLES.ADMIN || payload.isActive === false);

        if (isRemovingLastActiveAdmin) {
          throw createHttpError(400, "At least one active admin must remain.");
        }
      }
    }

    const user = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        role: payload.role,
        isActive: payload.isActive,
      },
    });

    res.json({
      data: sanitizeUser(user),
    });
  }),
);

authRouter.put(
  "/users/:userId/password",
  requireAuth,
  requireAnyRole(USER_ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const payload = resetPasswordSchema.parse(req.body);
    const targetUserId = req.params.userId;

    await prisma.user.update({
      where: { id: targetUserId },
      data: {
        passwordHash: hashPassword(payload.password),
      },
    });

    await prisma.authSession.deleteMany({
      where: { userId: targetUserId },
    });

    res.status(204).send();
  }),
);

authRouter.delete(
  "/users/:userId",
  requireAuth,
  requireAnyRole(USER_ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const targetUserId = req.params.userId;

    if (targetUserId === req.auth?.user?.id) {
      throw createHttpError(400, "You cannot delete your own account.");
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { role: true, isActive: true },
    });

    if (!existingUser) {
      throw createHttpError(404, "Requested record was not found.");
    }

    if (existingUser.role === USER_ROLES.ADMIN && existingUser.isActive) {
      const activeAdmins = await countActiveAdmins();
      if (activeAdmins <= 1) {
        throw createHttpError(400, "At least one active admin must remain.");
      }
    }

    await prisma.user.delete({
      where: { id: targetUserId },
    });

    res.status(204).send();
  }),
);

authRouter.post(
  "/sign-out",
  requireAuth,
  asyncHandler(async (req, res) => {
    const token = readSessionToken(req);

    if (token) {
      await prisma.authSession.deleteMany({
        where: { tokenHash: hashSessionToken(token) },
      });
    }

    res.setHeader("Set-Cookie", buildExpiredSessionCookie());
    res.status(204).send();
  }),
);
