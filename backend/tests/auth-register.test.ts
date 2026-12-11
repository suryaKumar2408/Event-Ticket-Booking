import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import jwt, { type JwtPayload } from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { testDatabase } from "./test-database.js";

process.env.JWT_SECRET ??= randomBytes(32).toString("base64url");

const { app } = await import("../src/app.js");

describe("POST /api/auth/register", () => {
  it("creates a normalized user and returns an expiring token without the hash", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Maya Chen",
        email: "MAYA.CHEN@example.com",
        password: "correct-horse-battery",
        role: "ADMIN",
      });

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: "Maya Chen",
      role: "USER",
    });
    expect(response.body).not.toHaveProperty("passwordHash");

    const tokenPayload = jwt.decode(response.body.token) as JwtPayload;
    expect(tokenPayload.sub).toBe(response.body.user.id);
    expect(tokenPayload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));

    const result = await testDatabase.query<{
      name: string;
      email: string;
      password_hash: string;
      role: string;
    }>(
      'SELECT name, email, "passwordHash" AS password_hash, role FROM "User" WHERE email = $1',
      ["maya.chen@example.com"],
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      name: "Maya Chen",
      email: "maya.chen@example.com",
      role: "USER",
    });
    expect(result.rows[0]?.password_hash).not.toBe("correct-horse-battery");
    await expect(
      bcrypt.compare("correct-horse-battery", result.rows[0]!.password_hash),
    ).resolves.toBe(true);
  });
});