const express = require("express");
const { getBillers, fetchBillPreview, payBill } = require("../controllers/billsController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
router.get("/", authMiddleware, getBillers);
router.get("/fetch/:billerId/:consumerNumber", authMiddleware, fetchBillPreview);
router.post("/pay", authMiddleware, payBill);

module.exports = router;
