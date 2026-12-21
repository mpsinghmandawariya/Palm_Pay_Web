const Merchant = require("../models/Merchant");
const Transaction = require("../models/Transaction");
const User = require("../models/User");

const getMerchantDetails = async (req, res) => {
  try {
    // Merchant model uses ownerUserId (not userId)
    let merchant = await Merchant.findOne({ ownerUserId: req.userId }).lean();
    if (!merchant) {
      const user = await User.findById(req.userId);
      if (!user) {
        return res.status(404).json({ success: false, message: "User account not found" });
      }
      merchant = await Merchant.create({
        ownerUserId: req.userId,
        businessName: `${user.name}'s Store`,
        category: "Retail & Commerce",
        merchantQrCode: `PALM-QR-${req.userId}`,
        totalSalesVolume: 0,
      });
    }

    const sales = await Transaction.find({ merchantId: merchant._id }).lean();

    res.json({
      success: true,
      merchant,
      sales,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getMerchantDetails };
