# SpeakPulse — Real-Time Voice Pitch, Interview & Demo Coach

SpeakPulse listens to your live voice (or runs an interactive simulated voice demo), measures speaking pace (WPM), catches verbal fillers and hedge phrases, verifies narrative structure, and rewrites your script into a crisp, high-impact delivery — **with zero required API keys**.

## 1-Command Docker Quickstart

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.

- **No `.env` file required:** Starts cleanly out of the box without any secret keys.
- **Zero-key Local Speech & Rubric Engine:** Shows `API Key Not Set (Local Engine Active)` in the header and runs full scoring, filler highlighting, structure checks, and script tightening locally.
- **Optional Cloud AI Enhancement:** Copy `.env.example` to `.env` and add `GEMINI_API_KEY` or `OPENAI_API_KEY` to enable optional LLM critique with automatic fallback to the local engine if keys are missing, rate-limited, or disabled.

## Features

- **Live Voice Studio:** Browser Web Speech API (`SpeechRecognition`) + Web Audio API 60fps canvas waveform visualizer.
- **1-Click Voice Simulator:** Test the full real-time flow without a microphone using built-in spoken scenarios (`Startup Pitch`, `Interview STAR`, `Product Demo`).
- **Instant Coaching Breakdown:**
  - Overall score (0–100) + sub-scores for Pace (125–155 WPM target), Clarity, Narrative Structure, and Impact.
  - Inline transcript highlighting for verbal fillers (`um`, `uh`, `like`, `you know`, `basically`) and hedge phrases (`kind of`, `sort of`).
  - Side-by-side **Tightened Delivery Script** with copy & Markdown report export.
- **Persistent Progress Tracker:** Saves coaching attempts locally with a score trend chart.

## Local Development (Without Docker)

```bash
npm run install:all
npm run build
npm test
npm start
```

Open **http://localhost:3000**.

## Project Files

- `server/src/analyzer.ts` — Deterministic speech pace, filler/hedge detection, structure checklist, and script tightener
- `server/src/aiProvider.ts` — Key-not-set detection and optional Gemini/OpenAI enhancement with automatic fallback
- `server/src/store.ts` — Atomic file-backed session store with initial sample history
- `server/src/index.ts` — Express API + static frontend host on port `3000`
- `client/src/App.tsx` — Live voice capture, simulator, and coaching workspace
- `client/src/components/AnalysisReport.tsx` — Score ring, highlighted transcript, structure checklist, and script export
- `client/src/components/SessionHistory.tsx` — SVG score trend chart and saved attempt history
- `SpeakPulse_Pitch_Deck.pdf` — Text-first pitch deck covering Problem/Solution, Audience & Market Size, Dependencies & Fallbacks, and Launch Plan
