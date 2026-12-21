const express = require("express");
const { getProfile, updateProfile, getActivity, getSessions } = require("../controllers/profileController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authMiddleware, getProfile);
router.put("/", authMiddleware, updateProfile);
router.get("/activity", authMiddleware, getActivity);
router.get("/sessions", authMiddleware, getSessions);

module.exports = router;
