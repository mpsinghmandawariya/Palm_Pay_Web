const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const walletService = require("../services/walletService");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

const getWallet = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  res.status(200).json({
    success: true,
    balance: user.walletBalance,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar || "",
      palmRegistered: user.palmRegistered,
      role: user.role,
    },
  });
});

const topUp = asyncHandler(async (req, res) => {
  const { amount, source } = req.body;
  const numAmount = Number(amount);

  if (!numAmount || numAmount <= 0) {
    throw new AppError("Top-up amount must be greater than zero", 400, "VALIDATION_ERROR");
  }

  const newBalance = await walletService.credit(req.userId, numAmount);
  const label = source ? `Wallet Top-Up (${source})` : "Wallet Balance Top-Up";

  const transaction = await Transaction.create({
    payerId: req.userId,
    recipientName: label,
    amount: numAmount,
    type: "WALLET_TOPUP",
    category: "Top-Up",
    status: "SUCCESS",
    authMethod: null,
  });

  await AuditLog.create({
    userId: req.userId,
    action: "WALLET_TOPUP",
    details: `Added ₹${numAmount.toLocaleString("en-IN")} via ${source || "Instant Top-Up"}`,
    status: "SUCCESS",
  });

  res.status(200).json({
    success: true,
    balance: newBalance,
    transaction,
  });
});

const withdraw = asyncHandler(async (req, res) => {
  const { amount, bankName, accountLast4, ifsc, pin } = req.body;
  const numAmount = Number(amount);

  if (!numAmount || numAmount <= 0) {
    throw new AppError("Withdrawal amount must be greater than zero", 400, "VALIDATION_ERROR");
  }

  if (pin) {
    const user = await User.findById(req.userId).select("+pin");
    if (!user) {
      throw new AppError("User account not found", 404, "USER_NOT_FOUND");
    }
    const isMatch = await bcrypt.compare(String(pin), user.pin);
    if (!isMatch) {
      throw new AppError("Incorrect security PIN", 401, "INCORRECT_PIN");
    }
  }

  const newBalance = await walletService.debit(req.userId, numAmount);
  const destLabel = `${bankName || "HDFC Bank"} (A/C **${(accountLast4 || "9821").slice(-4)})`;

  const transaction = await Transaction.create({
    payerId: req.userId,
    recipientName: `Bank Transfer • ${destLabel}`,
    amount: numAmount,
    type: "WITHDRAWAL",
    category: "Transfer",
    note: ifsc ? `IFSC: ${ifsc.toUpperCase()}` : "",
    status: "SUCCESS",
    authMethod: pin ? "PIN" : null,
  });

  await AuditLog.create({
    userId: req.userId,
    action: "BANK_WITHDRAWAL",
    details: `Withdrew ₹${numAmount.toLocaleString("en-IN")} to ${destLabel}`,
    status: "SUCCESS",
  });

  res.status(200).json({
    success: true,
    message: `₹${numAmount.toLocaleString("en-IN")} transferred to ${destLabel}`,
    balance: newBalance,
    transaction,
  });
});

module.exports = {
  getWallet,
  topUp,
  withdraw,
};
