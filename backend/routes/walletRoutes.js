const express = require("express");
const { body } = require("express-validator");
const { getWallet, topUp, withdraw } = require("../controllers/walletController");
const authMiddleware = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.get("/", authMiddleware, getWallet);

router.post(
  "/topup",
  authMiddleware,
  [
    body("amount").isFloat({ gt: 0, lte: 500000 }).withMessage("Top-up amount must be between ₹1 and ₹5,00,000"),
    validateRequest,
  ],
  topUp
);

router.post(
  "/top-up",
  authMiddleware,
  [
    body("amount").isFloat({ gt: 0, lte: 500000 }).withMessage("Top-up amount must be between ₹1 and ₹5,00,000"),
    validateRequest,
  ],
  topUp
);

router.post(
  "/withdraw",
  authMiddleware,
  [
    body("amount").isFloat({ gt: 0, lte: 500000 }).withMessage("Withdrawal amount must be between ₹1 and ₹5,00,000"),
    body("pin").optional().isLength({ min: 4, max: 4 }).isNumeric().withMessage("PIN must be 4 digits"),
    validateRequest,
  ],
  withdraw
);

module.exports = router;
