const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");
const crypto = require("crypto");

dotenv.config();

const connectDB = require("./config/db");
const logger = require("./utils/logger");
const AppError = require("./utils/AppError");
const errorHandler = require("./middleware/errorHandler");

// Startup validation for critical environment variables
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    logger.error("FATAL: JWT_SECRET environment variable is not set. Exiting process.");
    process.exit(1);
  } else {
    logger.warn("WARNING: JWT_SECRET is not set in .env. Generating a session secret.");
    process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  }
}

// Route imports
const authRoutes = require("./routes/authRoutes");
const palmRoutes = require("./routes/palmRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const walletRoutes = require("./routes/walletRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const profileRoutes = require("./routes/profileRoutes");
const posRoutes = require("./routes/posRoutes");
const healthRoutes = require("./routes/healthRoutes");
const adminRoutes = require("./routes/adminRoutes");
const aiAssistantRoutes = require("./routes/aiAssistantRoutes");
const merchantRoutes = require("./routes/merchantRoutes");
const billsRoutes = require("./routes/billsRoutes");
const autoPayRoutes = require("./routes/autoPayRoutes");
const savingsRewardsRoutes = require("./routes/savingsRewardsRoutes");
const requestRoutes = require("./routes/requestRoutes");

const mongoose = require("mongoose");
const { sanitizeInput } = require("./middleware/sanitizeInput");

mongoose.set("strictQuery", true);

const app = express();
app.disable("x-powered-by");

// Production Security Headers (Helmet.js)
app.use(
  helmet({
    contentSecurityPolicy: false, // Allow cross-origin camera / assets in dev/demo
    crossOriginEmbedderPolicy: false,
    noSniff: true,
    xssFilter: true,
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  })
);

// Global Middleware
const corsOrigin = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",").map((o) => o.trim())
  : ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:8080", "http://127.0.0.1:8080"];
app.use(cors({ origin: corsOrigin, credentials: false }));
app.use(express.json({ limit: "5mb" })); // Capped request body size (Section 5, Item 22)
app.use(express.urlencoded({ extended: true, limit: "5mb" }));
// Block SQL injection, NoSQL operator injection ($ne, $where, etc.), and prototype pollution globally
app.use(sanitizeInput);

// Correlation ID & Request Logging Middleware
app.use((req, res, next) => {
  req.requestId = crypto.randomUUID();
  res.setHeader("X-Request-ID", req.requestId);

  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    logger.info(`${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`, null, req.requestId);
  });

  next();
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/palm", palmRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/wallet", walletRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/pos", posRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai/assistant", aiAssistantRoutes);
app.use("/api/merchant", merchantRoutes);
app.use("/api/bills", billsRoutes);
app.use("/api/auto-pay", autoPayRoutes);
app.use("/api/autopay", autoPayRoutes);
app.use("/api/savings-rewards", savingsRewardsRoutes);
app.use("/api/requests", requestRoutes);

// Root Health Check Route
app.get("/", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "Palm Pay Enterprise API",
    version: "2.3.0",
    docs: "/api/health",
  });
});

// Unhandled Route 404 Handler
app.use((req, res, next) => {
  next(new AppError(`Endpoint ${req.method} ${req.originalUrl} not found`, 404, "ROUTE_NOT_FOUND"));
});

// Centralized Error Handling Middleware (Registered LAST)
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();
    const PORT = process.env.PORT || 5000;
    const server = app.listen(PORT, () => {
      logger.info(`Palm Pay Backend Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`);
    });
    // Match/exceed upstream reverse-proxy & CDN keep-alive timeouts to prevent 502 resets
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };