# SpeakPulse — YouTube Demo Video Script (2 min 35 sec)

**Format:** Screen recording (1080p) of `http://localhost:3000` + voiceover. Target length: **2:35** (well under the 3:00 limit).

---

### 0:00 – 0:25 | Hook & Problem
- **On screen:** Show the SpeakPulse app running on `http://localhost:3000` (clean dark studio UI, `API Key Not Set (Local Engine Active)` badge visible in top-right).
- **Say:** "Founders, job seekers, and hackathon builders lose crucial opportunities when they ramble, rush past 180 words per minute, or fill pauses with 'um', 'like', and 'basically'. Human coaching costs over $150 an hour, and most AI wrappers stop working the second an API key is missing or rate-limited. This is SpeakPulse — a real-time voice pitch and interview coach that runs locally in one Docker command with zero secret keys."

### 0:25 – 1:10 | Live Voice / Simulated Voice Demo
- **On screen:** Select **Startup Pitch** mode, click **Simulate Demo Voice** (or **Start Live Mic** in Chrome/Edge to speak live!). Show the animated waveform, live elapsed timer, live WPM counter, and filler counter ticking up in real time.
- **Say:** "You can speak directly into your microphone using Web Speech and Web Audio APIs, or click Simulate Demo Voice to test immediately. Watch the live waveform, elapsed pace bar, word count, and real-time filler counter track my delivery as I speak."

### 1:10 – 1:55 | Coaching Report & Script Tightener
- **On screen:** Click **Analyze Delivery**. Scroll smoothly through:
  1. Overall Score ring & 4 sub-scores (Pace, Clarity, Narrative Structure, Impact).
  2. Highlighted transcript showing red filler tags and amber hedge tags.
  3. Structure Checklist (`Opening Hook`, `Problem`, `Solution`, `Traction`, `Closing Ask`).
  4. Side-by-side **Tightened Delivery Script** and click **Copy Script** / **Export .md**.
- **Say:** "In under a second, SpeakPulse scores pace against the 125–155 WPM clarity band, flags every filler and hedge inline, checks whether I actually hit my pitch beats, and generates a tightened script with fillers stripped out — ready to copy or export as Markdown."

### 1:55 – 2:20 | Progress Tracking & Keyless Architecture
- **On screen:** Point to the **Recent Sessions** trend chart on the right, click between *Take 1 (Draft)* and *Take 2 (Tightened)* to show score improvement, then click the **API Key Not Set (Local Engine Active)** pill in the header to show the provider modal.
- **Say:** "Every attempt is saved to the Progress Tracker so speakers see measurable improvement across takes. Best of all, SpeakPulse requires no paid API key to run — its local speech and rubric engine handles everything at zero marginal cost, and optionally upgrades to Gemini or OpenAI whenever keys are provided."

### 2:20 – 2:35 | Closing & Docker Verification
- **On screen:** Show terminal running `docker compose up` -> `SpeakPulse listening on http://0.0.0.0:3000`.
- **Say:** "One `docker compose up` command launches SpeakPulse on port 3000 with zero `.env` setup. Thanks for watching!"
