const mongoose = require("mongoose");
const logger = require("../utils/logger");

let listenersAttached = false;

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const getPoolConfig = () => ({
  maxPoolSize: parsePositiveInt(process.env.MONGO_MAX_POOL_SIZE, 50),
  minPoolSize: parsePositiveInt(process.env.MONGO_MIN_POOL_SIZE, 5),
  maxIdleTimeMS: parsePositiveInt(process.env.MONGO_MAX_IDLE_TIME_MS, 60000),
  waitQueueTimeoutMS: parsePositiveInt(process.env.MONGO_WAIT_QUEUE_TIMEOUT_MS, 10000),
  serverSelectionTimeoutMS: parsePositiveInt(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS, 5000),
  socketTimeoutMS: parsePositiveInt(process.env.MONGO_SOCKET_TIMEOUT_MS, 45000),
  heartbeatFrequencyMS: 10000,
  autoIndex: process.env.MONGO_AUTO_INDEX !== "false",
});

// Enforce strict query filtering globally; request-level NoSQL/SQL operator injection is blocked by sanitizeInput middleware
mongoose.set("strictQuery", true);

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected from pool");
  });
  mongoose.connection.on("reconnected", () => {
    logger.info("MongoDB connection pool reconnected");
  });
  mongoose.connection.on("error", (err) => {
    logger.error("MongoDB pool runtime error:", { error: err.message });
  });
};

const pingDatabase = async () => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { status: "disconnected", latencyMs: null };
  }
  const startedAt = Date.now();
  await mongoose.connection.db.admin().ping();
  return { status: "ok", latencyMs: Date.now() - startedAt };
};

const getPoolTelemetry = () => {
  const cfg = getPoolConfig();
  const readyStates = ["disconnected", "connected", "connecting", "disconnecting"];
  return {
    state: readyStates[mongoose.connection.readyState] || "unknown",
    maxPoolSize: cfg.maxPoolSize,
    minPoolSize: cfg.minPoolSize,
    maxIdleTimeMS: cfg.maxIdleTimeMS,
    waitQueueTimeoutMS: cfg.waitQueueTimeoutMS,
  };
};

const connectDB = async () => {
  const mongoURI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/palm_pay";
  const poolConfig = getPoolConfig();

  try {
    attachConnectionListeners();
    const conn = await mongoose.connect(mongoURI, poolConfig);
    logger.info(`MongoDB Connected: ${conn.connection.host}`, {
      maxPoolSize: poolConfig.maxPoolSize,
      minPoolSize: poolConfig.minPoolSize,
    });
    return conn;
  } catch (error) {
    logger.error("MongoDB Connection Failed:", { error: error.message });
    process.exit(1);
  }
};

connectDB.connectDB = connectDB;
connectDB.getPoolConfig = getPoolConfig;
connectDB.pingDatabase = pingDatabase;
connectDB.getPoolTelemetry = getPoolTelemetry;

module.exports = connectDB;
