import fs from "node:fs";
import path from "node:path";
import express from "express";
import { analyzeLocalSpeech } from "./analyzer.js";
import { generateCoachingFeedback, getProviderStatus } from "./aiProvider.js";
import { PRACTICE_SCENARIOS } from "./scenarios.js";
import { SessionStore } from "./store.js";
import { AnalysisResult, PracticeMode } from "./types.js";

const VALID_MODES = new Set<PracticeMode>(["pitch", "interview", "demo"]);

function resolveClientDistPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "client", "dist"),
    path.resolve(process.cwd(), "..", "client", "dist"),
    path.resolve(import.meta.dirname, "..", "..", "client", "dist"),
    path.resolve(import.meta.dirname, "..", "..", "..", "client", "dist")
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "index.html"))) {
      return candidate;
    }
  }
  return candidates[0];
}

export function createApp(dataDir?: string) {
  const app = express();
  const store = new SessionStore(dataDir);
  const startedAt = Date.now();

  app.use(express.json({ limit: "256kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "speakpulse",
      uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      provider: getProviderStatus()
    });
  });

  app.get("/api/scenarios", (_req, res) => {
    res.json({ scenarios: PRACTICE_SCENARIOS });
  });

  app.get("/api/sessions", (_req, res) => {
    res.json({ sessions: store.list() });
  });

  app.post("/api/analyze", async (req, res) => {
    const body = (req.body || {}) as {
      transcript?: unknown;
      durationSeconds?: unknown;
      mode?: unknown;
      title?: unknown;
      targetSeconds?: unknown;
      saveSession?: unknown;
    };

    const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
    if (!transcript) {
      res.status(400).json({ error: "Transcript text is required." });
      return;
    }

    const mode: PracticeMode =
      typeof body.mode === "string" && VALID_MODES.has(body.mode as PracticeMode)
        ? (body.mode as PracticeMode)
        : "pitch";
    const durationSeconds =
      typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds)
        ? body.durationSeconds
        : 0;
    const targetSeconds =
      typeof body.targetSeconds === "number" && Number.isFinite(body.targetSeconds)
        ? Math.max(15, Math.min(300, Math.round(body.targetSeconds)))
        : 60;

    const local = analyzeLocalSpeech(transcript, durationSeconds, mode);
    const aiFeedback = await generateCoachingFeedback({
      transcript,
      mode,
      localSummary: local.localSummary,
      localTopFixes: local.localTopFixes,
      rewrittenScript: local.rewrittenScript
    });

    const analysis: AnalysisResult = {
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
      aiFeedback
    };

    let savedSession = null;
    if (body.saveSession !== false) {
      const title =
        typeof body.title === "string" && body.title.trim()
          ? body.title.trim().slice(0, 80)
          : `${mode.charAt(0).toUpperCase() + mode.slice(1)} Practice`;
      savedSession = store.create({
        title,
        mode,
        targetSeconds,
        durationSeconds: analysis.durationSeconds,
        transcript,
        analysis
      });
    }

    res.json({ analysis, session: savedSession });
  });

  app.delete("/api/sessions/:id", (req, res) => {
    const deleted = store.remove(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Session not found." });
      return;
    }
    res.json({ ok: true });
  });

  const clientDist = resolveClientDistPath();
  if (fs.existsSync(path.join(clientDist, "index.html"))) {
    app.use(express.static(clientDist));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, "index.html"));
    });
  } else {
    app.get("/", (_req, res) => {
      res.status(200).send(
        "<h1>SpeakPulse API Ready</h1><p>Run <code>npm run build</code> to serve the web UI on this port.</p>"
      );
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isMainModule) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "0.0.0.0";
  const app = createApp();
  app.listen(port, host, () => {
    const provider = getProviderStatus();
    console.log(`SpeakPulse listening on http://${host}:${port}`);
    console.log(`AI Provider Mode: ${provider.statusLabel}`);
  });
}
