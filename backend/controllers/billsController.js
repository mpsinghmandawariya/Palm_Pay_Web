const bcrypt = require("bcryptjs");
const Biller = require("../models/Biller");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const walletService = require("../services/walletService");
const { runWithOptionalTransaction } = require("../utils/runAtomicTransfer");

const DEFAULT_BILLERS = [
  { billerId: "MOB-AIRTEL", name: "Airtel Prepaid & Postpaid", category: "Mobile", icon: "Smartphone", sampleConsumerNumber: "9876543210" },
  { billerId: "MOB-JIO", name: "Jio Infocomm Telecom", category: "Mobile", icon: "Smartphone", sampleConsumerNumber: "9812345670" },
  { billerId: "MOB-VI", name: "Vi (Vodafone Idea)", category: "Mobile", icon: "Smartphone", sampleConsumerNumber: "9988776655" },
  { billerId: "ELEC-BESCOM", name: "BESCOM Bangalore Electricity", category: "Electricity", icon: "Zap", sampleConsumerNumber: "1009283741" },
  { billerId: "ELEC-TATA", name: "Tata Power Distribution", category: "Electricity", icon: "Zap", sampleConsumerNumber: "9001122334" },
  { billerId: "WATER-BWSSB", name: "BWSSB Metropolitan Water", category: "Water", icon: "Droplets", sampleConsumerNumber: "WTR-442109" },
  { billerId: "DTH-TATA", name: "Tata Play DTH Network", category: "DTH", icon: "Tv", sampleConsumerNumber: "1098273645" },
  { billerId: "BB-ACT", name: "ACT Fibernet Broadband", category: "Broadband", icon: "Wifi", sampleConsumerNumber: "ACT-778123" },
  { billerId: "FAST-ICICI", name: "ICICI FASTag Recharge", category: "FASTag", icon: "Car", sampleConsumerNumber: "KA01AB1234" },
  { billerId: "GAS-IGL", name: "Indraprastha Piped Gas (IGL)", category: "Gas", icon: "Flame", sampleConsumerNumber: "IGL-550192" },
  { billerId: "CC-HDFC", name: "HDFC Bank Credit Card", category: "CreditCard", icon: "CreditCard", sampleConsumerNumber: "4321XXXXXXXX9821" },
  { billerId: "METRO-DMRC", name: "Metro Smart Card Recharge", category: "Metro", icon: "Train", sampleConsumerNumber: "MRC-8841209" },
  { billerId: "RENT-HOME", name: "Monthly House Rent Pay", category: "Rent", icon: "Home", sampleConsumerNumber: "RENT-BENGALURU" },
];

const getBillers = async (req, res) => {
  try {
    const existing = await Biller.find().lean();
    const existingIds = new Set(existing.map((b) => b.billerId));
    const missing = DEFAULT_BILLERS.filter((b) => !existingIds.has(b.billerId));
    if (missing.length > 0) {
      await Biller.insertMany(missing, { ordered: false }).catch(() => {});
    }
    const billers = await Biller.find().lean();
    res.json({ success: true, billers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const fetchBillPreview = async (req, res) => {
  try {
    const { billerId, consumerNumber } = req.params;
    const cleanNum = (consumerNumber || "").trim();
    if (cleanNum.length < 4) {
      return res.status(400).json({ success: false, message: "Enter a valid consumer / account number" });
    }
    const biller = await Biller.findOne({ billerId }).lean();
    // Deterministic simulated BBPS bill amount from consumer number hash
    const hash = cleanNum.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const dueAmount = 250 + (hash % 15) * 85;
    const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    res.json({
      success: true,
      bill: {
        billerName: biller?.name || billerId,
        category: biller?.category || "Utility",
        consumerNumber: cleanNum,
        customerName: req.user?.name || "Registered Consumer",
        dueAmount,
        dueDate,
        billNumber: `BBPS-${hash}${cleanNum.slice(-4)}`,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const payBill = async (req, res) => {
  try {
    const { billerId, consumerNumber, amount, category, pin } = req.body;
    const billAmount = Number(amount);

    if (!billAmount || billAmount <= 0) {
      return res.status(400).json({ success: false, message: "Please enter a valid bill payment amount" });
    }

    const user = await User.findById(req.userId).select("+pin");
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found" });
    }

    let authMethod = null;
    if (pin) {
      const isMatch = await bcrypt.compare(String(pin), user.pin);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: "Incorrect 4-digit security PIN" });
      }
      authMethod = "PIN";
    }

    const billerDoc = billerId ? await Biller.findOne({ billerId }).lean() : null;
    const billerLabel = billerDoc?.name || billerId || "Utility Biller";

    let debitedOnFallback = false;
    const { remainingBalance, transaction } = await runWithOptionalTransaction(
      async (session) => {
        const opts = session ? { session } : {};
        const bal = await walletService.debit(user._id, billAmount, opts);
        if (!session) debitedOnFallback = true;

        const [txDoc] = await Transaction.create(
          [
            {
              payerId: user._id,
              recipientName: billerLabel,
              recipientPhone: consumerNumber || null,
              amount: billAmount,
              type: "BILL_PAYMENT",
              category: category || billerDoc?.category || "Bills & Utilities",
              note: consumerNumber ? `Consumer: ${consumerNumber}` : "",
              status: "SUCCESS",
              authMethod,
            },
          ],
          opts
        );
        return { remainingBalance: bal, transaction: txDoc };
      },
      async () => {
        if (debitedOnFallback) await walletService.credit(user._id, billAmount);
      }
    );

    await AuditLog.create({
      userId: user._id,
      action: "BILL_PAYMENT_SUCCESS",
      details: `Paid ₹${billAmount.toLocaleString("en-IN")} to ${billerLabel} (${consumerNumber || "N/A"})`,
    });

    res.json({
      success: true,
      message: `Successfully paid ₹${billAmount.toLocaleString("en-IN")} to ${billerLabel}`,
      walletBalance: remainingBalance,
      transaction,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message, code: error.code });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getBillers, fetchBillPreview, payBill };
