// BASE URL

// Configure via Vite env var (recommended for local vs deployed).
// - Local dev default: http://localhost:5000
// - To point to a deployed backend: set VITE_API_BASE_URL in `frontend/.env`
export const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

// API ENDPOINT PATHS
export const API_PATHS = {
  AUTH: {
    REGISTER: '/api/auth/register',               // Signup
    LOGIN: '/api/auth/login',                     // Authenticate user & return JWT token
    GET_PROFILE: '/api/auth/profile',             // Get logged-in user details
    
  },
  IMAGE:{
    UPLOAD_IMAGE: '/api/auth/upload-image',       // Upload profile picture
  },

  AI: {
    GENERATE_QUESTIONS: '/api/ai/generate-questions',   // Generate interview questions and answers using Gemini
    GENERATE_EXPLANATION: '/api/ai/generate-explanation',        // Generate concept explanation using Gemini
  },

  SESSION: {
    CREATE: '/api/sessions/create',                    // Create a new interview session with questions
    GET_ALL: '/api/sessions/my-sessions',              // Get all user sessions
    GET_ONE: (id) => `/api/sessions/${id}`,            // Get session details with questions
    DELETE: (id) => `/api/sessions/${id}`,             // Delete a session
  },

  QUESTION: {
    ADD_TO_SESSION: '/api/questions/add',              // Add more questions to a session
    PIN: (id) => `/api/questions/${id}/pin`,           // Pin or Unpin a question
    UPDATE_NOTE: (id) => `/api/questions/${id}/note`,  // Update/Add a note to a question
  },

  MOCK_INTERVIEW: {
    PARSE_RESUME: '/api/mock-interview/parse-resume',  // Parse PDF resume
    START: '/api/mock-interview/start',                // Start interview - get first question
    FOLLOW_UP: '/api/mock-interview/follow-up',        // Get follow-up question
    EVALUATE: '/api/mock-interview/evaluate',          // Get final evaluation
  },

  MOCK_INTERVIEW_HISTORY: {
    CREATE: "/api/mock-interview/history",
    GET_ALL: "/api/mock-interview/history",
    GET_ONE: (id) => `/api/mock-interview/history/${id}`,
    DELETE: (id) => `/api/mock-interview/history/${id}`,
  },
};