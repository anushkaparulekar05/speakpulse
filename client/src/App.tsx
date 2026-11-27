import { useEffect, useMemo, useRef, useState } from "react";
import { AnalysisReport } from "./components/AnalysisReport";
import { SessionHistory } from "./components/SessionHistory";
import { WaveformCanvas } from "./components/WaveformCanvas";
import {
  AnalysisResult,
  PracticeMode,
  PracticeScenario,
  PracticeSession,
  ProviderStatus
} from "./types";

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

const LIVE_FILLER_REGEX = /\b(um|uh|er|ah|like|you know|basically|actually|literally|kind of|sort of|so yeah)\b/gi;

export function App() {
  const [provider, setProvider] = useState<ProviderStatus | null>(null);
  const [scenarios, setScenarios] = useState<PracticeScenario[]>([]);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);

  const [mode, setMode] = useState<PracticeMode>("pitch");
  const [targetSeconds, setTargetSeconds] = useState<number>(60);
  const [title, setTitle] = useState<string>("60-Second Startup Pitch");
  const [promptText, setPromptText] = useState<string>(
    "Pitch your product clearly: cover the hook, pain, solution, proof, and ask."
  );

  const [transcript, setTranscript] = useState<string>("");
  const [interimText, setInterimText] = useState<string>("");
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const [captureState, setCaptureState] = useState<"idle" | "mic" | "sim">("idle");
  const [statusNote, setStatusNote] = useState<string>(
    "Ready. Speak with your mic or click Simulate Demo Voice to test without a microphone."
  );
  const [showKeyHelp, setShowKeyHelp] = useState<boolean>(false);

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeReport, setActiveReport] = useState<{
    id: string | null;
    title: string;
    transcript: string;
    analysis: AnalysisResult;
  } | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const simTimerRef = useRef<number | null>(null);

  const speechApiSupported = useMemo(
    () => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
    []
  );

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [healthRes, scenariosRes, sessionsRes] = await Promise.all([
          fetch("/api/health"),
          fetch("/api/scenarios"),
          fetch("/api/sessions")
        ]);
        if (healthRes.ok) {
          const healthData = (await healthRes.json()) as { provider: ProviderStatus };
          setProvider(healthData.provider);
        }
        if (scenariosRes.ok) {
          const sData = (await scenariosRes.json()) as { scenarios: PracticeScenario[] };
          setScenarios(sData.scenarios);
          if (sData.scenarios[0]) {
            setPromptText(sData.scenarios[0].prompt);
          }
        }
        if (sessionsRes.ok) {
          const histData = (await sessionsRes.json()) as { sessions: PracticeSession[] };
          setSessions(histData.sessions);
          if (histData.sessions[0]) {
            const latest = histData.sessions[0];
            setActiveReport({
              id: latest.id,
              title: latest.title,
              transcript: latest.transcript,
              analysis: latest.analysis
            });
          }
        }
      } catch {
        setErrorMsg("Could not reach SpeakPulse backend on /api. Check server logs.");
      }
    };
    void loadInitial();

    return () => {
      stopAllCapture();
    };
  }, []);

  const combinedText = useMemo(
    () => [transcript.trim(), interimText.trim()].filter(Boolean).join(" "),
    [transcript, interimText]
  );

  const liveMetrics = useMemo(() => {
    const words = combinedText ? combinedText.split(/\s+/).filter(Boolean) : [];
    const wordCount = words.length;
    const wpm = elapsedSeconds > 0 ? Math.round((wordCount / elapsedSeconds) * 60) : 0;
    const fillerMatches = combinedText.match(LIVE_FILLER_REGEX);
    return {
      wordCount,
      wpm,
      fillers: fillerMatches ? fillerMatches.length : 0
    };
  }, [combinedText, elapsedSeconds]);

  function stopAllCapture() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if recognition already halted
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setInterimText("");
    setCaptureState("idle");
  }

  async function startMicrophone() {
    setErrorMsg(null);
    stopAllCapture();

    if (!speechApiSupported) {
      setStatusNote(
        "Browser Web Speech Recognition is unavailable here. Use Chrome/Edge for mic dictation, or click Simulate Demo Voice."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyserRef.current = analyser;

      const RecognitionCtor =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!RecognitionCtor) return;

      const recognition = new RecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      let finalized = transcript.trim();

      recognition.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalized = [finalized, text.trim()].filter(Boolean).join(" ");
            setTranscript(finalized);
          } else {
            interim += text;
          }
        }
        setInterimText(interim.trim());
      };

      recognition.onerror = (ev) => {
        setStatusNote(`Mic notice: ${ev.error}. You can still edit text or use Simulate Demo Voice.`);
      };

      recognition.onend = () => {
        stopAllCapture();
        setStatusNote("Recording stopped. Click Analyze Delivery to score your attempt.");
      };

      recognitionRef.current = recognition;
      recognition.start();
      setCaptureState("mic");
      setElapsedSeconds(0);
      setStatusNote("Listening live... Speak naturally; fillers and pace update in real time.");

      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      stopAllCapture();
      setErrorMsg(
        "Microphone permission denied or unavailable. Click Simulate Demo Voice to preview the full live workflow."
      );
    }
  }

  function startSimulatedDemo() {
    setErrorMsg(null);
    stopAllCapture();

    const matchingScenario =
      scenarios.find((s) => s.mode === mode) || scenarios[0];
    const sample =
      matchingScenario?.sampleTranscript ||
      "Hi everyone, um, basically we are building SpeakPulse to help speakers eliminate filler words and tighten their pitches in real time.";

    const words = sample.split(/\s+/);
    let idx = 0;

    setTranscript("");
    setInterimText("");
    setElapsedSeconds(1);
    setCaptureState("sim");
    setStatusNote("Simulating live spoken delivery (145 WPM cadence)...");

    if ("speechSynthesis" in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(sample);
        utterance.rate = 1.05;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Speech synthesis optional
      }
    }

    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    simTimerRef.current = window.setInterval(() => {
      idx += 2;
      if (idx >= words.length) {
        setTranscript(words.join(" "));
        stopAllCapture();
        setStatusNote("Simulated voice complete! Click Analyze Delivery to inspect your report.");
        return;
      }
      setTranscript(words.slice(0, idx).join(" "));
    }, 420);
  }

  function applyScenario(scenario: PracticeScenario) {
    stopAllCapture();
    setMode(scenario.mode);
    setTargetSeconds(scenario.targetSeconds);
    setTitle(scenario.title);
    setPromptText(scenario.prompt);
    setTranscript(scenario.sampleTranscript);
    setElapsedSeconds(Math.round((scenario.sampleTranscript.split(/\s+/).length / 140) * 60));
    setStatusNote(`Loaded "${scenario.title}" sample. Click Analyze Delivery or record your own take.`);
  }

  async function handleAnalyze() {
    const cleanText = combinedText.trim();
    if (!cleanText) {
      setErrorMsg("Record your voice, run the voice simulator, or paste a transcript first.");
      return;
    }

    if (captureState !== "idle") {
      stopAllCapture();
    }

    setErrorMsg(null);
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || `${mode.toUpperCase()} Practice`,
          mode,
          targetSeconds,
          durationSeconds: elapsedSeconds,
          transcript: cleanText,
          saveSession: true
        })
      });

      if (!res.ok) {
        const errBody = (await res.json()) as { error?: string };
        throw new Error(errBody.error || "Analysis failed");
      }

      const data = (await res.json()) as {
        analysis: AnalysisResult;
        session: PracticeSession | null;
      };

      if (data.session) {
        setSessions((prev) => [data.session!, ...prev]);
        setActiveReport({
          id: data.session.id,
          title: data.session.title,
          transcript: data.session.transcript,
          analysis: data.analysis
        });
      }
      setStatusNote("Coaching report saved.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not analyze transcript.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleDeleteSession(id: string) {
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== id));
        if (activeReport?.id === id) {
          setActiveReport(null);
        }
      }
    } catch {
      setErrorMsg("Failed to delete session.");
    }
  }

  const pacePercent = Math.min(100, Math.round((elapsedSeconds / targetSeconds) * 100));

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <h1>SpeakPulse</h1>
            <p className="brand-subtitle">
              Real-Time Voice Pitch, Interview & Demo Coach
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`provider-pill ${provider?.keyConfigured ? "pill-ai" : "pill-local"}`}
          onClick={() => setShowKeyHelp((v) => !v)}
          title="Click to inspect AI provider configuration"
        >
          <span className="dot" />
          <span>{provider ? provider.statusLabel : "Checking Engine..."}</span>
        </button>
      </header>

      {showKeyHelp && provider && (
        <div className="card key-banner">
          <div>
            <strong>Engine Mode: {provider.statusLabel}</strong>
            <p className="muted-text">{provider.statusDetail}</p>
            <p className="muted-small">
              No secret key is required to run SpeakPulse. To optionally enable cloud LLM
              critique, copy <code>.env.example</code> to <code>.env</code> and set{" "}
              <code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code>.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => setShowKeyHelp(false)}
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      <main className="workspace-grid">
        <div className="main-column">
          <section className="card studio-card">
            <div className="studio-controls">
              <div className="mode-tabs" role="tablist" aria-label="Practice mode">
                {(
                  [
                    ["pitch", "Startup Pitch"],
                    ["interview", "Interview (STAR)"],
                    ["demo", "Product Demo"]
                  ] as Array<[PracticeMode, string]>
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={mode === value}
                    className={`mode-tab ${mode === value ? "mode-tab-active" : ""}`}
                    onClick={() => {
                      setMode(value);
                      const matched = scenarios.find((s) => s.mode === value);
                      if (matched) {
                        setPromptText(matched.prompt);
                        setTitle(matched.title);
                        setTargetSeconds(matched.targetSeconds);
                      }
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="scenario-pills">
                <span className="muted-small">Load Sample:</span>
                {scenarios.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    className="btn-chip"
                    onClick={() => applyScenario(sc)}
                  >
                    {sc.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="title-row">
              <label className="field">
                <span>Session Title</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Seed Pitch Take 3"
                />
              </label>

              <label className="field field-compact">
                <span>Target Time</span>
                <select
                  value={targetSeconds}
                  onChange={(e) => setTargetSeconds(Number(e.target.value))}
                >
                  <option value={30}>30 sec</option>
                  <option value={60}>60 sec</option>
                  <option value={90}>90 sec</option>
                  <option value={120}>120 sec</option>
                </select>
              </label>
            </div>

            <div className="prompt-box">
              <span className="eyebrow">Prompt</span>
              <p>{promptText}</p>
            </div>

            <div className="voice-stage">
              <WaveformCanvas
                isActive={captureState !== "idle"}
                mode={captureState}
                analyser={analyserRef.current}
              />

              <div className="live-telemetry">
                <div>
                  <span>Elapsed</span>
                  <strong>
                    {elapsedSeconds}s / {targetSeconds}s
                  </strong>
                </div>
                <div>
                  <span>Words</span>
                  <strong>{liveMetrics.wordCount}</strong>
                </div>
                <div>
                  <span>Live Pace</span>
                  <strong>{liveMetrics.wpm} WPM</strong>
                </div>
                <div>
                  <span>Fillers</span>
                  <strong className={liveMetrics.fillers > 0 ? "warn-text" : "ok-text"}>
                    {liveMetrics.fillers}
                  </strong>
                </div>
              </div>

              <div className="progress-track thin-track">
                <div className="progress-fill" style={{ width: `${pacePercent}%` }} />
              </div>

              <div className="stage-buttons">
                {captureState === "idle" ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={startMicrophone}
                    >
                      Start Live Mic
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={startSimulatedDemo}
                    >
                      Simulate Demo Voice
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={stopAllCapture}
                  >
                    Stop Capture
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-accent"
                  disabled={isAnalyzing || !combinedText.trim()}
                  onClick={handleAnalyze}
                >
                  {isAnalyzing ? "Analyzing..." : "Analyze Delivery"}
                </button>

                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    stopAllCapture();
                    setTranscript("");
                    setElapsedSeconds(0);
                    setStatusNote("Cleared transcript.");
                  }}
                >
                  Clear
                </button>
              </div>
              <p className="status-note">{statusNote}</p>
            </div>

            <label className="field transcript-field">
              <span>Live Transcript (Editable before scoring)</span>
              <textarea
                rows={5}
                value={combinedText}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  setInterimText("");
                }}
                placeholder="Speak into your microphone, click Simulate Demo Voice, or paste any pitch/interview script here..."
              />
            </label>
          </section>

          {activeReport && (
            <AnalysisReport
              title={activeReport.title}
              transcript={activeReport.transcript}
              analysis={activeReport.analysis}
            />
          )}
        </div>

        <SessionHistory
          sessions={sessions}
          activeId={activeReport?.id || null}
          onSelect={(session) =>
            setActiveReport({
              id: session.id,
              title: session.title,
              transcript: session.transcript,
              analysis: session.analysis
            })
          }
          onDelete={handleDeleteSession}
        />
      </main>
    </div>
  );
}
export default App;
