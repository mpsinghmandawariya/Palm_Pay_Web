const express = require("express");
const { getRequests, createRequest, payRequest, declineRequest } = require("../controllers/requestController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authMiddleware, getRequests);
router.post("/", authMiddleware, createRequest);
router.post("/:id/pay", authMiddleware, payRequest);
router.post("/:id/decline", authMiddleware, declineRequest);

module.exports = router;
