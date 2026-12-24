const POSSession = require("../models/POSSession");
const Merchant = require("../models/Merchant");
const User = require("../models/User");
const PalmProfile = require("../models/PalmProfile");
const Transaction = require("../models/Transaction");
const VerificationAttempt = require("../models/VerificationAttempt");
const AuditLog = require("../models/AuditLog");
const mlService = require("../services/mlService");
const walletService = require("../services/walletService");
const { runWithOptionalTransaction } = require("../utils/runAtomicTransfer");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const IDENTIFY_THRESHOLD = Number(process.env.MATCH_THRESHOLD_IDENTIFY) || 0.78;

const createSession = asyncHandler(async (req, res) => {
  const { amount, merchantName } = req.body;
  const numAmount = Number(amount);

  let merchant = await Merchant.findOne({ ownerUserId: req.userId });
  if (!merchant) {
    merchant = await Merchant.create({
      ownerUserId: req.userId,
      businessName: merchantName?.trim() || `${req.user.name}'s Store`,
      category: "Retail & Commerce",
      walletBalance: 0,
    });
    merchant.merchantQrCode = `PALM-POS-${merchant._id.toString().slice(-6).toUpperCase()}`;
    await merchant.save();
  }

  const session = await POSSession.create({
    merchantId: merchant._id,
    amount: numAmount,
    status: "AWAITING_SCAN",
    expiresAt: new Date(Date.now() + 90 * 1000),
  });

  res.status(201).json({
    success: true,
    sessionId: session._id,
    status: session.status,
    amount: session.amount,
    expiresAt: session.expiresAt,
    merchantName: merchantName?.trim() || merchant.businessName,
  });
});

const identifyPalm = asyncHandler(async (req, res) => {
  const { sessionId, image } = req.body;
  const requestId = req.requestId;

  const session = await POSSession.findById(sessionId);
  if (!session) {
    throw new AppError("POS Session not found", 404, "SESSION_NOT_FOUND");
  }

  const merchant = await Merchant.findOne({ _id: session.merchantId, ownerUserId: req.userId });
  if (!merchant) {
    throw new AppError("You do not own this POS session", 403, "MERCHANT_SESSION_MISMATCH");
  }

  if (session.status !== "AWAITING_SCAN") {
    throw new AppError("POS session is not in awaiting scan status", 400, "INVALID_SESSION_STATUS");
  }

  if (new Date() > new Date(session.expiresAt)) {
    session.status = "EXPIRED";
    await session.save();
    throw new AppError("POS session has expired. Please initiate a new scan.", 410, "SESSION_EXPIRED");
  }

  const profiles = await PalmProfile.find({ embedding: { $exists: true, $ne: [] } })
    .populate("userId", "name email phone walletBalance")
    .lean();

  if (!profiles || profiles.length === 0) {
    await VerificationAttempt.create({
      context: "IDENTIFY_1_N",
      outcome: "NO_MATCH",
    });
    throw new AppError("No registered palm profiles available for comparison", 404, "NO_MATCH_FOUND");
  }

  const candidates = profiles
    .filter((p) => p.userId && p.embedding)
    .map((p) => ({
      id: p.userId._id.toString(),
      embedding: p.embedding,
    }));

  let matchResult;
  try {
    matchResult = await mlService.identify(image, candidates, IDENTIFY_THRESHOLD, requestId);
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
      context: "IDENTIFY_1_N",
      outcome: mappedOutcome,
    });
    throw err;
  }

  if (!matchResult.match) {
    await VerificationAttempt.create({
      context: "IDENTIFY_1_N",
      outcome: "NO_MATCH",
      score: matchResult.best_score || null,
    });
    throw new AppError("No matching registered customer found for this palm scan", 404, "NO_MATCH_FOUND");
  }

  const matchedUser = profiles.find((p) => p.userId._id.toString() === matchResult.match.id)?.userId;
  if (!matchedUser) {
    throw new AppError("Identified customer record could not be loaded", 404, "CUSTOMER_NOT_FOUND");
  }

  const matchPercentage = Math.round(matchResult.match.score * 100);

  session.status = "IDENTIFIED";
  session.identifiedUserId = matchedUser._id;
  session.matchScore = matchPercentage;
  await session.save();

  await VerificationAttempt.create({
    userId: matchedUser._id,
    context: "IDENTIFY_1_N",
    outcome: "SUCCESS",
    score: matchResult.match.score,
  });

  res.status(200).json({
    success: true,
    customerId: matchedUser._id,
    customerName: matchedUser.name,
    matchScore: matchPercentage,
    qualityScore: matchResult.quality_score ?? null,
    livenessScore: matchResult.liveness_score ?? null,
    latencyMs: matchResult.latency_ms ?? null,
  });
});

