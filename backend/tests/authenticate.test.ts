import { randomBytes, randomUUID } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { authenticate, requireAdmin } from "../src/middleware/authenticate.js";

process.env.JWT_SECRET ??= randomBytes(32).toString("base64url");

const app = express();
app.get("/protected", authenticate, (_request, response) => {
  response.sendStatus(204);
});
app.get("/admin", authenticate, requireAdmin, (_request, response) => {
  response.sendStatus(204);
});

function createToken(role: "USER" | "ADMIN", expiresIn: string = "1h") {
  return jwt.sign({ role }, process.env.JWT_SECRET!, {
    subject: randomUUID(),
    expiresIn: expiresIn as jwt.SignOptions["expiresIn"],
  });
}

describe("authenticate middleware", () => {
  it.each([
    ["missing", undefined],
    ["invalid", "Bearer not-a-valid-token"],
    ["expired", `Bearer ${createToken("USER", "-1s")}`],
  ])("returns 401 for a %s token", async (_label, authorization) => {
    const testRequest = request(app).get("/protected");
    const response = authorization
      ? await testRequest.set("Authorization", authorization)
      : await testRequest;

    expect(response.status).toBe(401);
  });
});

describe("requireAdmin middleware", () => {
  it("returns 403 for an authenticated non-admin user", async () => {
    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${createToken("USER")}`);

    expect(response.status).toBe(403);
  });
});
