const PalmProfile = require("../models/PalmProfile");
const User = require("../models/User");
const VerificationAttempt = require("../models/VerificationAttempt");
const AuditLog = require("../models/AuditLog");
const mlService = require("../services/mlService");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

const recordConsent = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.userId,
    { consentGivenAt: new Date() },
    { new: true }
  );

  await AuditLog.create({
    userId: req.userId,
    action: "BIOMETRIC_CONSENT",
    details: "User granted explicit BIPA & GDPR biometric consent",
    status: "SUCCESS",
  });

  res.status(200).json({
    success: true,
    message: "Biometric consent recorded successfully",
    consentGivenAt: user.consentGivenAt,
  });
});

const analyzePalm = asyncHandler(async (req, res) => {
  const { image } = req.body;
  const result = await mlService.analyze(image, req.requestId);
  res.status(200).json({
    success: true,
    ...result,
  });
});

const registerPalm = asyncHandler(async (req, res) => {
  const { image } = req.body;
  const requestId = req.requestId;

  const userForConsent = await User.findById(req.userId).select("consentGivenAt");
  if (!userForConsent || !userForConsent.consentGivenAt) {
    throw new AppError(
      "Biometric consent is required before palm registration. Please provide consent first.",
      403,
      "CONSENT_REQUIRED"
    );
  }

  let mlResult;
  try {
    mlResult = await mlService.register(image, requestId);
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
      context: "REGISTER",
      outcome: mappedOutcome,
    });
    throw err;
  }

  await PalmProfile.findOneAndUpdate(
    { userId: req.userId },
    {
      userId: req.userId,
      embedding: mlResult.embedding,
      qualityScore: mlResult.qualityScore,
      livenessScore: mlResult.livenessScore,
      registeredAt: new Date(),
    },
    { upsert: true, new: true, runValidators: true }
  );

  await User.findByIdAndUpdate(req.userId, {
    palmRegistered: true,
  });

  await Promise.all([
    VerificationAttempt.create({
      userId: req.userId,
      context: "REGISTER",
      outcome: "SUCCESS",
      score: mlResult.qualityScore,
    }),
    AuditLog.create({
      userId: req.userId,
      action: "PALM_ENROLLED",
      details: `Enrolled 1280-d palm template (Quality: ${Math.round((mlResult.qualityScore || 0) * 100)}%, Liveness: ${Math.round((mlResult.livenessScore || 0) * 100)}%)`,
      status: "SUCCESS",
    }),
  ]);

  res.status(201).json({
    success: true,
    qualityScore: mlResult.qualityScore,
    qualityHint: mlResult.qualityHint,
    livenessScore: mlResult.livenessScore,
    handedness: mlResult.handedness,
    latencyMs: mlResult.latencyMs,
  });
});

const getPalmStatus = asyncHandler(async (req, res) => {
  const profile = await PalmProfile.findOne({ userId: req.userId });
  const user = await User.findById(req.userId);

  if (!profile) {
    return res.status(200).json({
      success: true,
      registered: false,
      consentGivenAt: user?.consentGivenAt || null,
    });
  }

  res.status(200).json({
    success: true,
    registered: true,
    qualityScore: profile.qualityScore,
    livenessScore: profile.livenessScore,
    registeredAt: profile.registeredAt,
    updatedAt: profile.updatedAt,
    consentGivenAt: user?.consentGivenAt || null,
  });
});

const deletePalm = asyncHandler(async (req, res) => {
  await PalmProfile.findOneAndDelete({ userId: req.userId });
  await User.findByIdAndUpdate(req.userId, { palmRegistered: false });
  await AuditLog.create({
    userId: req.userId,
    action: "PALM_TEMPLATE_ERASED",
    details: "Permanently deleted 1280-d palm biometric template (GDPR Art. 17)",
    status: "SUCCESS",
  });

  res.status(200).json({
    success: true,
    message: "Palm biometric template permanently deleted",
  });
});

module.exports = {
  recordConsent,
  analyzePalm,
  registerPalm,
  getPalmStatus,
  deletePalm,
};
