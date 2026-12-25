const mongoose = require("mongoose");

const fraudAlertSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    riskScore: { type: Number, required: true },
    riskLevel: { type: String, enum: ["LOW", "MEDIUM", "HIGH"], required: true },
    reason: { type: String, required: true },
    actionTaken: { type: String, required: true },
    ipAddress: { type: String, default: "127.0.0.1" },
  },
  { timestamps: true }
);

fraudAlertSchema.index({ userId: 1, riskLevel: 1, createdAt: -1 });
fraudAlertSchema.index({ createdAt: -1 });

module.exports = mongoose.model("FraudAlert", fraudAlertSchema);
