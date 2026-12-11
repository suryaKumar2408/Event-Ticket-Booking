import bcrypt from "bcrypt";
import { z } from "zod";
import { prisma } from "./prisma.js";

const adminEnvironmentSchema = z.object({
  ADMIN_NAME: z.string().trim().min(1).max(120),
  ADMIN_EMAIL: z.email().trim().max(320),
  ADMIN_PASSWORD: z.string().min(8),
});

export async function seedAdmin(): Promise<void> {
  const credentials = adminEnvironmentSchema.parse({
    ADMIN_NAME: process.env.ADMIN_NAME,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  });
  const email = credentials.ADMIN_EMAIL.toLowerCase();
  const passwordHash = await bcrypt.hash(credentials.ADMIN_PASSWORD, 12);

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name: credentials.ADMIN_NAME,
      email,
      passwordHash,
      role: "ADMIN",
    },
  });
}
