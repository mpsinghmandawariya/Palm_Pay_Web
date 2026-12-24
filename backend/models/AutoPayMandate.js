const mongoose = require("mongoose");

const autoPayMandateSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: [1, "Amount must be at least ₹1"] },
    frequency: { type: String, enum: ["DAILY", "WEEKLY", "MONTHLY", "QUARTERLY"], default: "MONTHLY" },
    billerName: { type: String, required: true, trim: true },
    nextPaymentDate: { type: Date, required: true },
    lastPaidAt: { type: Date, default: null },
    status: { type: String, enum: ["ACTIVE", "PAUSED", "CANCELLED"], default: "ACTIVE" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AutoPayMandate", autoPayMandateSchema);
