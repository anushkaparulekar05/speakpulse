import { useState } from "react";
import { AnalysisResult, FillerHit } from "../types";

interface AnalysisReportProps {
  title: string;
  transcript: string;
  analysis: AnalysisResult;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedTranscript(transcript: string, hits: FillerHit[]) {
  if (!hits.length) return <span>{transcript}</span>;

  const phraseMap = new Map<string, FillerHit["category"]>();
  for (const hit of hits) {
    phraseMap.set(hit.phrase.toLowerCase(), hit.category);
  }

  const pattern = new RegExp(
    `(${hits.map((h) => `\\b${escapeRegExp(h.phrase)}\\b`).join("|")})`,
    "gi"
  );
  const parts = transcript.split(pattern);

  return parts.map((part, idx) => {
    const category = phraseMap.get(part.toLowerCase());
    if (!category) return <span key={idx}>{part}</span>;
    return (
      <mark
        key={idx}
        className={category === "filler" ? "mark-filler" : "mark-hedge"}
        title={category === "filler" ? "Verbal filler" : "Hedge phrase"}
      >
        {part}
      </mark>
    );
  });
}

function ScoreRing({ score }: { score: number }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const tone =
    score >= 80 ? "#34d399" : score >= 60 ? "#38bdf8" : "#fbbf24";

  return (
    <div className="score-ring-wrap">
      <svg width="112" height="112" viewBox="0 0 112 112">
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.16)"
          strokeWidth="10"
        />
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 56 56)"
        />
      </svg>
      <div className="score-ring-label">
        <strong>{score}</strong>
        <span>/100</span>
      </div>
    </div>
  );
}

export function AnalysisReport({ title, transcript, analysis }: AnalysisReportProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyRewrite = async () => {
    try {
      await navigator.clipboard.writeText(analysis.aiFeedback.rewrittenScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadMarkdown = () => {
    const md = [
      `# SpeakPulse Coaching Report — ${title}`,
      ``,
      `- **Overall Score:** ${analysis.overallScore}/100`,
      `- **Speaking Pace:** ${analysis.wpm} WPM (${analysis.durationSeconds}s, ${analysis.wordCount} words)`,
      `- **Fillers / Hedges:** ${analysis.fillerCount} (${analysis.fillerRatePer100Words} per 100 words)`,
      `- **Engine:** ${analysis.aiFeedback.statusMessage}`,
      ``,
      `## Summary`,
      analysis.aiFeedback.summary,
      ``,
      `## Top Coaching Fixes`,
      ...analysis.aiFeedback.topFixes.map((fix, i) => `${i + 1}. ${fix}`),
      ``,
      `## Structure Checklist`,
      ...analysis.structureChecks.map(
        (c) => `- [${c.present ? "x" : " "}] **${c.label}** — ${c.hint}`
      ),
      ``,
      `## Original Transcript`,
      transcript,
      ``,
      `## Tightened Script`,
      analysis.aiFeedback.rewrittenScript
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const subScoreEntries: Array<{ label: string; value: number }> = [
    { label: "Pace (125–155 WPM)", value: analysis.subScores.pace },
    { label: "Clarity (Low Fillers)", value: analysis.subScores.clarity },
    { label: "Narrative Structure", value: analysis.subScores.structure },
    { label: "Impact & Metrics", value: analysis.subScores.impact }
  ];

  return (
    <section className="card report-card" aria-label="Coaching report">
      <div className="report-header">
        <div>
          <span className="eyebrow">Coaching Breakdown</span>
          <h2>{title}</h2>
          <p className="muted-text">{analysis.aiFeedback.statusMessage}</p>
        </div>
        <div className="report-actions">
          <button type="button" className="btn btn-secondary" onClick={handleDownloadMarkdown}>
            Export .md
          </button>
        </div>
      </div>

      <div className="report-top-grid">
        <div className="score-overview">
          <ScoreRing score={analysis.overallScore} />
          <div className="subscore-list">
            {subScoreEntries.map((item) => (
              <div key={item.label} className="subscore-row">
                <div className="subscore-meta">
                  <span>{item.label}</span>
                  <strong>{item.value}%</strong>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${item.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="metrics-grid">
          <div className="metric-box">
            <span className="metric-label">Pace</span>
            <strong className="metric-val">{analysis.wpm} WPM</strong>
            <span className={`pill pill-${analysis.paceBand}`}>
              {analysis.paceBand === "optimal"
                ? "Optimal Zone"
                : analysis.paceBand === "too_fast"
                  ? "Slightly Fast"
                  : "Slightly Slow"}
            </span>
          </div>
          <div className="metric-box">
            <span className="metric-label">Filler & Hedges</span>
            <strong className="metric-val">{analysis.fillerCount}</strong>
            <span className="muted-small">
              {analysis.fillerRatePer100Words} / 100 words
            </span>
          </div>
          <div className="metric-box">
            <span className="metric-label">Impact Verbs</span>
            <strong className="metric-val">{analysis.impactVerbCount}</strong>
            <span className="muted-small">
              {analysis.quantifiedMetricCount} numbers cited
            </span>
          </div>
          <div className="metric-box">
            <span className="metric-label">Sentence Avg</span>
            <strong className="metric-val">{analysis.avgWordsPerSentence}w</strong>
            <span className="muted-small">{analysis.sentenceCount} sentences</span>
          </div>
        </div>
      </div>

      <div className="two-col-grid">
        <div className="subcard">
          <h3>Top 3 Actionable Fixes</h3>
          <p className="summary-line">{analysis.aiFeedback.summary}</p>
          <ul className="fixes-list">
            {analysis.aiFeedback.topFixes.map((fix, idx) => (
              <li key={idx}>{fix}</li>
            ))}
          </ul>
        </div>

        <div className="subcard">
          <h3>Structure Checklist</h3>
          <ul className="structure-list">
            {analysis.structureChecks.map((check) => (
              <li key={check.id} className={check.present ? "check-pass" : "check-miss"}>
                <span className="check-badge">{check.present ? "HIT" : "ADD"}</span>
                <div>
                  <strong>{check.label}</strong>
                  <p>{check.hint}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="two-col-grid">
        <div className="subcard">
          <div className="subcard-header">
            <h3>Your Spoken Transcript</h3>
            <span className="legend">
              <mark className="mark-filler">Filler</mark>{" "}
              <mark className="mark-hedge">Hedge</mark>
            </span>
          </div>
          <p className="transcript-box">
            {renderHighlightedTranscript(transcript, analysis.fillerHits)}
          </p>
        </div>

        <div className="subcard">
          <div className="subcard-header">
            <h3>Tightened Delivery Script</h3>
            <button type="button" className="btn btn-small" onClick={handleCopyRewrite}>
              {copied ? "Copied!" : "Copy Script"}
            </button>
          </div>
          <p className="transcript-box rewritten-box">
            {analysis.aiFeedback.rewrittenScript}
          </p>
        </div>
      </div>
    </section>
  );
}
