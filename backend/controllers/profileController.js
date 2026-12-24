const bcrypt = require("bcryptjs");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

function parseDeviceLabel(userAgent = "") {
  const ua = String(userAgent);
  let browser = "Web Browser";
  if (ua.includes("Edg/")) browser = "Microsoft Edge";
  else if (ua.includes("Chrome/")) browser = "Google Chrome";
  else if (ua.includes("Firefox/")) browser = "Mozilla Firefox";
  else if (ua.includes("Safari/")) browser = "Apple Safari";

  let os = "Desktop";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS")) os = "macOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";

  return `${browser} on ${os}`;
}

const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  res.status(200).json({
    success: true,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar || "",
      walletBalance: user.walletBalance,
      palmRegistered: user.palmRegistered,
      consentGivenAt: user.consentGivenAt,
      role: user.role,
      createdAt: user.createdAt,
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, avatar } = req.body;

  const updates = {};
  if (name && name.trim()) {
    updates.name = name.trim();
  }
  if (phone && phone.trim()) {
    const cleanPhone = phone.trim().replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      throw new AppError("Phone must be a valid 10-digit mobile number", 400, "VALIDATION_ERROR");
    }
    const existing = await User.findOne({ phone: cleanPhone, _id: { $ne: req.userId } });
    if (existing) {
      throw new AppError("This mobile number is already in use by another account", 409, "PHONE_ALREADY_EXISTS");
    }
    updates.phone = cleanPhone;
  }
  if (avatar !== undefined) {
    updates.avatar = avatar;
  }

  const user = await User.findByIdAndUpdate(req.userId, updates, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  await AuditLog.create({
    userId: req.userId,
    action: "PROFILE_UPDATED",
    details: "Updated account profile details",
  });

  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar || "",
      walletBalance: user.walletBalance,
      palmRegistered: user.palmRegistered,
      role: user.role,
    },
  });
});

const changePin = asyncHandler(async (req, res) => {
  const { currentPin, newPin } = req.body;
  if (!/^\d{4}$/.test(String(currentPin || "")) || !/^\d{4}$/.test(String(newPin || ""))) {
    throw new AppError("Both current and new PINs must be 4 numeric digits", 400, "VALIDATION_ERROR");
  }
  if (currentPin === newPin) {
    throw new AppError("New PIN must differ from current PIN", 400, "VALIDATION_ERROR");
  }

  const user = await User.findById(req.userId).select("+pin");
  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  const matches = await bcrypt.compare(String(currentPin), user.pin);
  if (!matches) {
    throw new AppError("Current security PIN is incorrect", 401, "INCORRECT_PIN");
  }

  const salt = await bcrypt.genSalt(10);
  user.pin = await bcrypt.hash(String(newPin), salt);
  await user.save();

  await AuditLog.create({
    userId: req.userId,
    action: "PIN_CHANGED",
    details: "4-digit payment PIN updated",
  });

  res.status(200).json({
    success: true,
    message: "Security PIN updated successfully",
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || String(newPassword).length < 6) {
    throw new AppError("New password must be at least 6 characters", 400, "VALIDATION_ERROR");
  }

  const user = await User.findById(req.userId).select("+passwordHash");
  if (!user) {
    throw new AppError("User account not found", 404, "USER_NOT_FOUND");
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError("Current password is incorrect", 401, "INVALID_CREDENTIALS");
  }

  const salt = await bcrypt.genSalt(10);
  user.passwordHash = await bcrypt.hash(newPassword, salt);
  await user.save();

  await AuditLog.create({
    userId: req.userId,
    action: "PASSWORD_CHANGED",
    details: "Account login password updated",
  });

  res.status(200).json({
    success: true,
    message: "Password updated successfully",
  });
});

const getActivity = asyncHandler(async (req, res) => {
  const logs = await AuditLog.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    logs: logs.map((log) => ({
      id: log._id,
      _id: log._id,
      action: log.action,
      details: log.details,
      status: log.status || "SUCCESS",
      createdAt: log.createdAt,
    })),
  });
});

const getSessions = asyncHandler(async (req, res) => {
  const device = parseDeviceLabel(req.headers["user-agent"]);
  const ip = (req.headers["x-forwarded-for"] || req.ip || "127.0.0.1").toString().split(",")[0].trim();
  res.status(200).json({
    success: true,
    sessions: [
      {
        id: req.requestId || "current",
        device,
        location: ip === "::1" || ip === "127.0.0.1" ? "Localhost (Verified)" : ip,
        lastActive: "Active now",
        isCurrent: true,
      },
    ],
  });
});

module.exports = {
  getProfile,
  updateProfile,
  changePin,
  changePassword,
  getActivity,
  getSessions,
};
