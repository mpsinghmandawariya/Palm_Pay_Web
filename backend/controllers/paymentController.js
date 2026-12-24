const bcrypt = require("bcryptjs");
const User = require("../models/User");
const PalmProfile = require("../models/PalmProfile");
const Transaction = require("../models/Transaction");
const VerificationAttempt = require("../models/VerificationAttempt");
const AuditLog = require("../models/AuditLog");
const FraudAlert = require("../models/FraudAlert");
const mlService = require("../services/mlService");
const walletService = require("../services/walletService");
const { evaluateTransactionRisk } = require("../services/riskEngine");
const { runWithOptionalTransaction } = require("../utils/runAtomicTransfer");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const MATCH_THRESHOLD = Number(process.env.MATCH_THRESHOLD_VERIFY) || 0.65;

function escapeRegex(str = "") {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const searchUsers = asyncHandler(async (req, res) => {
  const raw = String(req.query.q || "").trim();
  const vpaCleaned = raw.includes("@") ? raw.split("@")[0].replace(/^palmpay\./i, "") : raw;
  const digits = vpaCleaned.replace(/\D/g, "");

  if (raw.length < 2) {
    return res.status(200).json({ success: true, users: [] });
  }

  const textRegex = new RegExp(escapeRegex(vpaCleaned || raw), "i");
  const orFilters = [{ name: textRegex }, { email: textRegex }, { phone: textRegex }];
  if (digits.length >= 3) {
    orFilters.push({ phone: new RegExp(escapeRegex(digits), "i") });
  }

  const matches = await User.find({
    _id: { $ne: req.userId },
    $or: orFilters,
  })
    .select("name phone email avatar palmRegistered")
    .limit(8)
    .lean();

  res.status(200).json({
    success: true,
    users: matches.map((u) => ({
      id: u._id,
      name: u.name,
      phone: u.phone,
      email: u.email,
      vpa: `palmpay.${u.phone}@wallet`,
      avatar: u.avatar || "",
      palmRegistered: Boolean(u.palmRegistered),
    })),
  });
});

const lookupPhone = asyncHandler(async (req, res) => {
  const raw = String(req.params.phone || "").trim();
  // Support 10-digit mobile numbers, VPAs (e.g. palmpay.9876543210@wallet), or exact email/name
  const prefix = raw.includes("@") && raw.toLowerCase().includes("@wallet") ? raw.split("@")[0] : raw;
  const digits = prefix.replace(/\D/g, "");
  const cleanPhone = digits.length >= 10 ? digits.slice(-10) : digits;

  let user = null;
  if (cleanPhone.length === 10) {
    user = await User.findOne({ phone: cleanPhone });
  } else if (raw.length >= 2) {
    const safeRegex = new RegExp(`^${escapeRegex(raw)}$`, "i");
    user = await User.findOne({
      _id: { $ne: req.userId },
      $or: [{ email: raw.toLowerCase() }, { name: safeRegex }],
    });
  } else {
    throw new AppError("Enter a valid mobile number, name, email, or VPA", 400, "VALIDATION_ERROR");
  }

  if (!user) {
    return res.status(200).json({
      success: false,
      message: "No registered user found matching this query",
    });
  }

  res.status(200).json({
    success: true,
    user: {
      id: user._id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      vpa: `palmpay.${user.phone}@wallet`,
      avatar: user.avatar || "",
      palmRegistered: Boolean(user.palmRegistered),
    },
  });
});

const getRecentContacts = asyncHandler(async (req, res) => {
  // Find distinct P2P users the current user transacted with recently
  const recentTxs = await Transaction.find({
    $or: [
      { payerId: req.userId, recipientUserId: { $ne: null } },
      { recipientUserId: req.userId },
    ],
  })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  const seenIds = new Set([String(req.userId)]);
  const contactIds = [];

  for (const tx of recentTxs) {
    const otherId =
      String(tx.payerId) === String(req.userId)
        ? tx.recipientUserId && String(tx.recipientUserId)
        : String(tx.payerId);
    if (otherId && !seenIds.has(otherId)) {
      seenIds.add(otherId);
      contactIds.push(otherId);
    }
  }

  const recentUsers = contactIds.length
    ? await User.find({ _id: { $in: contactIds } }).select("name phone avatar palmRegistered").lean()
    : [];

  // Also include other registered users if user has fewer than 6 recent contacts
  let directory = [];
  if (recentUsers.length < 6) {
    directory = await User.find({ _id: { $nin: Array.from(seenIds) } })
      .select("name phone avatar palmRegistered")
      .sort({ createdAt: -1 })
      .limit(6 - recentUsers.length)
      .lean();
  }

  const contacts = [...recentUsers, ...directory].map((u) => ({
    id: u._id,
    name: u.name,
    phone: u.phone,
    vpa: `palmpay.${u.phone}@wallet`,
    avatar: u.avatar || "",
    palmRegistered: u.palmRegistered,
  }));

  res.json({ success: true, contacts });
});

const pay = asyncHandler(async (req, res) => {
  const { amount, recipientName, recipientPhone, image, pin, category, note } = req.body;
  const requestId = req.requestId;
  const numAmount = Number(amount);

  if (!numAmount || numAmount <= 0) {
    throw new AppError("Payment amount must be greater than zero", 400, "VALIDATION_ERROR");
  }

  if (!image && !pin) {
    throw new AppError("Either a palm scan image or security PIN is required", 400, "VALIDATION_ERROR");
  }

  const user = await User.findById(req.userId).select("+pin");
  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  // Evaluate PIN if provided
  let isPinVerified = false;
  if (pin) {
    const isMatch = await bcrypt.compare(String(pin), user.pin);
    if (!isMatch) {
      await VerificationAttempt.create({
        userId: req.userId,
        context: "VERIFY_1_1",
        outcome: "NO_MATCH",
      });
      await AuditLog.create({
        userId: req.userId,
        action: "PIN_VERIFY_FAILED",
        details: `Incorrect PIN entered for ₹${numAmount} payment`,
        status: "FAILED",
      });
      throw new AppError("Incorrect security PIN. Please try again.", 401, "INCORRECT_PIN");
    }
    isPinVerified = true;
  }

  // Evaluate Palm Biometrics if image provided and PIN not already verified
  let mlVerified = false;
  let matchScore = null;
  let similarity = 1.0;
  let qualityScore = 1.0;
  let livenessScore = 1.0;
  let riskSummary = null;

  if (image && !isPinVerified) {
    const palmProfile = await PalmProfile.findOne({ userId: req.userId });

    if (!palmProfile || !palmProfile.embedding || palmProfile.embedding.length !== 1280) {
      if (!pin) {
        throw new AppError(
          "Palm biometrics are not enrolled yet. Please enter your 4-digit PIN or enroll your palm in Palm ID Studio.",
          401,
          "PIN_CHALLENGE"
        );
      }
    } else {
      try {
        const mlResult = await mlService.verify(image, palmProfile.embedding, requestId);
        similarity = Number(mlResult.score || 0);
        qualityScore = Number(mlResult.qualityScore ?? 1.0);
        livenessScore = Number(mlResult.livenessScore ?? 1.0);
        matchScore = Math.round(similarity * 100);

        if (similarity >= MATCH_THRESHOLD) {
          mlVerified = true;
        }
      } catch (err) {
        const mappedOutcome =
          err.code === "PALM_NOT_DETECTED"
            ? "NO_PALM_DETECTED"
            : err.code === "MULTIPLE_HANDS_DETECTED"
            ? "MULTIPLE_HANDS_DETECTED"
            : err.code === "LOW_QUALITY"
            ? "LOW_QUALITY"
            : err.code === "LIVENESS_FAILED"
            ? "LIVENESS_FAILED"
            : "ERROR";

        await VerificationAttempt.create({
          userId: req.userId,
          context: "VERIFY_1_1",
          outcome: mappedOutcome,
        });

        if (!pin) {
          throw err;
        }
      }
    }
  }

  // Count recent failed attempts in last 15 minutes for Risk Engine
  const recentFailures = await VerificationAttempt.countDocuments({
    userId: req.userId,
    outcome: { $in: ["NO_MATCH", "LOW_QUALITY", "LIVENESS_FAILED"] },
    createdAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
  });

  // Verification gate: if neither factor cleared, trigger PIN challenge
  if (!mlVerified && !isPinVerified) {
    await VerificationAttempt.create({
      userId: req.userId,
      context: "VERIFY_1_1",
      outcome: "NO_MATCH",
      score: matchScore ? matchScore / 100 : null,
    });

    if (recentFailures >= 2) {
      await FraudAlert.create({
        userId: req.userId,
        riskScore: 68,
        riskLevel: "MEDIUM",
        reason: "Repeated biometric verification mismatch",
        actionTaken: "PIN_CHALLENGE",
        ipAddress: req.ip || "127.0.0.1",
      });
    }

    throw new AppError("Biometric verification failed. Please enter your 4-digit PIN.", 401, "PIN_CHALLENGE");
  }

  // Run AI Risk Engine assessment when authorized via Palm (or high-value PIN)
  if (mlVerified) {
    riskSummary = evaluateTransactionRisk({
      amount: numAmount,
      similarity,
      qualityScore,
      livenessScore,
      failedAttempts: recentFailures,
    });

    if (riskSummary.action === "BLOCK") {
      await FraudAlert.create({
        userId: req.userId,
        riskScore: riskSummary.riskScore,
        riskLevel: riskSummary.riskLevel,
        reason: riskSummary.message,
        actionTaken: riskSummary.action,
        ipAddress: req.ip || "127.0.0.1",
      });
      await AuditLog.create({
        userId: req.userId,
        action: "RISK_BLOCKED",
        details: `Blocked ₹${numAmount} payment (Risk Score: ${riskSummary.riskScore})`,
        status: "BLOCKED",
      });
      throw new AppError(riskSummary.message, 403, "HIGH_RISK_BLOCK");
    }

    if (riskSummary.action === "PIN_CHALLENGE" && !isPinVerified) {
      await FraudAlert.create({
        userId: req.userId,
        riskScore: riskSummary.riskScore,
        riskLevel: riskSummary.riskLevel,
        reason: riskSummary.message,
        actionTaken: "PIN_CHALLENGE",
        ipAddress: req.ip || "127.0.0.1",
      });
      throw new AppError(riskSummary.message, 401, "PIN_CHALLENGE");
    }
  }

  // Check optional registered recipient account (do NOT block external/unregistered valid recipients)
  const rawPhoneOrVpa = String(recipientPhone || recipientName || "").trim();
  const phonePrefix = rawPhoneOrVpa.includes("@") ? rawPhoneOrVpa.split("@")[0] : rawPhoneOrVpa;
  const cleanPhone = (recipientPhone || "").replace(/\D/g, "").slice(-10) || (phonePrefix.replace(/\D/g, "").length >= 10 ? phonePrefix.replace(/\D/g, "").slice(-10) : "");
  let recipientUser = null;
  if (cleanPhone.length === 10) {
    if (cleanPhone === user.phone) {
      throw new AppError("You cannot send money to your own number", 400, "SELF_PAYMENT");
    }
    recipientUser = await User.findOne({ phone: cleanPhone });
  }

  // Atomic debit + credit (supports both MongoDB replica sets and standalone instances)
  let debitedOnFallback = false;
  const newBalance = await runWithOptionalTransaction(
    async (session) => {
      const opts = session ? { session } : {};
      const updatedBalance = await walletService.debit(req.userId, numAmount, opts);
      if (!session) debitedOnFallback = true;

      if (recipientUser) {
        await walletService.credit(recipientUser._id, numAmount, opts);
      }
      return updatedBalance;
    },
    async () => {
      if (debitedOnFallback) {
        await walletService.credit(req.userId, numAmount);
      }
    }
  );

  // Record transactions
  const txType = recipientUser || cleanPhone.length === 10 ? "TRANSFER" : "PALM_PAYMENT";
  const txCategory = category || (recipientUser || cleanPhone.length === 10 ? "Transfer" : "Retail");
  let targetName = (recipientName || (cleanPhone.length === 10 ? cleanPhone : "Recipient")).trim();

  if (recipientUser) {
    targetName = `${recipientUser.name} (${recipientUser.phone})`;

    // Incoming credit record owned by recipient (filtered by recipientUserId & type === "RECEIVED")
    await Transaction.create({
      payerId: user._id,
      recipientUserId: recipientUser._id,
      recipientName: `Received from ${user.name} (${user.phone})`,
      recipientPhone: user.phone,
      amount: numAmount,
      type: "RECEIVED",
      category: "Transfer",
      note: note ? String(note).trim() : "",
      status: "SUCCESS",
      authMethod: null,
    });
  }

  const transaction = await Transaction.create({
    payerId: req.userId,
    recipientUserId: recipientUser ? recipientUser._id : null,
    recipientName: targetName,
    recipientPhone: cleanPhone.length === 10 ? cleanPhone : null,
    amount: numAmount,
    type: txType,
    category: txCategory,
    note: note ? String(note).trim() : "",
    status: "SUCCESS",
    authMethod: mlVerified ? "PALM" : "PIN",
    matchScore: mlVerified ? matchScore : null,
  });

  await Promise.all([
    VerificationAttempt.create({
      userId: req.userId,
      context: "VERIFY_1_1",
      outcome: "SUCCESS",
      score: matchScore ? matchScore / 100 : 1.0,
    }),
    AuditLog.create({
      userId: req.userId,
      action: mlVerified ? "PALM_PAYMENT_SUCCESS" : "PIN_PAYMENT_SUCCESS",
      details: `Paid ₹${numAmount.toLocaleString("en-IN")} to ${targetName}`,
      status: "SUCCESS",
    }),
  ]);

  res.status(200).json({
    success: true,
    payment: {
      transactionId: transaction.transactionId || transaction._id,
      _id: transaction._id,
      amount: numAmount,
      recipientName: transaction.recipientName,
      category: transaction.category,
      note: transaction.note,
      matchScore: transaction.matchScore,
      qualityScore: mlVerified ? qualityScore : null,
      livenessScore: mlVerified ? livenessScore : null,
      riskLevel: riskSummary?.riskLevel || "LOW",
      riskScore: riskSummary?.riskScore ?? 15,
      authMethod: transaction.authMethod,
      newBalance,
      createdAt: transaction.createdAt,
    },
  });
});

module.exports = {
  searchUsers,
  lookupPhone,
  getRecentContacts,
  pay,
};
