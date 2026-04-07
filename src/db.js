import { PrismaClient } from "@prisma/client";

export const prisma = globalThis.__hdbPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__hdbPrisma = prisma;
}
