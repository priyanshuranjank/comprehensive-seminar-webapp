const mongoose = require("mongoose");

const connectDB = async () => {
  // Prefer project-local .env's M_URL to avoid being overridden by a
  // machine/user-level MONGODB_URI environment variable.
  const uri = process.env.M_URL || process.env.MONGODB_URI;
  if (!uri) {
    console.error(
      "Error: MongoDB URI is missing. Set MONGODB_URI or M_URL in your .env file."
    );
    process.exit(1);
  }
  try {
    await mongoose.connect(uri, {});
    console.log("MongoDB connected");
  } catch (err) {
    console.error("Error connecting to MongoDB:", err);
    process.exit(1);
  }
};

module.exports = connectDB;
