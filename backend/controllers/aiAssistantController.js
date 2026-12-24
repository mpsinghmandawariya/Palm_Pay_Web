const Transaction = require("../models/Transaction");
const AutoPayMandate = require("../models/AutoPayMandate");
const SavingsGoal = require("../models/SavingsGoal");
const User = require("../models/User");

const INFLOW_TYPES = new Set(["WALLET_TOPUP", "RECEIVED", "CASHBACK"]);

const processAiQuery = async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ success: false, message: "Query text is required" });
    }

    const lowerQuery = query.toLowerCase();

    if (
      lowerQuery.includes("pin") ||
      lowerQuery.includes("password") ||
      lowerQuery.includes("otp") ||
      lowerQuery.includes("secret")
    ) {
      return res.json({
        success: true,
        answer:
          "🔒 Security Alert: For your protection, I cannot disclose or handle sensitive PINs, passwords, or authentication secrets.",
      });
    }

    const [user, transactions] = await Promise.all([
      User.findById(req.userId).select("walletBalance palmRegistered name").lean(),
      Transaction.find({
        $or: [
          { payerId: req.userId, type: { $ne: "RECEIVED" } },
          { recipientUserId: req.userId, type: "RECEIVED" },
        ],
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const outgoing = transactions.filter((t) => !INFLOW_TYPES.has(t.type) && t.status === "SUCCESS");
    const inflows = transactions.filter((t) => INFLOW_TYPES.has(t.type) && t.status === "SUCCESS");

    if (lowerQuery.includes("balance") || lowerQuery.includes("wallet")) {
      return res.json({
        success: true,
        answer: `Your current Palm Pay wallet balance is ₹${Number(user?.walletBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}. Palm ID is ${user?.palmRegistered ? "Active ✓" : "not enrolled yet"}.`,
      });
    }

    if (lowerQuery.includes("largest") || lowerQuery.includes("highest") || lowerQuery.includes("biggest")) {
      if (outgoing.length === 0) {
        return res.json({ success: true, answer: "You don't have any outgoing payments recorded yet." });
      }
      const maxTx = outgoing.reduce((max, item) => (item.amount > max.amount ? item : max), outgoing[0]);
      return res.json({
        success: true,
        answer: `Your largest outgoing expense was ₹${maxTx.amount.toLocaleString("en-IN")} to ${maxTx.recipientName} on ${new Date(maxTx.createdAt).toLocaleDateString("en-IN")}.`,
      });
    }

    if (lowerQuery.includes("spend") || lowerQuery.includes("total") || lowerQuery.includes("month") || lowerQuery.includes("breakdown")) {
      const totalSpent = outgoing.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      const totalInflow = inflows.reduce((sum, t) => sum + Number(t.amount || 0), 0);
      return res.json({
        success: true,
        answer: `Across ${outgoing.length} outgoing transactions you spent ₹${totalSpent.toLocaleString("en-IN")}, and received ₹${totalInflow.toLocaleString("en-IN")} in top-ups, transfers & cashback.`,
      });
    }

    if (lowerQuery.includes("next payment") || lowerQuery.includes("autopay") || lowerQuery.includes("bill")) {
      const mandates = await AutoPayMandate.find({ userId: req.userId, status: "ACTIVE" }).lean();
      if (mandates.length === 0) {
        return res.json({ success: true, answer: "You have no active AutoPay mandates scheduled." });
      }
      const nextM = mandates[0];
      return res.json({
        success: true,
        answer: `You have ${mandates.length} active AutoPay mandate(s). Next up: ₹${nextM.amount.toLocaleString("en-IN")} for ${nextM.title} (${nextM.billerName}) on ${new Date(nextM.nextPaymentDate).toLocaleDateString("en-IN")}.`,
      });
    }

    if (lowerQuery.includes("saving") || lowerQuery.includes("goal") || lowerQuery.includes("cashback")) {
      const goals = await SavingsGoal.find({ userId: req.userId }).lean();
      const savedTotal = goals.reduce((s, g) => s + Number(g.currentAmount || 0), 0);
      const cashbackTotal = inflows
        .filter((t) => t.type === "CASHBACK")
        .reduce((s, t) => s + Number(t.amount || 0), 0);
      return res.json({
        success: true,
        answer: `You have ₹${savedTotal.toLocaleString("en-IN")} saved across ${goals.length} goal(s) and ₹${cashbackTotal.toLocaleString("en-IN")} earned in cashback rewards.`,
      });
    }

    if (transactions.length > 0) {
      const latest = transactions[0];
      return res.json({
        success: true,
        answer: `Your latest activity was ₹${latest.amount.toLocaleString("en-IN")} (${latest.recipientName}) • Balance: ₹${Number(user?.walletBalance || 0).toLocaleString("en-IN")}. Ask about your spending, balance, savings, or AutoPay bills!`,
      });
    }

    return res.json({
      success: true,
      answer:
        "I am your Palm Pay AI Financial Assistant. Ask me about your wallet balance, monthly spending, largest expenses, savings goals, or upcoming AutoPay bills!",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { processAiQuery };