const authorizePayment = asyncHandler(async (req, res) => {
  const { sessionId } = req.body;

  const session = await POSSession.findById(sessionId);
  if (!session) {
    throw new AppError("POS Session not found", 404, "SESSION_NOT_FOUND");
  }

  const merchant = await Merchant.findOne({ _id: session.merchantId, ownerUserId: req.userId });
  if (!merchant) {
    throw new AppError("You do not own this POS session", 403, "MERCHANT_SESSION_MISMATCH");
  }

  if (session.status === "AUTHORIZED") {
    const customer = await User.findById(session.identifiedUserId).select("name walletBalance");
    const existingTx = session.transactionId ? await Transaction.findById(session.transactionId).lean() : null;
    return res.status(200).json({
      success: true,
      alreadyAuthorized: true,
      transactionId: existingTx?.transactionId || session.transactionId,
      amount: session.amount,
      customerName: customer?.name || "Customer",
      merchantName: merchant.businessName,
      remainingBalance: customer?.walletBalance ?? 0,
      matchScore: session.matchScore,
    });
  }

  if (session.status !== "IDENTIFIED") {
    throw new AppError("Customer has not been identified on this POS session", 409, "SESSION_NOT_IDENTIFIED");
  }

  if (new Date() > new Date(session.expiresAt)) {
    session.status = "EXPIRED";
    await session.save();
    throw new AppError("POS session has expired", 410, "SESSION_EXPIRED");
  }

  const customer = await User.findById(session.identifiedUserId);
  if (!customer) {
    throw new AppError("Identified customer not found", 404, "CUSTOMER_NOT_FOUND");
  }

  let debitedOnFallback = false;
  let result;
  try {
    result = await runWithOptionalTransaction(
      async (mongoSession) => {
        const opts = mongoSession ? { session: mongoSession } : {};
        const remainingBalance = await walletService.debit(session.identifiedUserId, session.amount, opts);
        if (!mongoSession) debitedOnFallback = true;

        await walletService.creditMerchant(merchant._id, session.amount, opts);

        const created = await Transaction.create(
          [
            {
              payerId: session.identifiedUserId,
              merchantId: merchant._id,
              recipientName: merchant.businessName,
              amount: session.amount,
              type: "POS_PAYMENT",
              category: "Retail",
              status: "SUCCESS",
              authMethod: "PALM",
              matchScore: session.matchScore,
            },
          ],
          opts
        );

        const txDoc = created[0];
        session.status = "AUTHORIZED";
        session.transactionId = txDoc._id;
        await session.save(opts);

        return { remainingBalance, txDoc };
      },
      async () => {
        if (debitedOnFallback) {
          await walletService.credit(session.identifiedUserId, session.amount);
        }
      }
    );
  } catch (err) {
    if (err.code === "INSUFFICIENT_BALANCE") {
      session.status = "CANCELLED";
      await session.save();
    }
    throw err;
  }

  await AuditLog.create({
    userId: session.identifiedUserId,
    action: "POS_PAYMENT_AUTHORIZED",
    details: `Authorized ₹${session.amount} at ${merchant.businessName} (${session.matchScore}% Match)`,
    status: "SUCCESS",
  });

  res.status(200).json({
    success: true,
    transactionId: result.txDoc.transactionId || result.txDoc._id,
    amount: session.amount,
    customerName: customer.name,
    merchantName: merchant.businessName,
    remainingBalance: result.remainingBalance,
    matchScore: session.matchScore,
  });
});

module.exports = {
  createSession,
  identifyPalm,
  authorizePayment,
};
