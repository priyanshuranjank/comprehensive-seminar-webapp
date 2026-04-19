# LastMomentPrep-AI

LastMomentPrep-AI is a full-stack AI-powered interview preparation platform built to streamline last-minute technical revision and mock interview practice.  
It combines a modern React frontend with a Node.js backend to generate role-specific interview questions, explain concepts, and run adaptive mock interviews with automated evaluation.

## Frontend Technology

- **Framework & Build**: React 19 with Vite 6 (ESM-based fast development and optimized production builds).
- **Routing**: `react-router-dom` for client-side route management across auth, dashboard, interview prep, and mock interview modules.
- **Styling & UI**: Tailwind CSS 4, custom component architecture, `react-icons`, and `framer-motion` for responsive and animated UX.
- **State & Auth Context**: React Context API (`UserContext`) for global user/session state and token-driven authenticated flows.
- **API Layer**: Centralized Axios instance with request/response interceptors, bearer token injection, timeout handling, and global error handling.
- **User Experience Enhancements**: `react-hot-toast` notifications, `moment` date formatting, and markdown rendering via `react-markdown` + `remark-gfm`.
- **Voice Interaction**: `react-speech-recognition` integration for speech-to-text answers during mock interview rounds.

## Backend Technology

- **Runtime & Server**: Node.js with Express 5 REST APIs organized via modular routes, controllers, and middlewares.
- **Database**: MongoDB with Mongoose ODM schemas/models for users, interview sessions, questions, and mock interview history.
- **Authentication & Security**: JWT-based auth (`jsonwebtoken`), password hashing with `bcryptjs`, and route protection middleware (`protect`).
- **File Handling**: `multer` middleware for uploads (profile images and resume PDFs), static file serving via Express, and controlled file-type limits.
- **Resume Processing**: `pdf-parse` pipeline to extract structured text from uploaded resumes before interview generation.
- **AI Integration**: Groq SDK with LLaMA 3.3 70B model for:
  - interview question generation,
  - concept explanation,
  - dynamic follow-up questioning,
  - final performance evaluation.
- **Reliability Logic**: JSON extraction/validation layer with retry mechanisms for robust handling of LLM output formatting issues.

## Project Architecture (Technical Overview)

The system follows a **decoupled client-server architecture**:
- The frontend consumes versioned REST endpoints (`/api/...`) through a centralized API path contract.
- The backend enforces authentication, validates payloads, and orchestrates database + AI workflows.
- Interview artifacts (scores, strengths, weaknesses, recommendations, metadata) are normalized and persisted for history analytics and retrieval.

In short, this project demonstrates a practical **AI + MERN-style application design** with authenticated workflows, prompt-driven generation, structured persistence, and interactive interview simulation.