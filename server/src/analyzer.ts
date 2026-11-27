import {
  AnalysisResult,
  FillerHit,
  PracticeMode,
  StructureCheck,
  SubScores
} from "./types.js";

const FILLER_PHRASES = [
  "um",
  "uh",
  "er",
  "ah",
  "like",
  "you know",
  "basically",
  "actually",
  "literally",
  "so yeah",
  "right"
] as const;

const HEDGE_PHRASES = [
  "kind of",
  "sort of",
  "i think maybe",
  "just wanted to",
  "i guess",
  "probably",
  "maybe"
] as const;

const IMPACT_VERBS = [
  "built",
  "shipped",
  "launched",
  "reduced",
  "increased",
  "improved",
  "cut",
  "designed",
  "automated",
  "resolved",
  "recovered",
  "profiled",
  "identified",
  "scaled",
  "tested",
  "achieved",
  "delivered",
  "led",
  "created",
  "accelerated"
] as const;

interface StructureRule {
  id: string;
  label: string;
  hint: string;
  patterns: RegExp[];
}

const STRUCTURE_RULES_BY_MODE: Record<PracticeMode, StructureRule[]> = {
  pitch: [
    {
      id: "hook",
      label: "Opening Hook / Name",
      hint: "Lead with the problem or crisp product identity in the first sentence.",
      patterns: [/\b(we are|we build|building|imagine|every day|millions|introducing)\b/i]
    },
    {
      id: "problem",
      label: "Clear Problem",
      hint: "Explicitly name who struggles and what goes wrong today.",
      patterns: [/\b(problem|struggle|pain|cost|waste|hard|slow|broken|guess|fail|challenge)\b/i]
    },
    {
      id: "solution",
      label: "Concrete Solution",
      hint: "Explain how your product solves the pain in plain words.",
      patterns: [/\b(solves|measures|automates|turns|listens|gives|delivers|platform|engine|app)\b/i]
    },
    {
      id: "traction",
      label: "Traction / Proof",
      hint: "Include a metric, pilot count, benchmark, or early user evidence.",
      patterns: [/\b(\d+%|\d+\s*(users|founders|teams|customers|orders|ms|seconds|percent))\b/i]
    },
    {
      id: "ask",
      label: "Closing Ask / Next Step",
      hint: "End with what you want (funding, pilot, signup, or partnership).",
      patterns: [/\b(raising|looking for|ask|join|partner|rollout|scale|try)\b/i]
    }
  ],
  interview: [
    {
      id: "situation",
      label: "Situation Context",
      hint: "Set the scene briefly (team, system, or stakes).",
      patterns: [/\b(at my|during|when|last|internship|company|team|project|outage|deadline)\b/i]
    },
    {
      id: "task",
      label: "Your Task / Ownership",
      hint: "Clarify what you personally were responsible for.",
      patterns: [/\b(my task|responsible|needed to|goal was|asked to|i had to|owned)\b/i]
    },
    {
      id: "action",
      label: "Specific Actions",
      hint: "Describe 2-3 concrete steps using 'I' rather than 'we'.",
      patterns: [/\b(i\s+(built|profiled|identified|added|wrote|designed|led|implemented|fixed|tested))\b/i]
    },
    {
      id: "result",
      label: "Quantified Result",
      hint: "Close with measurable impact (%, latency, revenue, or time saved).",
      patterns: [/\b(result|dropped|increased|reduced|improved|recovered|\d+%|\d+\s*(ms|seconds|hours|orders|users))\b/i]
    }
  ],
  demo: [
    {
      id: "pain",
      label: "User Pain Setup",
      hint: "Anchor the demo on a real workflow bottleneck before clicking UI.",
      patterns: [/\b(when|takes forever|struggle|manual|bottleneck|pain|problem|slow)\b/i]
    },
    {
      id: "flow",
      label: "Live Walkthrough",
      hint: "Narrate the exact user step-by-step flow.",
      patterns: [/\b(show you|tap|click|speak|flow|step|screen|right away|live)\b/i]
    },
    {
      id: "differentiator",
      label: "Why It Stands Out",
      hint: "Contrast against status quo or fragile cloud-only tools.",
      patterns: [/\b(unlike|instead|zero api|locally|offline|faster|without|seamless)\b/i]
    },
    {
      id: "cta",
      label: "Call to Action",
      hint: "Invite judges or users to try the link, repo, or demo.",
      patterns: [/\b(try|test|open|visit|port|github|demo|today|now)\b/i]
    }
  ]
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countPhraseOccurrences(text: string, phrase: string): number {
  const regex = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "gi");
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

export function detectFillers(transcript: string): FillerHit[] {
  const hits: FillerHit[] = [];

  for (const phrase of FILLER_PHRASES) {
    const count = countPhraseOccurrences(transcript, phrase);
    if (count > 0) {
      hits.push({ phrase, count, category: "filler" });
    }
  }

  for (const phrase of HEDGE_PHRASES) {
    const count = countPhraseOccurrences(transcript, phrase);
    if (count > 0) {
      hits.push({ phrase, count, category: "hedge" });
    }
  }

  return hits.sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase));
}

