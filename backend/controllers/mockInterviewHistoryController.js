const MockInterviewAttempt = require("../models/MockInterviewAttempt");

function asNumberOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function avg(numbers) {
  const valid = numbers.filter((n) => typeof n === "number" && Number.isFinite(n));
  if (valid.length === 0) return null;
  return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10;
}

// @desc    Save a mock interview attempt (scores + feedback)
// @route   POST /api/mock-interview/history
// @access  Private
const createMockInterviewAttempt = async (req, res) => {
  try {
    const userId = req.user.id;
    const { jobRole, experience, evaluation, conversationHistory, meta } = req.body || {};

    if (!jobRole || !experience) {
      return res.status(400).json({
        success: false,
        message: "jobRole and experience are required",
      });
    }

    if (!evaluation || typeof evaluation !== "object" || Array.isArray(evaluation)) {
      return res.status(400).json({
        success: false,
        message: "evaluation (object) is required",
      });
    }

    const technical = asNumberOrNull(evaluation.technical_score);
    const communication = asNumberOrNull(evaluation.communication_score);
    const problemSolving = asNumberOrNull(evaluation.problem_solving_score);
    const confidence = asNumberOrNull(evaluation.confidence_score);
    const overall = avg([technical, communication, problemSolving, confidence]);

    const attempt = await MockInterviewAttempt.create({
      user: userId,
      jobRole: String(jobRole),
      experience: String(experience),
      evaluation,
      scores: {
        technical,
        communication,
        problemSolving,
        confidence,
        overall,
      },
      summary: {
        hireRecommendation: String(evaluation.hire_recommendation || ""),
        strengths: Array.isArray(evaluation.strengths) ? evaluation.strengths.map(String) : [],
        weaknesses: Array.isArray(evaluation.weaknesses) ? evaluation.weaknesses.map(String) : [],
        improvementSuggestions: Array.isArray(evaluation.improvement_suggestions)
          ? evaluation.improvement_suggestions.map(String)
          : [],
        overallFeedback: String(evaluation.overall_feedback || ""),
      },
      meta: {
        questionCount:
          typeof meta?.questionCount === "number"
            ? meta.questionCount
            : Array.isArray(conversationHistory)
              ? conversationHistory.length
              : null,
      },
    });

    return res.status(201).json({
      success: true,
      attempt,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Failed to save mock interview history",
    });
  }
};

// @desc    Get logged-in user's mock interview history
// @route   GET /api/mock-interview/history
// @access  Private
const getMyMockInterviewHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = Math.min(Number(req.query.limit || 25), 100);
    const page = Math.max(Number(req.query.page || 1), 1);
    const skip = (page - 1) * limit;

    const [attempts, total] = await Promise.all([
      MockInterviewAttempt.find({ user: userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("jobRole experience scores summary meta createdAt"),
      MockInterviewAttempt.countDocuments({ user: userId }),
    ]);

    return res.status(200).json({
      success: true,
      attempts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch mock interview history",
    });
  }
};

// @desc    Get one attempt by id (must belong to user)
// @route   GET /api/mock-interview/history/:id
// @access  Private
const getMockInterviewAttemptById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const attempt = await MockInterviewAttempt.findOne({ _id: id, user: userId });
    if (!attempt) {
      return res.status(404).json({ success: false, message: "Attempt not found" });
    }

    return res.status(200).json({ success: true, attempt });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Failed to fetch attempt" });
  }
};

// @desc    Delete one attempt by id (must belong to user)
// @route   DELETE /api/mock-interview/history/:id
// @access  Private
const deleteMockInterviewAttempt = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const attempt = await MockInterviewAttempt.findOne({ _id: id, user: userId });
    if (!attempt) {
      return res.status(404).json({ success: false, message: "Attempt not found" });
    }

    await attempt.deleteOne();
    return res.status(200).json({ success: true, message: "Attempt deleted" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Failed to delete attempt" });
  }
};

module.exports = {
  createMockInterviewAttempt,
  getMyMockInterviewHistory,
  getMockInterviewAttemptById,
  deleteMockInterviewAttempt,
};

