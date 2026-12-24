const express = require("express");
const { getMerchantDetails, activateMerchant, settleMerchant } = require("../controllers/merchantController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
router.get("/", authMiddleware, getMerchantDetails);
router.post("/activate", authMiddleware, activateMerchant);
router.post("/settle", authMiddleware, settleMerchant);

module.exports = router;
