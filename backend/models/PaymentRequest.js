const mongoose = require("mongoose");

const paymentRequestSchema = new mongoose.Schema(
  {
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    payerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    requesterName: { type: String, required: true, trim: true },
    requesterPhone: { type: String, required: true, trim: true },
    payerName: { type: String, required: true, trim: true },
    payerPhone: { type: String, required: true, trim: true },
    amount: {
      type: Number,
      required: true,
      min: [1, "Request amount must be at least ₹1"],
    },
    note: { type: String, default: "", trim: true },
    splitGroupId: { type: String, default: null },
    status: {
      type: String,
      enum: ["PENDING", "PAID", "DECLINED"],
      default: "PENDING",
      index: true,
    },
    transactionId: { type: String, default: null },
  },
  { timestamps: true }
);

paymentRequestSchema.index({ payerId: 1, status: 1, createdAt: -1 });
paymentRequestSchema.index({ requesterId: 1, createdAt: -1 });
paymentRequestSchema.index({ payerPhone: 1, status: 1 });

module.exports = mongoose.model("PaymentRequest", paymentRequestSchema);
