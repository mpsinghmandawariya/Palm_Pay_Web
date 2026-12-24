const express = require("express");
const {
  getProfile,
  updateProfile,
  changePin,
  changePassword,
  getActivity,
  getSessions,
} = require("../controllers/profileController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authMiddleware, getProfile);
router.put("/", authMiddleware, updateProfile);
router.put("/pin", authMiddleware, changePin);
router.put("/password", authMiddleware, changePassword);
router.get("/activity", authMiddleware, getActivity);
router.get("/sessions", authMiddleware, getSessions);

module.exports = router;
