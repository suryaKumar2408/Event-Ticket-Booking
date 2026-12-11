import bcrypt from "bcrypt";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { testDatabase } from "./test-database.js";
import { seedAdmin } from "../src/db/seed-admin.js";

const adminCredentials = {
  name: "Assessment Admin",
  email: "assessment.admin@example.com",
  password: "local-test-admin-password",
};

const previousEnvironment = {
  ADMIN_NAME: process.env.ADMIN_NAME,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
};

beforeEach(() => {
  process.env.ADMIN_NAME = adminCredentials.name;
  process.env.ADMIN_EMAIL = adminCredentials.email.toUpperCase();
  process.env.ADMIN_PASSWORD = adminCredentials.password;
});

afterAll(() => {
  for (const [key, value] of Object.entries(previousEnvironment)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("admin seed", () => {
  it("creates one admin from environment credentials and is idempotent", async () => {
    await seedAdmin();
    await seedAdmin();

    const result = await testDatabase.query<{
      name: string;
      email: string;
      password_hash: string;
      role: string;
    }>(
      'SELECT name, email, "passwordHash" AS password_hash, role FROM "User" WHERE email = $1',
      [adminCredentials.email],
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      name: adminCredentials.name,
      email: adminCredentials.email,
      role: "ADMIN",
    });
    await expect(
      bcrypt.compare(adminCredentials.password, result.rows[0]!.password_hash),
    ).resolves.toBe(true);
  });
});
