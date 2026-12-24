const SavingsGoal = require("../models/SavingsGoal");
const Reward = require("../models/Reward");
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const walletService = require("../services/walletService");
const { runWithOptionalTransaction } = require("../utils/runAtomicTransfer");

const getSavings = async (req, res) => {
  try {
    const goals = await SavingsGoal.find({ userId: req.userId }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, goals });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const createSavingsGoal = async (req, res) => {
  try {
    const { title, targetAmount, deadline, category } = req.body;
    const numTarget = Number(targetAmount);
    if (!title?.trim() || !numTarget || numTarget <= 0) {
      return res.status(400).json({ success: false, message: "Goal title and positive target amount are required" });
    }
    const goal = await SavingsGoal.create({
      userId: req.userId,
      title: title.trim(),
      targetAmount: numTarget,
      currentAmount: 0,
      deadline: deadline ? new Date(deadline) : null,
      category: category || "General",
    });
    res.status(201).json({ success: true, goal });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const contributeSavingsGoal = async (req, res) => {
  try {
    const { amount } = req.body;
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Contribution amount must be positive" });
    }

    const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.userId });
    if (!goal) {
      return res.status(404).json({ success: false, message: "Savings goal not found" });
    }

    let debitedOnFallback = false;
    const balance = await runWithOptionalTransaction(
      async (session) => {
        const opts = session ? { session } : {};
        const bal = await walletService.debit(req.userId, numAmount, opts);
        if (!session) debitedOnFallback = true;

        goal.currentAmount = Number(goal.currentAmount || 0) + numAmount;
        await goal.save(opts);

        await Transaction.create(
          [
            {
              payerId: req.userId,
              recipientName: `Savings Pot • ${goal.title}`,
              amount: numAmount,
              type: "TRANSFER",
              category: "Savings",
              status: "SUCCESS",
              authMethod: null,
            },
          ],
          opts
        );
        return bal;
      },
      async () => {
        if (debitedOnFallback) await walletService.credit(req.userId, numAmount);
      }
    );

    await AuditLog.create({
      userId: req.userId,
      action: "SAVINGS_CONTRIBUTION",
      details: `Moved ₹${numAmount.toLocaleString("en-IN")} into "${goal.title}" goal`,
    });

    res.json({ success: true, goal, balance });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message, code: error.code });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

const deleteSavingsGoal = async (req, res) => {
  try {
    const goal = await SavingsGoal.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!goal) {
      return res.status(404).json({ success: false, message: "Savings goal not found" });
    }

    let refunded = 0;
    let balance = null;
    if (Number(goal.currentAmount) > 0) {
      refunded = Number(goal.currentAmount);
      balance = await walletService.credit(req.userId, refunded);
      await Transaction.create({
        payerId: req.userId,
        recipientName: `Goal Refund • ${goal.title}`,
        amount: refunded,
        type: "WALLET_TOPUP",
        category: "Savings",
        status: "SUCCESS",
        authMethod: null,
      });
    }

    res.json({ success: true, refunded, balance });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getRewards = async (req, res) => {
  try {
    let rewards = await Reward.find({ userId: req.userId }).sort({ createdAt: -1 }).lean();
    if (rewards.length === 0) {
      const seedRewards = [
        { userId: req.userId, title: "Palm Pay Welcome Bonus", type: "SCRATCH_CARD", value: 100, isRevealed: false, code: "WELCOME100" },
        { userId: req.userId, title: "Biometric First Scan Reward", type: "SCRATCH_CARD", value: 50, isRevealed: false, code: "PALM50" },
        { userId: req.userId, title: "BBPS Bill Pay Cashback", type: "SCRATCH_CARD", value: 35, isRevealed: false, code: "BILLS35" },
        { userId: req.userId, title: "Zero-Fee P2P Super Card", type: "SCRATCH_CARD", value: 75, isRevealed: false, code: "P2P75" },
      ];
      // Insert and return actual documents WITH MongoDB _id fields
      const inserted = await Reward.insertMany(seedRewards);
      rewards = inserted.map((doc) => doc.toObject());
    }
    res.json({ success: true, rewards });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const revealReward = async (req, res) => {
  try {
    const { id } = req.params;
    // Atomic claim guard: only reveals if isRevealed is currently false
    const reward = await Reward.findOneAndUpdate(
      { _id: id, userId: req.userId, isRevealed: false },
      { isRevealed: true },
      { new: true }
    );

    if (!reward) {
      const existing = await Reward.findOne({ _id: id, userId: req.userId }).lean();
      if (existing) {
        return res.json({ success: true, reward: existing, alreadyRevealed: true });
      }
      return res.status(404).json({ success: false, message: "Reward scratch card not found" });
    }

    let newBalance = null;
    if (Number(reward.value) > 0) {
      newBalance = await walletService.credit(req.userId, Number(reward.value));
      await Transaction.create({
        payerId: req.userId,
        recipientName: `Cashback • ${reward.title}`,
        amount: Number(reward.value),
        type: "CASHBACK",
        category: "Rewards",
        status: "SUCCESS",
        authMethod: null,
      });
      await AuditLog.create({
        userId: req.userId,
        action: "REWARD_CASHBACK_CREDITED",
        details: `Credited ₹${reward.value} cashback from "${reward.title}"`,
      });
    }

    res.json({ success: true, reward, balance: newBalance });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getSavings,
  createSavingsGoal,
  contributeSavingsGoal,
  deleteSavingsGoal,
  getRewards,
  revealReward,
};
