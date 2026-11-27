import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { analyzeLocalSpeech } from "./analyzer.js";
import { PracticeMode, PracticeSession } from "./types.js";

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), "data");

function buildSeedSession(
  id: string,
  hoursAgo: number,
  title: string,
  mode: PracticeMode,
  targetSeconds: number,
  durationSeconds: number,
  transcript: string
): PracticeSession {
  const local = analyzeLocalSpeech(transcript, durationSeconds, mode);
  const createdAt = new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
  return {
    id,
    createdAt,
    title,
    mode,
    targetSeconds,
    durationSeconds: local.durationSeconds,
    transcript,
    analysis: {
      overallScore: local.overallScore,
      subScores: local.subScores,
      wordCount: local.wordCount,
      durationSeconds: local.durationSeconds,
      wpm: local.wpm,
      paceBand: local.paceBand,
      sentenceCount: local.sentenceCount,
      avgWordsPerSentence: local.avgWordsPerSentence,
      fillerCount: local.fillerCount,
      fillerRatePer100Words: local.fillerRatePer100Words,
      fillerHits: local.fillerHits,
      impactVerbCount: local.impactVerbCount,
      quantifiedMetricCount: local.quantifiedMetricCount,
      structureChecks: local.structureChecks,
      aiFeedback: {
        usedExternalAi: false,
        provider: "local-rubric",
        keyConfigured: false,
        statusMessage: "API key not set — generated with SpeakPulse Local Speech & Rubric Engine.",
        summary: local.localSummary,
        topFixes: local.localTopFixes,
        rewrittenScript: local.rewrittenScript
      }
    }
  };
}

const INITIAL_SEEDS: PracticeSession[] = [
  buildSeedSession(
    "seed-attempt-1",
    48,
    "Seed Pitch — Take 1 (Draft)",
    "pitch",
    60,
    46,
    "Hi, um, basically we are building SpeakPulse. You know, founders actually struggle with, like, rambling in pitches and interviews. We kind of listen to your voice and give feedback."
  ),
  buildSeedSession(
    "seed-attempt-2",
    24,
    "Seed Pitch — Take 2 (Tightened)",
    "pitch",
    60,
    38,
    "We are building SpeakPulse because millions of founders and job seekers waste key moments rambling with filler words. SpeakPulse measures live pace and verbal fillers in the browser and rewrites your script in seconds. Last month 42 founders cut fillers by 38 percent. We are raising 250k to scale to campus accelerators."
  )
];

export class SessionStore {
  private readonly filePath: string;

  constructor(dataDir: string = process.env.DATA_DIR || DEFAULT_DATA_DIR) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, "sessions.json");
    if (!fs.existsSync(this.filePath)) {
      this.writeAll(INITIAL_SEEDS);
    }
  }

  private writeAll(sessions: PracticeSession[]): void {
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(sessions, null, 2), "utf8");
    fs.renameSync(tempPath, this.filePath);
  }

  list(): PracticeSession[] {
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as PracticeSession[];
      return Array.isArray(parsed)
        ? parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        : [];
    } catch {
      return [];
    }
  }

  create(
    input: Omit<PracticeSession, "id" | "createdAt">
  ): PracticeSession {
    const session: PracticeSession = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString()
    };
    const sessions = this.list();
    sessions.unshift(session);
    this.writeAll(sessions.slice(0, 100));
    return session;
  }

  remove(id: string): boolean {
    const sessions = this.list();
    const next = sessions.filter((s) => s.id !== id);
    if (next.length === sessions.length) return false;
    this.writeAll(next);
    return true;
  }
}
