import { PracticeSession } from "../types";

interface SessionHistoryProps {
  sessions: PracticeSession[];
  activeId: string | null;
  onSelect: (session: PracticeSession) => void;
  onDelete: (id: string) => void;
}

export function SessionHistory({
  sessions,
  activeId,
  onSelect,
  onDelete
}: SessionHistoryProps) {
  const ordered = [...sessions].reverse();
  const points = ordered.slice(-10);

  const chartWidth = 320;
  const chartHeight = 96;
  const padX = 16;
  const padY = 14;

  const coords = points.map((s, idx) => {
    const x =
      points.length <= 1
        ? chartWidth / 2
        : padX + (idx / (points.length - 1)) * (chartWidth - padX * 2);
    const y =
      chartHeight -
      padY -
      (s.analysis.overallScore / 100) * (chartHeight - padY * 2);
    return { x, y, score: s.analysis.overallScore, title: s.title };
  });

  const polyline = coords.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <aside className="card history-card" aria-label="Session history and progress">
      <div className="subcard-header">
        <div>
          <span className="eyebrow">Progress Tracker</span>
          <h3>Recent Sessions ({sessions.length})</h3>
        </div>
      </div>

      {coords.length >= 2 && (
        <div className="trend-wrap">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="trend-svg"
            role="img"
            aria-label="Score progression across recent practice sessions"
          >
            <line
              x1={padX}
              y1={padY}
              x2={chartWidth - padX}
              y2={padY}
              stroke="rgba(148,163,184,0.14)"
              strokeDasharray="3 3"
            />
            <line
              x1={padX}
              y1={chartHeight / 2}
              x2={chartWidth - padX}
              y2={chartHeight / 2}
              stroke="rgba(148,163,184,0.14)"
              strokeDasharray="3 3"
            />
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
            {coords.map((pt, idx) => (
              <g key={idx}>
                <circle cx={pt.x} cy={pt.y} r="4" fill="#34d399" />
                <text
                  x={pt.x}
                  y={Math.max(10, pt.y - 7)}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#cbd5e1"
                >
                  {pt.score}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}

      <div className="session-list">
        {sessions.length === 0 ? (
          <p className="muted-text">No sessions saved yet. Record or run a demo above.</p>
        ) : (
          sessions.map((session) => {
            const isSelected = session.id === activeId;
            return (
              <div
                key={session.id}
                className={`session-item ${isSelected ? "session-item-active" : ""}`}
              >
                <button
                  type="button"
                  className="session-select-btn"
                  onClick={() => onSelect(session)}
                >
                  <div className="session-item-top">
                    <strong>{session.title}</strong>
                    <span className="score-pill">{session.analysis.overallScore}</span>
                  </div>
                  <div className="session-item-meta">
                    <span>{session.mode.toUpperCase()}</span>
                    <span>{session.analysis.wpm} WPM</span>
                    <span>{session.analysis.fillerCount} fillers</span>
                  </div>
                </button>
                <button
                  type="button"
                  className="icon-delete-btn"
                  title="Delete session"
                  aria-label={`Delete ${session.title}`}
                  onClick={() => onDelete(session.id)}
                >
                  ×
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
