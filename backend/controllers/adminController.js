const User = require("../models/User");
const Transaction = require("../models/Transaction");
const FraudAlert = require("../models/FraudAlert");
const AuditLog = require("../models/AuditLog");
const PalmProfile = require("../models/PalmProfile");

const getAdminDashboardMetrics = async (req, res) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      totalTransactions,
      palmProfiles,
      fraudAlerts,
      auditLogs,
      users,
      recentTxs,
    ] = await Promise.all([
      User.countDocuments(),
      Transaction.countDocuments(),
      PalmProfile.countDocuments(),
      FraudAlert.find().sort({ createdAt: -1 }).limit(15).lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(20).lean(),
      User.find().select("name email phone walletBalance palmRegistered role createdAt").sort({ createdAt: -1 }).limit(25).lean(),
      Transaction.find({ createdAt: { $gte: sevenDaysAgo }, status: "SUCCESS" }).select("amount createdAt").lean(),
    ]);

    // Build 7-day volume series
    const volumeMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      volumeMap.set(key, {
        date: key,
        label: d.toLocaleDateString("en-IN", { weekday: "short" }),
        volume: 0,
        count: 0,
      });
    }
    for (const tx of recentTxs) {
      const key = new Date(tx.createdAt).toISOString().slice(0, 10);
      if (volumeMap.has(key)) {
        const entry = volumeMap.get(key);
        entry.volume += Number(tx.amount || 0);
        entry.count += 1;
      }
    }

    res.json({
      success: true,
      metrics: {
        totalUsers,
        totalTransactions,
        palmProfiles,
        activeFraudAlerts: fraudAlerts.length,
      },
      volumeSeries: Array.from(volumeMap.values()),
      users,
      fraudAlerts,
      auditLogs,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = { getAdminDashboardMetrics };
