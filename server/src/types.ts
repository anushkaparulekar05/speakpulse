export type PracticeMode = "pitch" | "interview" | "demo";

export interface PracticeScenario {
  id: string;
  title: string;
  mode: PracticeMode;
  targetSeconds: number;
  prompt: string;
  sampleTranscript: string;
  tips: string[];
}

export interface FillerHit {
  phrase: string;
  count: number;
  category: "filler" | "hedge";
}

export interface StructureCheck {
  id: string;
  label: string;
  present: boolean;
  hint: string;
}

export interface SubScores {
  pace: number;
  clarity: number;
  structure: number;
  impact: number;
}

export interface AiFeedback {
  usedExternalAi: boolean;
  provider: "local-rubric" | "gemini" | "openai";
  statusMessage: string;
  keyConfigured: boolean;
  summary: string;
  topFixes: string[];
  rewrittenScript: string;
}

export interface AnalysisResult {
  overallScore: number;
  subScores: SubScores;
  wordCount: number;
  durationSeconds: number;
  wpm: number;
  paceBand: "too_slow" | "optimal" | "too_fast";
  sentenceCount: number;
  avgWordsPerSentence: number;
  fillerCount: number;
  fillerRatePer100Words: number;
  fillerHits: FillerHit[];
  impactVerbCount: number;
  quantifiedMetricCount: number;
  structureChecks: StructureCheck[];
  aiFeedback: AiFeedback;
}

export interface PracticeSession {
  id: string;
  createdAt: string;
  title: string;
  mode: PracticeMode;
  targetSeconds: number;
  durationSeconds: number;
  transcript: string;
  analysis: AnalysisResult;
}

export interface ProviderStatus {
  keyConfigured: boolean;
  activeProvider: "local-rubric" | "gemini" | "openai";
  statusLabel: string;
  statusDetail: string;
  availableProviders: {
    gemini: boolean;
    openai: boolean;
  };
}
