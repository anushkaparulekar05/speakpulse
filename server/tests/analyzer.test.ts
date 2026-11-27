import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { analyzeLocalSpeech, detectFillers, tightenTranscript } from "../src/analyzer.js";
import { generateCoachingFeedback, getProviderStatus } from "../src/aiProvider.js";
import { createApp } from "../src/index.js";

async function invokeApp(
  app: ReturnType<typeof createApp>,
  method: string,
  url: string,
  body?: unknown
): Promise<{ status: number; json: unknown; text: string }> {
  const payload = body !== undefined ? Buffer.from(JSON.stringify(body), "utf8") : null;
  const req = Readable.from(payload ? [payload] : []) as Readable & {
    url: string;
    method: string;
    headers: Record<string, string>;
    connection: Record<string, unknown>;
    socket: Record<string, unknown>;
  };
  req.url = url;
  req.method = method;
  req.headers = payload
    ? { "content-type": "application/json", "content-length": String(payload.length) }
    : {};
  req.connection = {};
  req.socket = {};

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const headers: Record<string, string> = {};
    const res = new EventEmitter() as EventEmitter & {
      statusCode: number;
      setHeader: (k: string, v: string) => void;
      getHeader: (k: string) => string | undefined;
      removeHeader: (k: string) => void;
      writeHead: (code: number) => void;
      write: (chunk: Buffer | string) => boolean;
      end: (chunk?: Buffer | string) => void;
    };
    res.statusCode = 200;
    res.setHeader = (k, v) => {
      headers[k.toLowerCase()] = String(v);
    };
    res.getHeader = (k) => headers[k.toLowerCase()];
    res.removeHeader = (k) => {
      delete headers[k.toLowerCase()];
    };
    res.writeHead = (code) => {
      res.statusCode = code;
    };
    res.write = (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const text = Buffer.concat(chunks).toString("utf8");
      let json: unknown = null;
      try {
        json = JSON.parse(text);
      } catch {
        // Non-JSON response
      }
      resolve({ status: res.statusCode, json, text });
    };

    const appFn = app as unknown as (
      rq: unknown,
      rs: unknown,
      next: (err?: unknown) => void
    ) => void;
    appFn(req, res, (err) => {
      if (err) reject(err);
      else resolve({ status: 404, json: null, text: "Not found" });
    });
  });
}

describe("SpeakPulse speech analyzer", () => {
  it("detects fillers and hedges accurately", () => {
    const hits = detectFillers(
      "Um, basically we are like building a tool, you know, kind of fast."
    );
    const phrases = hits.map((h) => h.phrase);
    assert.ok(phrases.includes("um"));
    assert.ok(phrases.includes("basically"));
    assert.ok(phrases.includes("you know"));
    assert.ok(phrases.includes("kind of"));
  });

  it("tightens transcripts without losing core numbers", () => {
    const cleaned = tightenTranscript(
      "Um, basically we helped 42 founders, you know, cut fillers by 38 percent."
    );
    assert.ok(!/\bum\b/i.test(cleaned));
    assert.ok(!/\bbasically\b/i.test(cleaned));
    assert.ok(cleaned.includes("42 founders"));
    assert.ok(cleaned.includes("38 percent"));
  });

  it("scores optimal pace and complete pitch structure higher than filler-heavy draft", () => {
    const weak = analyzeLocalSpeech(
      "Um, like, we are basically doing something, you know, kind of cool.",
      30,
      "pitch"
    );
    const strong = analyzeLocalSpeech(
      "We are building SpeakPulse because millions of founders struggle with rambling pitches. Our browser engine measures live pace and cuts fillers automatically. Last month 42 founders improved clarity by 38 percent. We are raising 250k to scale to campus accelerators.",
      20,
      "pitch"
    );
    assert.ok(strong.overallScore > weak.overallScore);
    assert.equal(strong.fillerCount, 0);
    assert.ok(strong.structureChecks.every((c) => c.present));
  });

  it("reports API key not set gracefully when no keys are configured", async () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevOpenAi = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const status = getProviderStatus();
      assert.equal(status.keyConfigured, false);
      assert.equal(status.activeProvider, "local-rubric");
      assert.match(status.statusLabel, /API Key Not Set/i);

      const feedback = await generateCoachingFeedback({
        transcript: "We built a fast local speech engine.",
        mode: "demo",
        localSummary: "Local summary",
        localTopFixes: ["Fix 1"],
        rewrittenScript: "We built a fast local speech engine."
      });
      assert.equal(feedback.usedExternalAi, false);
      assert.match(feedback.statusMessage, /API key not set/i);
    } finally {
      if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
      if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
    }
  });
});

describe("SpeakPulse HTTP API", () => {
  it("serves health, scenarios, analysis, and session persistence without API keys", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "speakpulse-test-"));
    const app = createApp(tmpDir);

    try {
      const healthRes = await invokeApp(app, "GET", "/api/health");
      assert.equal(healthRes.status, 200);
      const health = healthRes.json as { ok: boolean; provider: { activeProvider: string } };
      assert.equal(health.ok, true);

      const scenariosRes = await invokeApp(app, "GET", "/api/scenarios");
      assert.equal(scenariosRes.status, 200);
      const scenariosBody = scenariosRes.json as { scenarios: unknown[] };
      assert.ok(scenariosBody.scenarios.length >= 3);

      const analyzeRes = await invokeApp(app, "POST", "/api/analyze", {
        title: "API Integration Test",
        mode: "interview",
        durationSeconds: 32,
        targetSeconds: 60,
        transcript:
          "At my last job, my task was to reduce API latency. I profiled SQL queries and added caching. As a result, p95 latency dropped 65 percent across 10,000 requests."
      });
      assert.equal(analyzeRes.status, 200);
      const analyzed = analyzeRes.json as {
        analysis: { overallScore: number; aiFeedback: { provider: string } };
        session: { id: string };
      };
      assert.ok(analyzed.analysis.overallScore >= 60);
      assert.ok(analyzed.session.id);

      const listRes = await invokeApp(app, "GET", "/api/sessions");
      const listBody = listRes.json as { sessions: Array<{ id: string }> };
      assert.ok(listBody.sessions.some((s) => s.id === analyzed.session.id));

      const delRes = await invokeApp(app, "DELETE", `/api/sessions/${analyzed.session.id}`);
      assert.equal(delRes.status, 200);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
