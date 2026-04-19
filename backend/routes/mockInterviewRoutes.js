const express = require("express");
const { protect } = require("../middlewares/authMiddleware");
const uploadPDF = require("../middlewares/pdfUploadMiddleware");
const {
  parseResume,
  startInterview,
  getFollowUpQuestion,
  evaluateInterview,
} = require("../controllers/mockInterviewController");

const router = express.Router();

// Parse PDF resume
router.post("/parse-resume", protect, uploadPDF.single("resume"), parseResume);

// Start interview - Get first question
router.post("/start", protect, startInterview);

// Get follow-up question
router.post("/follow-up", protect, getFollowUpQuestion);

// Get final evaluation
router.post("/evaluate", protect, evaluateInterview);

module.exports = router;
