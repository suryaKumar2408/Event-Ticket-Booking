import { prisma } from "../src/db/prisma.js";
import { seedAdmin } from "../src/db/seed-admin.js";

try {
  await seedAdmin();
} finally {
  await prisma.$disconnect();
}
