const express = require("express");
const { protect } = require("../middlewares/authMiddleware");
const {
  createMockInterviewAttempt,
  getMyMockInterviewHistory,
  getMockInterviewAttemptById,
  deleteMockInterviewAttempt,
} = require("../controllers/mockInterviewHistoryController");

const router = express.Router();

router.post("/", protect, createMockInterviewAttempt);
router.get("/", protect, getMyMockInterviewHistory);
router.get("/:id", protect, getMockInterviewAttemptById);
router.delete("/:id", protect, deleteMockInterviewAttempt);

module.exports = router;