export function tightenTranscript(transcript: string): string {
  let cleaned = transcript.trim();
  if (!cleaned) return "";

  // Remove standalone conversational fillers while preserving punctuation cleanly
  const removable = [
    "um",
    "uh",
    "er",
    "ah",
    "you know",
    "basically",
    "literally",
    "so yeah",
    "kind of",
    "sort of",
    "i think maybe",
    "just wanted to",
    "i guess"
  ];

  for (const phrase of removable) {
    const pattern = new RegExp(`(?:,\\s*)?\\b${escapeRegExp(phrase)}\\b(?:,\\s*)?`, "gi");
    cleaned = cleaned.replace(pattern, " ");
  }

  // Remove "like" when used as a verbal tic between pauses/commas or before filler clauses
  cleaned = cleaned.replace(/,\s*like\s*,/gi, ", ");
  cleaned = cleaned.replace(/\b(is|was|are|were|it's|that's)\s+like\s+/gi, "$1 ");
  cleaned = cleaned.replace(/\bwith,\s*like,\s*/gi, "with ");
  cleaned = cleaned.replace(/\bforever,\s*like\s+/gi, "forever — ");

  // Remove "actually" as a soft hedge when non-contrastive
  cleaned = cleaned.replace(/\bactually\s+(struggle|want|need|have|use)\b/gi, "$1");

  // Normalize spacing and punctuation artifacts
  cleaned = cleaned
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/,\s*,+/g, ",")
    .replace(/\.\s*,/g, ".")
    .replace(/\s{2,}/g, " ")
    .replace(/^[,\s]+/, "")
    .trim();

  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    if (!/[.!?]$/.test(cleaned)) {
      cleaned += ".";
    }
  }

  return cleaned;
}

