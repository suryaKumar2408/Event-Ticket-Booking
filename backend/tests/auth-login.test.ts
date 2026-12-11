import { randomBytes } from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

process.env.JWT_SECRET ??= randomBytes(32).toString("base64url");

const { app } = await import("../src/app.js");

const credentials = {
  name: "Alex Morgan",
  email: "alex.morgan@example.com",
  password: "secure-password-123",
};

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(credentials);

    expect(response.status).toBe(201);
  });

  it("returns an expiring token and safe user details for valid credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: credentials.password });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: credentials.name,
      role: "USER",
    });
    expect(response.body).not.toHaveProperty("passwordHash");

    const tokenPayload = jwt.decode(response.body.token) as JwtPayload;
    expect(tokenPayload.sub).toBe(response.body.user.id);
    expect(tokenPayload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("returns the same error for an unknown email and wrong password", async () => {
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "unknown@example.com", password: credentials.password });
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: "incorrect-password" });

    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });
});
