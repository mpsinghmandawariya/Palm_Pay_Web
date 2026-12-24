const Merchant = require("../models/Merchant");
const Transaction = require("../models/Transaction");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");
const walletService = require("../services/walletService");

const getMerchantDetails = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found" });
    }

    let merchant = await Merchant.findOne({ ownerUserId: req.userId });
    if (!merchant && (user.role === "merchant" || user.role === "admin")) {
      merchant = await Merchant.create({
        ownerUserId: req.userId,
        businessName: `${user.name}'s Store`,
        category: "Retail & Commerce",
        settlementAccount: "HDFC Bank (A/C **9821)",
        walletBalance: 0,
      });
    }

    if (!merchant) {
      return res.json({
        success: true,
        isMerchantActive: false,
        merchant: null,
        sales: [],
      });
    }

    if (!merchant.merchantQrCode) {
      merchant.merchantQrCode = `PALM-POS-${merchant._id.toString().slice(-6).toUpperCase()}`;
      await merchant.save();
    }

    const sales = await Transaction.find({ merchantId: merchant._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const totalSalesVolume = sales
      .filter((s) => s.status === "SUCCESS")
      .reduce((sum, s) => sum + Number(s.amount || 0), 0);

    res.json({
      success: true,
      isMerchantActive: user.role === "merchant" || user.role === "admin",
      merchant: {
        ...merchant.toObject(),
        totalSalesVolume,
      },
      sales,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const activateMerchant = async (req, res) => {
  try {
    const { businessName, category, settlementAccount } = req.body;
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found" });
    }

    if (user.role === "user") {
      user.role = "merchant";
      await user.save();
    }

    let merchant = await Merchant.findOne({ ownerUserId: req.userId });
    if (!merchant) {
      merchant = await Merchant.create({
        ownerUserId: req.userId,
        businessName: businessName?.trim() || `${user.name}'s Store`,
        category: category?.trim() || "Retail & Commerce",
        settlementAccount: settlementAccount?.trim() || "HDFC Bank (A/C **9821)",
        walletBalance: 0,
      });
      merchant.merchantQrCode = `PALM-POS-${merchant._id.toString().slice(-6).toUpperCase()}`;
      await merchant.save();
    } else {
      if (businessName?.trim()) merchant.businessName = businessName.trim();
      if (category?.trim()) merchant.category = category.trim();
      if (settlementAccount?.trim()) merchant.settlementAccount = settlementAccount.trim();
      if (!merchant.merchantQrCode) {
        merchant.merchantQrCode = `PALM-POS-${merchant._id.toString().slice(-6).toUpperCase()}`;
      }
      await merchant.save();
    }

    await AuditLog.create({
      userId: req.userId,
      action: "MERCHANT_ACTIVATED",
      details: `Activated Merchant POS store "${merchant.businessName}"`,
    });

    res.status(200).json({
      success: true,
      message: "Merchant POS store activated!",
      role: user.role,
      merchant,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const settleMerchant = async (req, res) => {
  try {
    const merchant = await Merchant.findOne({ ownerUserId: req.userId });
    if (!merchant) {
      return res.status(404).json({ success: false, message: "Merchant store not found" });
    }

    const amount = Number(merchant.walletBalance || 0);
    if (amount <= 0) {
      return res.status(400).json({ success: false, message: "No pending merchant balance to settle" });
    }

    const updatedMerchant = await Merchant.findOneAndUpdate(
      { _id: merchant._id, walletBalance: { $gte: amount } },
      { $inc: { walletBalance: -amount } },
      { new: true }
    );
    if (!updatedMerchant) {
      return res.status(409).json({ success: false, message: "Settlement already in progress" });
    }

    const userBalance = await walletService.credit(req.userId, amount);
    await Transaction.create({
      payerId: req.userId,
      merchantId: merchant._id,
      recipientName: `POS Settlement • ${merchant.businessName}`,
      amount,
      type: "WALLET_TOPUP",
      category: "Merchant Settlement",
      status: "SUCCESS",
      authMethod: null,
    });
    await AuditLog.create({
      userId: req.userId,
      action: "MERCHANT_SETTLED",
      details: `Settled ₹${amount.toLocaleString("en-IN")} from "${merchant.businessName}" to wallet`,
    });

    res.json({
      success: true,
      settledAmount: amount,
      userBalance,
      merchant: updatedMerchant,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getMerchantDetails, activateMerchant, settleMerchant };
