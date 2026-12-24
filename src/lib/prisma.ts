import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaVersion: string | undefined;
  pgPool: Pool | undefined;
};

const PRISMA_SCHEMA_VERSION = "2026-12-24-notifications-v2";

function createPrismaClient() {
  const connectionString =
    process.env.DATABASE_URL ||
    "postgresql://placeholder:placeholder@localhost:5432/kanban";

  const pool =
    globalForPrisma.pgPool ??
    new Pool({
      connectionString,
      max: 10,
    });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pgPool = pool;
  }

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

function hasLatestDelegates(client: PrismaClient | undefined): client is PrismaClient {
  if (!client) return false;
  if (
    process.env.NODE_ENV !== "production" &&
    globalForPrisma.prismaVersion !== PRISMA_SCHEMA_VERSION
  ) {
    return false;
  }
  const record = client as unknown as Record<string, unknown>;
  return (
    "label" in record &&
    "taskLabel" in record &&
    "subtask" in record &&
    "notification" in record
  );
}

export const prisma = hasLatestDelegates(globalForPrisma.prisma)
  ? globalForPrisma.prisma
  : createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaVersion = PRISMA_SCHEMA_VERSION;
}
