const express = require("express");
const {
  getSavings,
  createSavingsGoal,
  contributeSavingsGoal,
  deleteSavingsGoal,
  getRewards,
  revealReward,
} = require("../controllers/savingsRewardsController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
router.get("/savings", authMiddleware, getSavings);
router.post("/savings", authMiddleware, createSavingsGoal);
router.post("/savings/:id/contribute", authMiddleware, contributeSavingsGoal);
router.delete("/savings/:id", authMiddleware, deleteSavingsGoal);
router.get("/rewards", authMiddleware, getRewards);
router.post("/rewards/:id/reveal", authMiddleware, revealReward);

module.exports = router;
