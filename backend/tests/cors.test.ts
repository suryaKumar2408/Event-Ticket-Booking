import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("CORS configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows the origin configured by CORS_ORIGIN", async () => {
    const allowedOrigin = "https://tickets.example.test";
    vi.stubEnv("CORS_ORIGIN", allowedOrigin);
    vi.resetModules();

    const { app } = await import("../src/app.js");
    const response = await request(app)
      .get("/api/health")
      .set("Origin", allowedOrigin);

    expect(response.headers["access-control-allow-origin"]).toBe(allowedOrigin);
  });
});