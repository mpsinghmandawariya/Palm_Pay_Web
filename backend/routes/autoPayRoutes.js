const express = require("express");
const {
  getAutoPays,
  createAutoPay,
  toggleAutoPay,
  executeAutoPay,
  deleteAutoPay,
} = require("../controllers/autoPayController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();
router.get("/", authMiddleware, getAutoPays);
router.post("/", authMiddleware, createAutoPay);
router.patch("/:id", authMiddleware, toggleAutoPay);
router.post("/:id/execute", authMiddleware, executeAutoPay);
router.delete("/:id", authMiddleware, deleteAutoPay);

module.exports = router;
