const mongoose = require("mongoose");
const request = require("supertest");
const { app } = require("../server");
const { getPoolConfig } = require("../config/db");
const mlService = require("../services/mlService");

describe("Health Check & Connection Pool Tests", () => {
  beforeAll(async () => {
    const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/palm_pay_test";
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(mongoUri, getPoolConfig());
    }
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }, 15000);

  test("MongoDB connection reports readyState === 1 with bounded pool config", () => {
    const pool = getPoolConfig();
    expect(mongoose.connection.readyState).toBe(1);
    expect(pool.maxPoolSize).toBeGreaterThanOrEqual(pool.minPoolSize);
    expect(pool.waitQueueTimeoutMS).toBeGreaterThan(0);
  });

  test("mlService.checkHealth() returns valid status object", async () => {
    const health = await mlService.checkHealth();
    expect(health).toHaveProperty("status");
    expect(["ok", "unreachable"]).toContain(health.status);
  });

  test("GET /api/health returns backward-compatible fields and checks diagnostics", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.mongo).toBe("ok");
    expect(["ok", "unreachable"]).toContain(res.body.mlService);
    expect(["ok", "degraded"]).toContain(res.body.status);
    expect(res.body.checks?.mongodb?.pool).toHaveProperty("maxPoolSize");
  });

  test("GET /api/health/live and /api/health/ready return 200 when DB is connected", async () => {
    const liveRes = await request(app).get("/api/health/live");
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.status).toBe("ok");

    const readyRes = await request(app).get("/api/health/ready");
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.status).toBe("ready");
    expect(readyRes.body.mongo).toBe("ok");
  });
});
