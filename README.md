# KaamSaathi
Voice-first work & wage tracker (React + Tailwind, Node/Express, MongoDB, JWT, Whisper).
## Run
1. `cd server && cp .env.example .env` (set JWT_SECRET, MONGO_URI, optional OPENAI_API_KEY) → `npm i && npm run seed && npm start`
2. `cd client && npm i && npm run dev` → http://localhost:5173
Demo logins (password in brackets): Worker 9000000003 (worker123), Supervisor 9000000002 (sup123), Admin 9000000001 (admin123)
Without OPENAI_API_KEY the Voice tab shows a clearly labeled DEMO MODE (sample transcripts, rule-based parser; no real speech recognition).
# Kaam-Saathi---AI
