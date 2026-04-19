const mongoose = require("mongoose");

const MockInterviewAttemptSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    jobRole: {
      type: String,
      required: true,
      trim: true,
    },
    experience: {
      type: String,
      required: true,
      trim: true,
    },
    // Store the raw evaluation for future UI improvements.
    evaluation: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    // Normalized fields to make comparison simple.
    scores: {
      technical: { type: Number, default: null },
      communication: { type: Number, default: null },
      problemSolving: { type: Number, default: null },
      confidence: { type: Number, default: null },
      overall: { type: Number, default: null },
    },
    summary: {
      hireRecommendation: { type: String, default: "" },
      strengths: { type: [String], default: [] },
      weaknesses: { type: [String], default: [] },
      improvementSuggestions: { type: [String], default: [] },
      overallFeedback: { type: String, default: "" },
    },
    meta: {
      questionCount: { type: Number, default: null },
    },
  },
  { timestamps: true }
);

MockInterviewAttemptSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("MockInterviewAttempt", MockInterviewAttemptSchema);