export function analyzeLocalSpeech(
  transcriptRaw: string,
  durationSecondsRaw: number,
  mode: PracticeMode
): Omit<AnalysisResult, "aiFeedback"> & {
  localSummary: string;
  localTopFixes: string[];
  rewrittenScript: string;
} {
  const transcript = transcriptRaw.trim();
  const words = transcript ? transcript.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;

  // Estimate duration if user pasted text without recording time (assume 135 WPM baseline)
  const durationSeconds =
    durationSecondsRaw > 0
      ? Math.max(1, Math.round(durationSecondsRaw))
      : Math.max(1, Math.round((wordCount / 135) * 60));

  const wpm = wordCount > 0 ? Math.round((wordCount / durationSeconds) * 60) : 0;
  const paceBand: AnalysisResult["paceBand"] =
    wpm < 115 ? "too_slow" : wpm > 165 ? "too_fast" : "optimal";

  const sentences = transcript
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const sentenceCount = Math.max(sentences.length, wordCount > 0 ? 1 : 0);
  const avgWordsPerSentence =
    sentenceCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0;

  const fillerHits = detectFillers(transcript);
  const fillerCount = fillerHits.reduce((sum, hit) => sum + hit.count, 0);
  const fillerRatePer100Words =
    wordCount > 0 ? Math.round((fillerCount / wordCount) * 1000) / 10 : 0;

  const lower = transcript.toLowerCase();
  const impactVerbCount = IMPACT_VERBS.reduce(
    (sum, verb) => sum + (new RegExp(`\\b${verb}\\b`, "i").test(lower) ? 1 : 0),
    0
  );

  const metricMatches = transcript.match(/\b\d+(?:[.,]\d+)?(?:\s*(?:%|k|m|b|ms|s|x|percent|seconds|minutes|hours|users|founders|orders|teams))?\b/gi);
  const quantifiedMetricCount = metricMatches ? metricMatches.length : 0;

  const rules = STRUCTURE_RULES_BY_MODE[mode];
  const structureChecks: StructureCheck[] = rules.map((rule) => ({
    id: rule.id,
    label: rule.label,
    present: rule.patterns.some((pattern) => pattern.test(transcript)),
    hint: rule.hint
  }));

  // Sub-scores (0-100)
  const paceDistance =
    wpm === 0
      ? 100
      : wpm < 125
        ? 125 - wpm
        : wpm > 155
          ? wpm - 155
          : 0;
  const paceScore = wordCount === 0 ? 0 : clamp(100 - paceDistance * 1.4, 30, 100);

  const lengthPenalty = avgWordsPerSentence > 24 ? (avgWordsPerSentence - 24) * 2.2 : 0;
  const clarityScore =
    wordCount === 0
      ? 0
      : clamp(100 - fillerRatePer100Words * 6.5 - lengthPenalty, 20, 100);

  const presentChecks = structureChecks.filter((c) => c.present).length;
  const structureScore =
    wordCount === 0
      ? 0
      : clamp((presentChecks / structureChecks.length) * 100, 15, 100);

  const impactScore =
    wordCount === 0
      ? 0
      : clamp(42 + impactVerbCount * 11 + Math.min(quantifiedMetricCount, 4) * 9, 25, 100);

  const subScores: SubScores = {
    pace: paceScore,
    clarity: clarityScore,
    structure: structureScore,
    impact: impactScore
  };

  const overallScore =
    wordCount === 0
      ? 0
      : clamp(
          paceScore * 0.25 +
            clarityScore * 0.3 +
            structureScore * 0.25 +
            impactScore * 0.2,
          0,
          100
        );

  // Actionable coaching fixes
  const localTopFixes: string[] = [];
  if (wordCount === 0) {
    localTopFixes.push("Record or paste at least 2-3 spoken sentences to generate coaching feedback.");
  } else {
    if (fillerCount > 0) {
      const topFillers = fillerHits
        .slice(0, 3)
        .map((h) => `"${h.phrase}" (${h.count}x)`)
        .join(", ");
      localTopFixes.push(
        `Cut ${fillerCount} verbal filler/hedge ${fillerCount === 1 ? "word" : "words"} (${topFillers}) by pausing silently for half a beat instead.`
      );
    } else {
      localTopFixes.push("Zero verbal fillers detected — keep using clean silent pauses between clauses.");
    }

    if (paceBand === "too_fast") {
      localTopFixes.push(
        `Slow down slightly from ${wpm} WPM into the 125–155 WPM range so key numbers land clearly.`
      );
    } else if (paceBand === "too_slow") {
      localTopFixes.push(
        `Pick up energy from ${wpm} WPM toward 125–155 WPM and trim setup words.`
      );
    } else {
      localTopFixes.push(`Great speaking pace at ${wpm} WPM — right inside the 125–155 WPM clarity zone.`);
    }

    const missingSections = structureChecks.filter((c) => !c.present);
    if (missingSections.length > 0) {
      localTopFixes.push(
        `Add missing ${mode} beat${missingSections.length > 1 ? "s" : ""}: ${missingSections
          .map((m) => m.label)
          .join(", ")}.`
      );
    } else if (quantifiedMetricCount < 2) {
      localTopFixes.push("Anchor your impact with at least 2 concrete numbers (%, users, time saved, or revenue).");
    } else {
      localTopFixes.push("Strong structural coverage and concrete metrics — rehearse once more to lock muscle memory.");
    }
  }

  const rewrittenScript = tightenTranscript(transcript);

  const localSummary =
    wordCount === 0
      ? "No speech captured yet."
      : `Scored ${overallScore}/100 across ${wordCount} words (${wpm} WPM). Detected ${fillerCount} filler/hedge ${fillerCount === 1 ? "term" : "terms"} and ${presentChecks}/${structureChecks.length} expected ${mode} beats.`;

  return {
    overallScore,
    subScores,
    wordCount,
    durationSeconds,
    wpm,
    paceBand,
    sentenceCount,
    avgWordsPerSentence,
    fillerCount,
    fillerRatePer100Words,
    fillerHits,
    impactVerbCount,
    quantifiedMetricCount,
    structureChecks,
    localSummary,
    localTopFixes,
    rewrittenScript
  };
}
