import { PracticeScenario } from "./types.js";

export const PRACTICE_SCENARIOS: PracticeScenario[] = [
  {
    id: "startup-pitch-60",
    title: "60-Second Startup Pitch",
    mode: "pitch",
    targetSeconds: 60,
    prompt:
      "Pitch your product to a seed investor in 60 seconds: cover the hook, who has the pain, your solution, traction or proof, and your clear ask.",
    sampleTranscript:
      "Hi everyone, um, so basically we are building SpeakPulse. You know, millions of founders and job seekers actually struggle with, like, rambling during pitches and interviews. Most coaching costs hundreds of dollars per hour, so people just kind of guess how they sound. SpeakPulse listens to your live voice in the browser, measures your pace and filler words in real time, and gives you a tightened script in seconds. We tested it with 42 founders last month and cut filler words by 38 percent. We are raising 250k to scale our campus and accelerator rollout.",
    tips: [
      "Open with a crisp 1-sentence hook before introducing your name.",
      "Name a specific customer segment and quantify the pain.",
      "End with an explicit ask and timeline."
    ]
  },
  {
    id: "behavioral-star-90",
    title: "Behavioral Interview (STAR)",
    mode: "interview",
    targetSeconds: 90,
    prompt:
      "Tell me about a time you resolved a critical production issue or team bottleneck under tight deadline pressure.",
    sampleTranscript:
      "So yeah, at my last internship, we basically had a checkout API outage right before a big launch. My task was to find why latency spiked above four seconds and restore reliability before Monday morning. I profiled the database queries, identified an unindexed join, added a composite index with a query cache, and wrote automated load tests to verify the fix. As a result, p95 latency dropped from 4.2 seconds to 110 milliseconds, and checkout conversion recovered by 18 percent across 12,000 daily orders.",
    tips: [
      "Keep Situation + Task under 25% of your speaking time.",
      "Use strong ownership verbs: designed, profiled, shipped, reduced.",
      "Close with at least two measurable outcomes."
    ]
  },
  {
    id: "product-demo-60",
    title: "Hackathon Live Product Demo",
    mode: "demo",
    targetSeconds: 60,
    prompt:
      "Walk judges through what your app does, why it matters right now, and how it keeps working if cloud AI APIs go down.",
    sampleTranscript:
      "When field technicians inspect equipment, typing long reports on a phone takes forever, like ten minutes per stop. Let me show you our live flow: you tap record, speak naturally for thirty seconds, and our local speech engine turns voice into a clean checklist right away. Unlike cloud-only wrappers, SpeakPulse runs its core voice metrics and rubric locally with zero API keys, and seamlessly upgrades to Gemini or OpenAI only when configured. Try the interactive demo right now on port 3000.",
    tips: [
      "Narrate what the viewer sees on screen, not abstract architecture.",
      "Highlight one clear differentiator over generic wrappers.",
      "Finish with a direct call to action."
    ]
  }
];
