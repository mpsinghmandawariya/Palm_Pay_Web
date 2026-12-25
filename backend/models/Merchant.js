const mongoose = require("mongoose");

const merchantSchema = new mongoose.Schema(
  {
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    businessName: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      default: "Retail & Commerce",
      trim: true,
    },

    merchantQrCode: {
      type: String,
      default: "",
      trim: true,
    },

    settlementAccount: {
      type: String,
      default: "HDFC Bank (A/C **9821)",
      trim: true,
    },

    walletBalance: {
      type: Number,
      default: 0,
      min: [0, "Merchant wallet balance cannot be negative"],
    },
  },
  {
    timestamps: true,
  }
);

merchantSchema.index({ merchantQrCode: 1 });

module.exports = mongoose.model("Merchant", merchantSchema);
