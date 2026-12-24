const AutoPayMandate = require("../models/AutoPayMandate");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const walletService = require("../services/walletService");

function computeNextDate(frequency) {
  const days =
    frequency === "DAILY" ? 1 :
    frequency === "WEEKLY" ? 7 :
    frequency === "QUARTERLY" ? 90 : 30;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

const getAutoPays = async (req, res) => {
  try {
    const mandates = await AutoPayMandate.find({ userId: req.userId }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, mandates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const createAutoPay = async (req, res) => {
  try {
    const { title, amount, billerName, frequency } = req.body;
    const numAmount = Number(amount);
    if (!title?.trim() || !billerName?.trim() || !numAmount || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Title, biller name, and positive amount are required" });
    }
    const freq = ["DAILY", "WEEKLY", "MONTHLY", "QUARTERLY"].includes(frequency) ? frequency : "MONTHLY";
    const mandate = await AutoPayMandate.create({
      userId: req.userId,
      title: title.trim(),
      amount: numAmount,
      billerName: billerName.trim(),
      frequency: freq,
      nextPaymentDate: computeNextDate(freq),
      status: "ACTIVE",
    });
    await AuditLog.create({
      userId: req.userId,
      action: "AUTOPAY_CREATED",
      details: `Scheduled ₹${numAmount} ${freq.toLowerCase()} mandate for ${billerName.trim()}`,
    });
    res.status(201).json({ success: true, mandate });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const toggleAutoPay = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const mandate = await AutoPayMandate.findOneAndUpdate(
      { _id: id, userId: req.userId },
      { status },
      { new: true }
    );
    if (!mandate) {
      return res.status(404).json({ success: false, message: "AutoPay mandate not found" });
    }
    res.json({ success: true, mandate });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const executeAutoPay = async (req, res) => {
  try {
    const mandate = await AutoPayMandate.findOne({ _id: req.params.id, userId: req.userId });
    if (!mandate) {
      return res.status(404).json({ success: false, message: "AutoPay mandate not found" });
    }
    if (mandate.status !== "ACTIVE") {
      return res.status(400).json({ success: false, message: "Resume this mandate before executing payment" });
    }

    const newBalance = await walletService.debit(req.userId, mandate.amount);

    const transaction = await Transaction.create({
      payerId: req.userId,
      recipientName: `${mandate.billerName} (AutoPay)`,
      amount: mandate.amount,
      type: "BILL_PAYMENT",
      category: "AutoPay",
      note: mandate.title,
      status: "SUCCESS",
      authMethod: null,
    });

    mandate.lastPaidAt = new Date();
    mandate.nextPaymentDate = computeNextDate(mandate.frequency);
    await mandate.save();

    await AuditLog.create({
      userId: req.userId,
      action: "AUTOPAY_EXECUTED",
      details: `Executed AutoPay ₹${mandate.amount} for ${mandate.billerName}`,
    });

    res.json({ success: true, mandate, balance: newBalance, transaction });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message, code: error.code });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

const deleteAutoPay = async (req, res) => {
  try {
    const deleted = await AutoPayMandate.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: "AutoPay mandate not found" });
    }
    res.json({ success: true, message: "AutoPay mandate deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getAutoPays, createAutoPay, toggleAutoPay, executeAutoPay, deleteAutoPay };
