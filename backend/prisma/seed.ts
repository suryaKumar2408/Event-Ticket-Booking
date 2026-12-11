import { prisma } from "../src/db/prisma.js";
import { seedAdmin } from "../src/db/seed-admin.js";
import { seedSampleEvents } from "../src/db/seed-sample-events.js";

try {
  await seedAdmin();
  await seedSampleEvents();
} finally {
  await prisma.$disconnect();
}
