const { pingDatabase, getPoolTelemetry } = require("../config/db");
const mlService = require("../services/mlService");
const asyncHandler = require("../utils/asyncHandler");

const getLive = (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "palm-pay-backend",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

const getReady = asyncHandler(async (req, res) => {
  const dbCheck = await pingDatabase().catch((err) => ({
    status: "error",
    latencyMs: null,
    error: err.message,
  }));

  const isReady = dbCheck.status === "ok";
  res.status(isReady ? 200 : 503).json({
    status: isReady ? "ready" : "not_ready",
    mongo: dbCheck.status,
    mongoLatencyMs: dbCheck.latencyMs,
    pool: getPoolTelemetry(),
    timestamp: new Date().toISOString(),
  });
});

const getHealth = asyncHandler(async (req, res) => {
  const mlStart = Date.now();
  const [dbCheck, mlHealth] = await Promise.all([
    pingDatabase().catch((err) => ({
      status: "disconnected",
      latencyMs: null,
      error: err.message,
    })),
    mlService.checkHealth(),
  ]);
  const mlLatencyMs = Date.now() - mlStart;

  const mem = process.memoryUsage();
  const mongoStatus = dbCheck.status === "ok" ? "ok" : "disconnected";
  const overallStatus = mongoStatus === "ok" && mlHealth.status === "ok" ? "ok" : mongoStatus === "ok" ? "degraded" : "unhealthy";

  res.status(mongoStatus === "ok" ? 200 : 503).json({
    status: overallStatus,
    mongo: mongoStatus,
    mlService: mlHealth.status,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      mongodb: {
        status: mongoStatus,
        latencyMs: dbCheck.latencyMs,
        pool: getPoolTelemetry(),
      },
      mlService: {
        status: mlHealth.status,
        latencyMs: mlLatencyMs,
        ...(mlHealth.details ? { details: mlHealth.details } : {}),
      },
      memoryMB: {
        rss: Math.round(mem.rss / 1048576),
        heapUsed: Math.round(mem.heapUsed / 1048576),
      },
    },
  });
});

module.exports = {
  getHealth,
  getLive,
  getReady,
};
