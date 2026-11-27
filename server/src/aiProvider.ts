import { AiFeedback, PracticeMode, ProviderStatus } from "./types.js";

function isRealKey(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  // Treat obvious .env.example placeholders as unset
  if (/^(your_|replace_|changeme|example|sk-xxx|AIzaSy_placeholder)/i.test(trimmed)) {
    return false;
  }
  return trimmed.length >= 12;
}

export function getProviderStatus(): ProviderStatus {
  const hasGemini = isRealKey(process.env.GEMINI_API_KEY);
  const hasOpenAi = isRealKey(process.env.OPENAI_API_KEY);
  const preferred = (process.env.AI_PROVIDER || "auto").toLowerCase();

  if (preferred === "gemini" && hasGemini) {
    return {
      keyConfigured: true,
      activeProvider: "gemini",
      statusLabel: "Gemini AI + Local Engine",
      statusDetail: "GEMINI_API_KEY detected. Deep narrative critique enabled with automatic local fallback.",
      availableProviders: { gemini: true, openai: hasOpenAi }
    };
  }

  if (preferred === "openai" && hasOpenAi) {
    return {
      keyConfigured: true,
      activeProvider: "openai",
      statusLabel: "OpenAI + Local Engine",
      statusDetail: "OPENAI_API_KEY detected. Deep narrative critique enabled with automatic local fallback.",
      availableProviders: { gemini: hasGemini, openai: true }
    };
  }

  if (hasGemini || hasOpenAi) {
    const active = hasGemini ? "gemini" : "openai";
    return {
      keyConfigured: true,
      activeProvider: active,
      statusLabel: `${active === "gemini" ? "Gemini" : "OpenAI"} AI + Local Engine`,
      statusDetail: "External AI key configured. Falls back to SpeakPulse local engine if API limits hit.",
      availableProviders: { gemini: hasGemini, openai: hasOpenAi }
    };
  }

  return {
    keyConfigured: false,
    activeProvider: "local-rubric",
    statusLabel: "API Key Not Set (Local Engine Active)",
    statusDetail:
      "GEMINI_API_KEY and OPENAI_API_KEY are not set. Running 100% locally with SpeakPulse speech metrics, rubric scoring, and script tightening.",
    availableProviders: { gemini: false, openai: false }
  };
}

interface LlmCritiquePayload {
  summary: string;
  topFixes: string[];
  rewrittenScript: string;
}

async function callOpenAiCritique(
  apiKey: string,
  transcript: string,
  mode: PracticeMode
): Promise<LlmCritiquePayload> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a concise executive speaking coach. Return strict JSON with keys: summary (string), topFixes (array of 3 short actionable strings), rewrittenScript (tightened spoken version without fillers)."
        },
        {
          role: "user",
          content: `Practice mode: ${mode}\nTranscript:\n${transcript}`
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = data.choices?.[0]?.message?.content;
  if (!raw) throw new Error("Empty OpenAI response");
  return JSON.parse(raw) as LlmCritiquePayload;
}

async function callGeminiCritique(
  apiKey: string,
  transcript: string,
  mode: PracticeMode
): Promise<LlmCritiquePayload> {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json"
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are a concise executive speaking coach for a ${mode} delivery. Return JSON with keys: summary (string), topFixes (array of 3 short strings), rewrittenScript (tightened spoken version without fillers).\n\nTranscript:\n${transcript}`
            }
          ]
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Gemini HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error("Empty Gemini response");
  return JSON.parse(raw) as LlmCritiquePayload;
}

export async function generateCoachingFeedback(params: {
  transcript: string;
  mode: PracticeMode;
  localSummary: string;
  localTopFixes: string[];
  rewrittenScript: string;
}): Promise<AiFeedback> {
  const status = getProviderStatus();

  if (!status.keyConfigured || !params.transcript.trim()) {
    return {
      usedExternalAi: false,
      provider: "local-rubric",
      keyConfigured: false,
      statusMessage:
        "API key not set — generated with SpeakPulse Local Speech & Rubric Engine.",
      summary: params.localSummary,
      topFixes: params.localTopFixes,
      rewrittenScript: params.rewrittenScript
    };
  }

  try {
    const llmResult =
      status.activeProvider === "gemini" && isRealKey(process.env.GEMINI_API_KEY)
        ? await callGeminiCritique(process.env.GEMINI_API_KEY, params.transcript, params.mode)
        : isRealKey(process.env.OPENAI_API_KEY)
          ? await callOpenAiCritique(process.env.OPENAI_API_KEY, params.transcript, params.mode)
          : null;

    if (!llmResult || !llmResult.summary || !Array.isArray(llmResult.topFixes)) {
      throw new Error("Incomplete AI payload");
    }

    return {
      usedExternalAi: true,
      provider: status.activeProvider,
      keyConfigured: true,
      statusMessage: `Enhanced with ${status.activeProvider.toUpperCase()} + SpeakPulse local speech telemetry.`,
      summary: llmResult.summary,
      topFixes: llmResult.topFixes.slice(0, 3),
      rewrittenScript: llmResult.rewrittenScript || params.rewrittenScript
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Provider unavailable";
    return {
      usedExternalAi: false,
      provider: "local-rubric",
      keyConfigured: true,
      statusMessage: `External AI unavailable (${reason}) — automatically fell back to SpeakPulse Local Engine.`,
      summary: params.localSummary,
      topFixes: params.localTopFixes,
      rewrittenScript: params.rewrittenScript
    };
  }
}
