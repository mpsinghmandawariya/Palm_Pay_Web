const User = require("../models/User");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const AuditLog = require("../models/AuditLog");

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
    if (cleanPhone.length === 10) {
      // Check if phone already taken by another user
      const existing = await User.findOne({ phone: cleanPhone, _id: { $ne: req.userId } });
      if (existing) {
        throw new AppError("This mobile number is already in use by another account", 409, "PHONE_ALREADY_EXISTS");
      }
      updates.phone = cleanPhone;
    }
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

const getActivity = asyncHandler(async (req, res) => {
  const logs = await AuditLog.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    logs: logs.map((log) => ({
      id: log._id,
      action: log.action,
      details: log.details,
      createdAt: log.createdAt,
    })),
  });
});

const getSessions = asyncHandler(async (req, res) => {
  // Return the current authenticated session as the active device session.
  // In production this would be backed by a real session/token store.
  res.status(200).json({
    success: true,
    sessions: [
      {
        id: req.requestId || "current",
        device: "Current Device",
        location: "Unknown",
        lastActive: new Date().toISOString(),
        isCurrent: true,
      },
    ],
  });
});

module.exports = {
  getProfile,
  updateProfile,
  getActivity,
  getSessions,
};